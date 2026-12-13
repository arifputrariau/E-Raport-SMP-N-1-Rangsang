import {
  type SheetName,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import {
  clearCachedToken,
  getAccessToken,
  hasServerSession,
  setServerSessionActive,
  type AuthProfile,
} from './googleAuth';

const PREF_SPREADSHEET_ID_KEY = 'erapor_pref_spreadsheet_id';
const QUEUE_PREFIX = 'erapor_offline_queue_';

export interface PendingMutation {
  id: string;
  endpoint: '/api/records/upsert' | '/api/grades/batch-save';
  payload: Record<string, unknown>;
  description: string;
  createdAt: string;
}

export class ApiClientError extends Error {
  status: number;
  code: string;
  isOfflineOrNetwork: boolean;

  constructor(message: string, status = 500, code = 'API_ERROR', isOfflineOrNetwork = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.isOfflineOrNetwork = isOfflineOrNetwork;
  }
}

export function getSavedSpreadsheetIdPreference(): string {
  try {
    return localStorage.getItem(PREF_SPREADSHEET_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedSpreadsheetIdPreference(spreadsheetId: string): void {
  try {
    if (spreadsheetId) {
      localStorage.setItem(PREF_SPREADSHEET_ID_KEY, spreadsheetId);
    } else {
      localStorage.removeItem(PREF_SPREADSHEET_ID_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function getPendingQueue(spreadsheetId: string): PendingMutation[] {
  if (!spreadsheetId) return [];
  try {
    const raw = localStorage.getItem(`${QUEUE_PREFIX}${spreadsheetId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingQueue(spreadsheetId: string, queue: PendingMutation[]): void {
  if (!spreadsheetId) return;
  try {
    if (queue.length === 0) {
      localStorage.removeItem(`${QUEUE_PREFIX}${spreadsheetId}`);
    } else {
      localStorage.setItem(`${QUEUE_PREFIX}${spreadsheetId}`, JSON.stringify(queue));
    }
  } catch {
    // ignore
  }
}

export function enqueuePendingMutation(
  spreadsheetId: string,
  mutation: Omit<PendingMutation, 'id' | 'createdAt'>
): PendingMutation[] {
  const queue = getPendingQueue(spreadsheetId);
  const item: PendingMutation = {
    ...mutation,
    id: `Q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const updated = [...queue, item];
  savePendingQueue(spreadsheetId, updated);
  return updated;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  spreadsheetId?: string
): Promise<T> {
  const token = getAccessToken();
  const hasSession = hasServerSession();
  if (!token && !hasSession) {
    throw new ApiClientError(
      'Sesi Google belum aktif. Silakan masuk dengan akun Google Anda.',
      401,
      'NO_TOKEN'
    );
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new ApiClientError(
      'Koneksi internet terputus. Perubahan belum tersimpan ke server Google Spreadsheet.',
      0,
      'OFFLINE',
      true
    );
  }

  const headers: Record<string, string> = {
    'X-Requested-With': 'eRaporClient',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(spreadsheetId ? { 'X-Spreadsheet-Id': spreadsheetId } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiClientError(
      'Gagal terhubung ke server (jaringan terputus). Perubahan belum tersimpan di server.',
      0,
      'NETWORK_ERROR',
      true
    );
  }

  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearCachedToken();
      setServerSessionActive(false);
    }
    throw new ApiClientError(
      body?.error || `Permintaan gagal dengan kode ${res.status}`,
      res.status,
      body?.code || 'HTTP_ERROR',
      false
    );
  }

  return body as T;
}

export const apiClient = {
  async createServerSession(profile: AuthProfile): Promise<void> {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        credentials: 'include',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'X-Requested-With': 'eRaporClient',
        },
        body: JSON.stringify({
          displayName: profile.displayName,
          photoURL: profile.photoURL,
        }),
      });
      if (res.ok) {
        setServerSessionActive(true);
      }
    } catch {
      // Ignore network hiccup; in-memory Bearer token still works
    }
  },

  async restoreServerSession(): Promise<{
    authenticated: boolean;
    profile?: AuthProfile;
  }> {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'eRaporClient',
        },
      });
      if (!res.ok) return { authenticated: false };
      const data = (await res.json()) as {
        authenticated?: boolean;
        profile?: AuthProfile;
      };
      if (data.authenticated && data.profile?.email) {
        setServerSessionActive(true);
        return { authenticated: true, profile: data.profile };
      }
      setServerSessionActive(false);
      return { authenticated: false };
    } catch {
      return { authenticated: false };
    }
  },

  async logoutServerSession(): Promise<void> {
    setServerSessionActive(false);
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'eRaporClient',
        },
      });
    } catch {
      // ignore
    }
  },

  createSpreadsheet(title?: string): Promise<WorkspaceSnapshot> {
    return apiFetch<WorkspaceSnapshot>('/api/spreadsheet/create', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  },

  connectSpreadsheet(
    spreadsheetIdOrUrl: string
  ): Promise<WorkspaceSnapshot & { createdSheets?: string[] }> {
    return apiFetch<WorkspaceSnapshot & { createdSheets?: string[] }>(
      '/api/spreadsheet/connect',
      {
        method: 'POST',
        body: JSON.stringify({ spreadsheetId: spreadsheetIdOrUrl }),
      }
    );
  },

  testConnection(spreadsheetIdOrUrl: string): Promise<{
    connected: boolean;
    spreadsheetId: string;
    spreadsheetUrl: string;
    title: string;
    latencyMs: number;
    totalRequiredSheets: number;
    existingSheetsCount: number;
    createdSheets: string[];
    missingSheets: string[];
    testedAt: string;
  }> {
    return apiFetch('/api/spreadsheet/test', {
      method: 'POST',
      body: JSON.stringify({ spreadsheetId: spreadsheetIdOrUrl }),
    });
  },

  fetchSnapshot(spreadsheetId: string): Promise<WorkspaceSnapshot> {
    return apiFetch<WorkspaceSnapshot>('/api/workspace/snapshot', { method: 'GET' }, spreadsheetId);
  },

  upsertRecords(
    spreadsheetId: string,
    sheetName: SheetName,
    records: Array<Record<string, unknown>>,
    matchByFields?: string[]
  ): Promise<{ success: boolean; updatedCount: number; insertedCount: number; savedAt: string }> {
    return apiFetch(
      '/api/records/upsert',
      {
        method: 'POST',
        body: JSON.stringify({ sheetName, records, matchByFields }),
      },
      spreadsheetId
    );
  },

  deleteRecords(
    spreadsheetId: string,
    sheetName: SheetName,
    ids: string[]
  ): Promise<{ success: boolean; deletedCount: number }> {
    return apiFetch(
      '/api/records/delete',
      {
        method: 'POST',
        body: JSON.stringify({ sheetName, ids }),
      },
      spreadsheetId
    );
  },

  batchSaveGrades(
    spreadsheetId: string,
    payload: {
      kelas_id: string;
      mapel_id: string;
      tahun_ajaran_id: string;
      semester_id: string;
      autoGenerateDeskripsi?: boolean;
      entries: Array<Record<string, unknown>>;
    }
  ): Promise<{ success: boolean; processedCount: number; savedAt: string }> {
    return apiFetch(
      '/api/grades/batch-save',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      spreadsheetId
    );
  },

  exportBackup(spreadsheetId: string): Promise<Record<string, unknown>> {
    return apiFetch('/api/backup/export', { method: 'GET' }, spreadsheetId);
  },

  restoreBackup(
    spreadsheetId: string,
    sheets: Record<string, unknown[]>
  ): Promise<{ success: boolean; restoredSheets: number; restoredRows: number; restoredAt: string }> {
    return apiFetch(
      '/api/backup/restore',
      {
        method: 'POST',
        body: JSON.stringify({ sheets }),
      },
      spreadsheetId
    );
  },

  async flushPendingQueue(spreadsheetId: string): Promise<{
    flushed: number;
    remaining: PendingMutation[];
  }> {
    const queue = getPendingQueue(spreadsheetId);
    if (queue.length === 0) return { flushed: 0, remaining: [] };

    const remaining: PendingMutation[] = [];
    let flushed = 0;

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        await apiFetch(
          item.endpoint,
          {
            method: 'POST',
            body: JSON.stringify(item.payload),
          },
          spreadsheetId
        );
        flushed++;
      } catch (err) {
        if (err instanceof ApiClientError && err.isOfflineOrNetwork) {
          remaining.push(...queue.slice(i));
          break;
        }
        // Keep failed item for user inspection unless server rejected permanently
        remaining.push(item);
      }
    }

    savePendingQueue(spreadsheetId, remaining);
    return { flushed, remaining };
  },
};
