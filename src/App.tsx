import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calendar,
  CalendarCheck2,
  Calculator,
  ChevronDown,
  ChevronRight,
  Database,
  FileText,
  FolderKanban,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Printer,
  RefreshCw,
  Shield,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  SHEET_NAMES,
  type GradingConfig,
  type SheetName,
  type UserRole,
  type WorkspaceSnapshot,
} from './shared/sheetsSchema';
import {
  clearRememberedUserHint,
  getRememberedUserHint,
  googleGisSignIn,
  googleSignIn,
  hasServerSession,
  initAuth,
  logout,
  type AuthProfile,
} from './lib/googleAuth';
import {
  ApiClientError,
  apiClient,
  enqueuePendingMutation,
  getPendingQueue,
  getSavedSpreadsheetIdPreference,
  setSavedSpreadsheetIdPreference,
  type PendingMutation,
} from './lib/apiClient';
import {
  ConfirmModal,
  ToastContainer,
  type ConfirmDialogState,
  type ToastMessage,
} from './components/ConfirmModal';
import { GoogleSignInGate } from './components/GoogleSignInGate';
import { DashboardPage } from './components/DashboardPage';
import { DatabaseSettingsPage } from './components/DatabaseSettingsPage';
import { SchoolProfilePage } from './components/SchoolProfilePage';
import { TeachersPage } from './components/TeachersPage';
import { StudentsPage } from './components/StudentsPage';
import { ClassesPage } from './components/ClassesPage';
import { SubjectsPage } from './components/SubjectsPage';
import { AcademicYearPage } from './components/AcademicYearPage';
import { CpInputPage } from './components/CpInputPage';
import { LingkupMateriPage } from './components/LingkupMateriPage';
import { GradingPage } from './components/GradingPage';
import { AttendancePage } from './components/AttendancePage';
import { ExtracurricularPage } from './components/ExtracurricularPage';
import { HomeroomNotesPage } from './components/HomeroomNotesPage';
import { ProyekKokurikulerPage } from './components/ProyekKokurikulerPage';
import { ReportPrintPage } from './components/ReportPrintPage';
import { PRINT_DOC_OPTIONS, type PrintDocType } from './components/print/PrintDocTypes';
import { UsersRbacPage } from './components/UsersRbacPage';

interface NavItem {
  id: string;
  label: string;
  group: 'Utama' | 'Master Data' | 'Penilaian & Rapor' | 'Rapor Proyek' | 'Sistem';
  icon: React.FC<{ className?: string }>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    group: 'Utama',
    icon: LayoutDashboard,
    roles: ['Administrator', 'Operator', 'Guru', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'sekolah',
    label: 'Identitas Sekolah',
    group: 'Master Data',
    icon: Building2,
    roles: ['Administrator', 'Operator', 'Kepala Sekolah'],
  },
  {
    id: 'guru',
    label: 'Data Guru',
    group: 'Master Data',
    icon: Users,
    roles: ['Administrator', 'Operator', 'Kepala Sekolah'],
  },
  {
    id: 'siswa',
    label: 'Data Siswa',
    group: 'Master Data',
    icon: GraduationCap,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'kelas',
    label: 'Kelas & Rombel',
    group: 'Master Data',
    icon: Layers,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'mapel',
    label: 'Mata Pelajaran',
    group: 'Master Data',
    icon: BookOpen,
    roles: ['Administrator', 'Operator', 'Guru', 'Kepala Sekolah'],
  },
  {
    id: 'tahun-ajaran',
    label: 'Tahun Ajaran',
    group: 'Master Data',
    icon: Calendar,
    roles: ['Administrator', 'Operator', 'Kepala Sekolah'],
  },
  {
    id: 'input-cp',
    label: 'Input CP',
    group: 'Penilaian & Rapor',
    icon: ListChecks,
    roles: ['Administrator', 'Operator', 'Guru', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'lingkup-materi',
    label: 'Input Lingkup Materi',
    group: 'Penilaian & Rapor',
    icon: BookOpenCheck,
    roles: ['Administrator', 'Operator', 'Guru', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'nilai',
    label: 'Pengolahan Nilai',
    group: 'Penilaian & Rapor',
    icon: Calculator,
    roles: ['Administrator', 'Operator', 'Guru', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'absensi',
    label: 'Absensi Siswa',
    group: 'Penilaian & Rapor',
    icon: CalendarCheck2,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'ekskul',
    label: 'Ekstrakurikuler',
    group: 'Penilaian & Rapor',
    icon: Award,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'catatan',
    label: 'Catatan Wali Kelas',
    group: 'Penilaian & Rapor',
    icon: MessageSquare,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'cetak',
    label: 'Menu Cetak',
    group: 'Penilaian & Rapor',
    icon: Printer,
    roles: ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'proyek',
    label: 'Proyek',
    group: 'Rapor Proyek',
    icon: FolderKanban,
    roles: ['Wali Kelas', 'Administrator', 'Operator'],
  },
  {
    id: 'cetak-kokurikuler',
    label: 'Cetak Rapor Kokurikuler',
    group: 'Rapor Proyek',
    icon: FileText,
    roles: ['Wali Kelas', 'Administrator', 'Operator', 'Kepala Sekolah'],
  },
  {
    id: 'database',
    label: 'Pengaturan Database',
    group: 'Sistem',
    icon: Database,
    roles: ['Administrator', 'Operator', 'Guru', 'Wali Kelas', 'Kepala Sekolah'],
  },
  {
    id: 'pengguna',
    label: 'Pengguna & Hak Akses',
    group: 'Sistem',
    icon: Shield,
    roles: ['Administrator'],
  },
];

export default function App() {
  const [authUser, setAuthUser] = useState<AuthProfile | null>(null);
  const [rememberedUser, setRememberedUser] = useState<AuthProfile | null>(() =>
    getRememberedUserHint()
  );
  const [hasToken, setHasToken] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      return sessionStorage.getItem('erapor_active_tab') || 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const [activePrintDoc, setActivePrintDoc] = useState<PrintDocType>('rapor');
  const [cetakMenuOpen, setCetakMenuOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingQueue, setPendingQueue] = useState<PendingMutation[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [confirmState, setConfirmState] = useState<ConfirmDialogState>({
    open: false,
    title: '',
    description: '',
    onConfirm: () => {},
  });
  const [confirmLoading, setConfirmLoading] = useState(false);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, message?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, type, title, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  // Network listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      notify('info', 'Koneksi Internet Pulih', 'Anda dapat menyinkronkan data dengan Google Sheets.');
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify(
        'warning',
        'Koneksi Internet Terputus',
        'Perubahan baru akan ditampung di antrean sementara dan belum tersimpan di server.'
      );
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [notify]);

  // Persist active tab across reloads within the browser tab
  useEffect(() => {
    try {
      sessionStorage.setItem('erapor_active_tab', activeTab);
    } catch {
      // ignore storage errors
    }
  }, [activeTab]);

  // Auth listener
  useEffect(() => {
    return initAuth(
      (profile) => {
        setAuthUser(profile);
        setRememberedUser(profile);
        setHasToken(true);
      },
      (profile) => {
        if (hasServerSession()) return;
        setAuthUser(profile);
        if (profile) {
          setRememberedUser(profile);
        }
        setHasToken(false);
        setSnapshot(null);
      }
    );
  }, []);

  const loadSnapshot = useCallback(
    async (spreadsheetId: string) => {
      setIsSyncing(true);
      try {
        const snap = await apiClient.fetchSnapshot(spreadsheetId);
        setSnapshot(snap);
        setSavedSpreadsheetIdPreference(snap.spreadsheetId);
        setPendingQueue(getPendingQueue(snap.spreadsheetId));
        setAuthError(null);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat data Spreadsheet.';
        setAuthError(msg);
        if (err instanceof ApiClientError && err.status === 401) {
          setHasToken(false);
          setSnapshot(null);
        }
        notify('error', 'Gagal Memuat Database', msg);
      } finally {
        setIsSyncing(false);
      }
    },
    [notify]
  );

  // Restore HttpOnly server session on page reload
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const restored = await apiClient.restoreServerSession();
        if (cancelled) return;
        if (restored.authenticated && restored.profile) {
          setAuthUser(restored.profile);
          setRememberedUser(restored.profile);
          setHasToken(true);
          const savedId = getSavedSpreadsheetIdPreference();
          if (savedId) {
            await loadSnapshot(savedId);
          }
        } else {
          const hint = getRememberedUserHint();
          if (hint) {
            setRememberedUser(hint);
          }
        }
      } finally {
        if (!cancelled) {
          setIsRestoringSession(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadSnapshot]);

  const completeSignIn = async (res: { profile: AuthProfile; accessToken: string }) => {
    setAuthUser(res.profile);
    setRememberedUser(res.profile);
    setHasToken(true);
    await apiClient.createServerSession(res.profile);
    const savedId = getSavedSpreadsheetIdPreference();
    if (savedId) {
      await loadSnapshot(savedId);
    }
  };

  const handleGoogleSignIn = async (loginHint?: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleSignIn(loginHint);
      await completeSignIn(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      setAuthError(msg);
      notify('error', 'Autentikasi Gagal', msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleDirectOAuthSignIn = async (loginHint?: string) => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const res = await googleGisSignIn(loginHint);
      await completeSignIn(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk dengan Google OAuth.';
      setAuthError(msg);
      notify('error', 'Autentikasi Gagal', msg);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleConnectExisting = async (idOrUrl: string) => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      const res = await apiClient.connectSpreadsheet(idOrUrl);
      setSnapshot(res);
      setSavedSpreadsheetIdPreference(res.spreadsheetId);
      setPendingQueue(getPendingQueue(res.spreadsheetId));
      notify(
        'success',
        'Spreadsheet Terhubung',
        res.createdSheets && res.createdSheets.length > 0
          ? `Berhasil membuat ${res.createdSheets.length} sheet yang belum ada dan menyinkronkan database.`
          : `Terhubung ke "${res.spreadsheetTitle}".`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungkan Spreadsheet.';
      setAuthError(msg);
      notify('error', 'Koneksi Spreadsheet Gagal', msg);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleCreateNew = async (title: string) => {
    setIsConnecting(true);
    setAuthError(null);
    try {
      const res = await apiClient.createSpreadsheet(title);
      setSnapshot(res);
      setSavedSpreadsheetIdPreference(res.spreadsheetId);
      setPendingQueue([]);
      notify(
        'success',
        'Spreadsheet Baru Dibuat',
        `19 sheet standar e-RAPOR DIGITAL telah disiapkan di "${res.spreadsheetTitle}".`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat Spreadsheet baru.';
      setAuthError(msg);
      notify('error', 'Gagal Membuat Spreadsheet', msg);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleLogout = async () => {
    await apiClient.logoutServerSession();
    await logout();
    setAuthUser(null);
    setRememberedUser(null);
    setHasToken(false);
    setSnapshot(null);
    setAuthError(null);
  };

  const refreshSnapshot = useCallback(async () => {
    if (!snapshot) return;
    await loadSnapshot(snapshot.spreadsheetId);
  }, [snapshot, loadSnapshot]);

  const handleManualSync = async () => {
    if (!snapshot) return;
    setIsSyncing(true);
    try {
      const q = getPendingQueue(snapshot.spreadsheetId);
      if (q.length > 0) {
        const res = await apiClient.flushPendingQueue(snapshot.spreadsheetId);
        setPendingQueue(res.remaining);
        if (res.flushed > 0) {
          notify('success', 'Antrean Terkirim', `${res.flushed} perubahan tertunda telah disinkronkan.`);
        }
      }
      await loadSnapshot(snapshot.spreadsheetId);
      notify('success', 'Sinkronisasi Selesai', 'Seluruh data diperbarui dari Google Spreadsheet.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFlushQueue = async () => {
    if (!snapshot) return;
    setIsSyncing(true);
    try {
      const res = await apiClient.flushPendingQueue(snapshot.spreadsheetId);
      setPendingQueue(res.remaining);
      if (res.flushed > 0) {
        await loadSnapshot(snapshot.spreadsheetId);
        notify('success', 'Antrean Berhasil Dikirim', `${res.flushed} perubahan tersimpan ke server.`);
      } else if (res.remaining.length > 0) {
        notify('error', 'Sebagian Antrean Gagal', 'Periksa koneksi atau hak akses Anda.');
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveRecords = async (
    sheetName: SheetName,
    records: Array<Record<string, unknown>>,
    matchByFields?: string[]
  ) => {
    if (!snapshot) return;
    try {
      const res = await apiClient.upsertRecords(
        snapshot.spreadsheetId,
        sheetName,
        records,
        matchByFields
      );
      await loadSnapshot(snapshot.spreadsheetId);
      notify(
        'success',
        'Tersimpan di Google Spreadsheet',
        `${res.insertedCount + res.updatedCount} baris pada ${sheetName} berhasil diperbarui.`
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.isOfflineOrNetwork) {
        const nextQ = enqueuePendingMutation(snapshot.spreadsheetId, {
          endpoint: '/api/records/upsert',
          payload: { sheetName, records, matchByFields },
          description: `Simpan ${records.length} data ke ${sheetName}`,
        });
        setPendingQueue(nextQ);
        notify(
          'warning',
          'Belum Tersimpan di Server (Offline)',
          'Data dimasukkan ke antrean sementara dan akan dikirim ulang saat koneksi pulih.'
        );
        return;
      }
      notify(
        'error',
        'Gagal Menyimpan Data',
        err instanceof Error ? err.message : 'Terjadi kesalahan server.'
      );
      throw err;
    }
  };

  const handleDeleteRecords = async (sheetName: SheetName, ids: string[]) => {
    if (!snapshot) return;
    try {
      const res = await apiClient.deleteRecords(snapshot.spreadsheetId, sheetName, ids);
      await loadSnapshot(snapshot.spreadsheetId);
      notify(
        'success',
        'Data Dihapus',
        `${res.deletedCount} baris dihapus dari sheet ${sheetName}.`
      );
    } catch (err) {
      notify(
        'error',
        'Gagal Menghapus Data',
        err instanceof Error ? err.message : 'Terjadi kesalahan server.'
      );
      throw err;
    }
  };

  const handleBatchSaveGrades = async (payload: {
    kelas_id: string;
    mapel_id: string;
    tahun_ajaran_id: string;
    semester_id: string;
    autoGenerateDeskripsi?: boolean;
    entries: Array<Record<string, unknown>>;
  }) => {
    if (!snapshot) return;
    try {
      const res = await apiClient.batchSaveGrades(snapshot.spreadsheetId, payload);
      await loadSnapshot(snapshot.spreadsheetId);
      notify(
        'success',
        'Nilai Tersimpan',
        `${res.processedCount} nilai siswa & deskripsi diperbarui di Google Spreadsheet.`
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.isOfflineOrNetwork) {
        const nextQ = enqueuePendingMutation(snapshot.spreadsheetId, {
          endpoint: '/api/grades/batch-save',
          payload,
          description: `Simpan ${payload.entries.length} nilai siswa`,
        });
        setPendingQueue(nextQ);
        notify(
          'warning',
          'Koneksi Terputus — Masuk Antrean',
          'Nilai belum tersimpan di server Google Spreadsheet. Klik Kirim Ulang saat online.'
        );
        return;
      }
      notify(
        'error',
        'Gagal Menyimpan Nilai',
        err instanceof Error ? err.message : 'Terjadi kesalahan server.'
      );
      throw err;
    }
  };

  const handleSaveGradingConfig = async (newConfig: GradingConfig) => {
    await handleSaveRecords(SHEET_NAMES.PENGATURAN, [
      {
        id: 'CFG_BOBOT_NILAI',
        kunci: 'BOBOT_NILAI',
        nilai: JSON.stringify(newConfig),
        kategori: 'SISTEM',
        keterangan: 'Rumus bobot nilai formatif, sumatif, KKM, dan predikat',
      },
    ]);
  };

  const visibleNavItems = useMemo(() => {
    if (!snapshot) return [];
    return NAV_ITEMS.filter((item) => item.roles.includes(snapshot.currentUser.role));
  }, [snapshot]);

  const navGroups = useMemo(() => {
    const groups: Array<{ title: NavItem['group']; items: NavItem[] }> = [
      { title: 'Utama', items: [] },
      { title: 'Master Data', items: [] },
      { title: 'Penilaian & Rapor', items: [] },
      { title: 'Rapor Proyek', items: [] },
      { title: 'Sistem', items: [] },
    ];
    for (const item of visibleNavItems) {
      groups.find((g) => g.title === item.group)?.items.push(item);
    }
    return groups.filter((g) => g.items.length > 0);
  }, [visibleNavItems]);

  const activeSchool = snapshot?.data.IDENTITAS_SEKOLAH[0];
  const activeTahun = snapshot?.data.DATA_TAHUN_AJARAN.find(
    (t) => t.id === snapshot.activeTahunAjaranId
  );
  const activeSemester = snapshot?.data.DATA_SEMESTER.find(
    (s) => s.id === snapshot.activeSemesterId
  );

  if (isRestoringSession) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white px-8 py-7 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-700 text-white">
            <GraduationCap className="h-6 w-6 animate-pulse" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Memulihkan sesi login...</p>
          <p className="text-xs text-slate-500">Menghubungkan kembali ke Google Spreadsheet Anda</p>
        </div>
      </div>
    );
  }

  // If not authenticated or no spreadsheet connected yet
  if (!hasToken || !snapshot) {
    return (
      <>
        <GoogleSignInGate
          isAuthenticated={hasToken}
          userEmail={authUser?.email || undefined}
          rememberedUser={rememberedUser}
          isSigningIn={isSigningIn}
          isConnecting={isConnecting || isSyncing}
          authError={authError}
          initialSpreadsheetInput={getSavedSpreadsheetIdPreference()}
          onGoogleSignIn={(hint) => handleGoogleSignIn(hint)}
          onDirectOAuthSignIn={(hint) => handleDirectOAuthSignIn(hint)}
          onClearRememberedUser={() => {
            clearRememberedUserHint();
            setRememberedUser(null);
          }}
          onConnectExisting={handleConnectExisting}
          onCreateNew={handleCreateNew}
          onLogout={handleLogout}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const canEditMaster =
    snapshot.currentUser.role === 'Administrator' ||
    snapshot.currentUser.role === 'Operator';

  const openConfirm = (cfg: ConfirmDialogState) => setConfirmState(cfg);

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold text-slate-900">
              e-RAPOR DIGITAL
            </div>
            <div className="truncate text-[11px] text-slate-500">Google Sheets Terpusat</div>
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => (
            <div key={group.title}>
              <p className="px-3 text-[11px] font-bold tracking-wide text-slate-400">
                {group.title}
              </p>
              <div className="mt-1.5 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.id === 'cetak-kokurikuler'
                      ? activeTab === 'cetak' && activePrintDoc === 'kokurikuler'
                      : item.id === 'cetak'
                      ? activeTab === 'cetak' && activePrintDoc !== 'kokurikuler'
                      : activeTab === item.id;
                  if (item.id === 'cetak') {
                    return (
                      <div key={item.id} className="space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('cetak');
                            setCetakMenuOpen((prev) => (active ? !prev : true));
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-blue-50 font-semibold text-blue-800'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 ${
                                active ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {cetakMenuOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          )}
                        </button>
                        {cetakMenuOpen && (
                          <div className="ml-4 space-y-0.5 border-l border-slate-200 pl-2.5">
                            {PRINT_DOC_OPTIONS.map((sub) => {
                              const subActive = activeTab === 'cetak' && activePrintDoc === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => {
                                    setActiveTab('cetak');
                                    setActivePrintDoc(sub.id);
                                  }}
                                  className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-xs transition-colors whitespace-nowrap ${
                                    subActive
                                      ? 'bg-blue-700 font-semibold text-white'
                                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                  }`}
                                >
                                  <span className="truncate">{sub.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id === 'cetak-kokurikuler') {
                          setActivePrintDoc('kokurikuler');
                          setActiveTab('cetak');
                        } else {
                          setActiveTab(item.id);
                        }
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-blue-50 font-semibold text-blue-800'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-blue-700' : 'text-slate-400'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs">
          <div className="font-semibold text-slate-900 truncate">{snapshot.currentUser.name}</div>
          <div className="text-slate-500 truncate">
            {snapshot.currentUser.role} · {snapshot.currentUser.email}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="font-display text-sm font-bold text-slate-900">e-RAPOR DIGITAL</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {navGroups.map((group) => (
                <div key={group.title}>
                  <p className="px-3 text-[11px] font-bold text-slate-400">{group.title}</p>
                  <div className="mt-1.5 space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        item.id === 'cetak-kokurikuler'
                          ? activeTab === 'cetak' && activePrintDoc === 'kokurikuler'
                          : item.id === 'cetak'
                          ? activeTab === 'cetak' && activePrintDoc !== 'kokurikuler'
                          : activeTab === item.id;
                      if (item.id === 'cetak') {
                        return (
                          <div key={item.id} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => setCetakMenuOpen((prev) => !prev)}
                              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                                active
                                  ? 'bg-blue-50 font-semibold text-blue-800'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              <span className="flex items-center gap-2.5">
                                <Icon className="h-4 w-4 shrink-0" />
                                <span>{item.label}</span>
                              </span>
                              {cetakMenuOpen ? (
                                <ChevronDown className="h-4 w-4 shrink-0" />
                              ) : (
                                <ChevronRight className="h-4 w-4 shrink-0" />
                              )}
                            </button>
                            {cetakMenuOpen && (
                              <div className="ml-4 space-y-0.5 border-l border-slate-200 pl-2.5">
                                {PRINT_DOC_OPTIONS.map((sub) => {
                                  const subActive =
                                    activeTab === 'cetak' && activePrintDoc === sub.id;
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => {
                                        setActiveTab('cetak');
                                        setActivePrintDoc(sub.id);
                                        setMobileMenuOpen(false);
                                      }}
                                      className={`flex w-full items-center rounded-md px-2.5 py-2 text-left text-xs ${
                                        subActive
                                          ? 'bg-blue-700 font-semibold text-white'
                                          : 'text-slate-600 hover:bg-slate-100'
                                      }`}
                                    >
                                      {sub.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.id === 'cetak-kokurikuler') {
                              setActivePrintDoc('kokurikuler');
                              setActiveTab('cetak');
                            } else {
                              setActiveTab(item.id);
                            }
                            setMobileMenuOpen(false);
                          }}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                            active
                              ? 'bg-blue-50 font-semibold text-blue-800'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold text-slate-900 sm:text-base">
                {activeSchool?.nama_sekolah || 'Sekolah Belum Diatur'}
              </div>
              <div className="hidden truncate text-xs text-slate-500 sm:block">
                TA {activeTahun?.tahun_ajaran || '-'} · Semester{' '}
                {activeSemester?.nama_semester || '-'} · {snapshot.currentUser.role}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                <WifiOff className="h-4 w-4" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            {pendingQueue.length > 0 && (
              <button
                type="button"
                disabled={!isOnline || isSyncing}
                onClick={handleFlushQueue}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                Antrean ({pendingQueue.length})
              </button>
            )}

            <button
              type="button"
              disabled={isSyncing}
              onClick={handleManualSync}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              title={`Terakhir sinkron: ${new Date(snapshot.lastSyncedAt).toLocaleTimeString('id-ID')}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-blue-700' : ''}`} />
              <span className="hidden sm:inline">Sinkronisasi</span>
            </button>
          </div>
        </header>

        {/* Viewport Content */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'dashboard' && (
            <DashboardPage snapshot={snapshot} onNavigate={setActiveTab} />
          )}

          {activeTab === 'sekolah' && (
            <SchoolProfilePage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'guru' && (
            <TeachersPage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'siswa' && (
            <StudentsPage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'kelas' && (
            <ClassesPage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'mapel' && (
            <SubjectsPage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'tahun-ajaran' && (
            <AcademicYearPage
              snapshot={snapshot}
              canEdit={canEditMaster}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'input-cp' && (
            <CpInputPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onNotify={notify}
            />
          )}

          {activeTab === 'lingkup-materi' && (
            <LingkupMateriPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onNotify={notify}
            />
          )}

          {activeTab === 'nilai' && (
            <GradingPage
              snapshot={snapshot}
              isOnline={isOnline}
              onBatchSaveGrades={handleBatchSaveGrades}
              onSaveConfig={handleSaveGradingConfig}
              onNotify={notify}
            />
          )}

          {activeTab === 'absensi' && (
            <AttendancePage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onNotify={notify}
            />
          )}

          {activeTab === 'ekskul' && (
            <ExtracurricularPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'catatan' && (
            <HomeroomNotesPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
            />
          )}

          {activeTab === 'cetak' && (
            <ReportPrintPage
              snapshot={snapshot}
              activeDoc={activePrintDoc}
              onChangeDoc={setActivePrintDoc}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'proyek' && (
            <ProyekKokurikulerPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNavigateToPrintKokurikuler={() => {
                setActivePrintDoc('kokurikuler');
                setActiveTab('cetak');
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'database' && (
            <DatabaseSettingsPage
              snapshot={snapshot}
              isSyncing={isSyncing}
              isOnline={isOnline}
              pendingQueue={pendingQueue}
              onConnectSpreadsheet={handleConnectExisting}
              onCreateSpreadsheet={handleCreateNew}
              onManualSync={handleManualSync}
              onFlushQueue={handleFlushQueue}
              onRefreshSnapshot={refreshSnapshot}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}

          {activeTab === 'pengguna' && snapshot.currentUser.role === 'Administrator' && (
            <UsersRbacPage
              snapshot={snapshot}
              onSaveRecords={(s, r) => handleSaveRecords(s, r)}
              onDeleteRecords={(s, ids) => handleDeleteRecords(s, ids)}
              onOpenConfirm={openConfirm}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Confirmation Dialog & Notifications */}
      {confirmState.open && (
        <ConfirmModal
          state={{
            ...confirmState,
            onConfirm: async () => {
              setConfirmLoading(true);
              try {
                await confirmState.onConfirm();
                setConfirmState((p) => ({ ...p, open: false }));
              } finally {
                setConfirmLoading(false);
              }
            },
          }}
          loading={confirmLoading}
          onClose={() => {
            if (!confirmLoading) {
              setConfirmState((p) => ({ ...p, open: false }));
            }
          }}
        />
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((p) => p.filter((t) => t.id !== id))}
      />
    </div>
  );
}
