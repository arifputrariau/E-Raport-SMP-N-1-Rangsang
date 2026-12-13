import crypto from 'node:crypto';
import {
  ALL_SHEET_NAMES,
  SHEET_HEADERS,
  SHEET_NAMES,
  type BaseRecord,
  type SheetName,
} from '../src/shared/sheetsSchema.ts';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const TOKEN_INFO_URL = 'https://www.googleapis.com/oauth2/v3/tokeninfo';

export interface VerifiedTokenInfo {
  email: string;
  scope: string;
  exp: number;
  name?: string;
}

interface CachedTokenEntry {
  info: VerifiedTokenInfo;
  expiresAtMs: number;
}

const tokenCache = new Map<string, CachedTokenEntry>();

export class HttpError extends Error {
  status: number;
  code: string;
  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  maxRetries = 3
): Promise<Response> {
  let attempt = 0;
  let lastError: unknown;

  while (attempt <= maxRetries) {
    try {
      const response = await fetch(url, init);
      if (
        response.status === 429 ||
        response.status === 500 ||
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504
      ) {
        if (attempt === maxRetries) return response;
        const backoff = Math.min(4000, 350 * Math.pow(2, attempt)) + Math.floor(Math.random() * 150);
        await new Promise((r) => setTimeout(r, backoff));
        attempt++;
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      const backoff = Math.min(4000, 350 * Math.pow(2, attempt)) + Math.floor(Math.random() * 150);
      await new Promise((r) => setTimeout(r, backoff));
      attempt++;
    }
  }

  throw new HttpError(
    503,
    lastError instanceof Error
      ? `Gagal menghubungi server Google: ${lastError.message}`
      : 'Gagal menghubungi server Google.',
    'UPSTREAM_UNAVAILABLE'
  );
}

export async function verifyGoogleAccessToken(accessToken: string): Promise<VerifiedTokenInfo> {
  if (!accessToken || accessToken.length < 20) {
    throw new HttpError(401, 'Token akses Google tidak valid atau kosong.', 'UNAUTHORIZED');
  }

  const tokenHash = crypto.createHash('sha256').update(accessToken).digest('hex');
  const cached = tokenCache.get(tokenHash);
  const now = Date.now();
  if (cached && cached.expiresAtMs > now + 15_000) {
    return cached.info;
  }

  const res = await fetchWithRetry(
    `${TOKEN_INFO_URL}?access_token=${encodeURIComponent(accessToken)}`,
    { method: 'GET' },
    2
  );

  if (!res.ok) {
    tokenCache.delete(tokenHash);
    throw new HttpError(
      401,
      'Sesi Google Anda telah kedaluwarsa atau tidak valid. Silakan masuk kembali.',
      'TOKEN_EXPIRED'
    );
  }

  const data = (await res.json()) as {
    email?: string;
    email_verified?: string | boolean;
    scope?: string;
    expires_in?: string | number;
    exp?: string | number;
  };

  let email = data.email || '';
  if (!email) {
    const uiRes = await fetchWithRetry(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      { headers: { Authorization: `Bearer ${accessToken}` } },
      1
    );
    if (uiRes.ok) {
      const ui = (await uiRes.json()) as { email?: string };
      email = ui.email || '';
    }
  }

  if (!email) {
    throw new HttpError(401, 'Email akun Google tidak terdeteksi pada token.', 'INVALID_TOKEN');
  }

  const scopes = (data.scope || '').split(/\s+/);
  const hasSheetsScope = scopes.some(
    (s) =>
      s === 'https://www.googleapis.com/auth/spreadsheets' ||
      s === 'https://www.googleapis.com/auth/drive'
  );
  if (!hasSheetsScope) {
    throw new HttpError(
      403,
      'Izin akses Google Sheets belum diberikan. Silakan masuk ulang dan setujui izin Google Sheets.',
      'MISSING_SCOPE'
    );
  }

  const expiresInSec = Number(data.expires_in || 300);
  const ttlMs = Math.min(Math.max(expiresInSec, 30), 300) * 1000;
  const info: VerifiedTokenInfo = {
    email: email.toLowerCase(),
    scope: data.scope || '',
    exp: Number(data.exp || Math.floor(now / 1000) + 300),
  };

  tokenCache.set(tokenHash, {
    info,
    expiresAtMs: now + ttlMs,
  });

  return info;
}

async function parseGoogleError(res: Response, fallbackMsg: string): Promise<never> {
  let detail = fallbackMsg;
  let code = 'SHEETS_API_ERROR';
  try {
    const json = (await res.json()) as { error?: { message?: string; status?: string } };
    if (json?.error?.message) {
      detail = json.error.message;
    }
    if (json?.error?.status) {
      code = json.error.status;
    }
  } catch {
    // ignore parse error
  }

  if (res.status === 401) {
    throw new HttpError(401, 'Sesi Google kedaluwarsa. Silakan masuk ulang.', 'TOKEN_EXPIRED');
  }
  if (res.status === 403) {
    throw new HttpError(
      403,
      `Akses ke Spreadsheet ditolak: pastikan akun Google Anda memiliki izin Editor pada Spreadsheet ini. (${detail})`,
      'SPREADSHEET_FORBIDDEN'
    );
  }
  if (res.status === 404) {
    throw new HttpError(
      404,
      'Spreadsheet tidak ditemukan. Periksa kembali URL atau Spreadsheet ID.',
      'SPREADSHEET_NOT_FOUND'
    );
  }
  throw new HttpError(res.status >= 400 ? res.status : 500, detail, code);
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  sheets: Array<{ sheetId: number; title: string }>;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const url = `${SHEETS_API_BASE}/${encodeURIComponent(
    spreadsheetId
  )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`;

  const res = await fetchWithRetry(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    await parseGoogleError(res, 'Gagal membaca metadata Spreadsheet.');
  }

  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetUrl: data.spreadsheetUrl,
    title: data.properties?.title || 'e-RAPOR DIGITAL Database',
    sheets: (data.sheets || [])
      .map((s) => ({
        sheetId: s.properties?.sheetId ?? 0,
        title: s.properties?.title ?? '',
      }))
      .filter((s) => s.title.length > 0),
  };
}

export async function createNewSpreadsheet(
  accessToken: string,
  title = 'e-RAPOR DIGITAL — Database Terpusat'
): Promise<SpreadsheetMetadata> {
  const body = {
    properties: {
      title,
    },
    sheets: ALL_SHEET_NAMES.map((name, idx) => ({
      properties: {
        sheetId: idx + 1,
        title: name,
        gridProperties: {
          frozenRowCount: 1,
        },
      },
    })),
  };

  const res = await fetchWithRetry(SHEETS_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    await parseGoogleError(res, 'Gagal membuat Spreadsheet baru.');
  }

  const created = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const meta: SpreadsheetMetadata = {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl,
    title: created.properties?.title || title,
    sheets: (created.sheets || []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? '',
    })),
  };

  await writeSheetHeadersAndFormatting(accessToken, meta.spreadsheetId, meta.sheets);
  return meta;
}

async function writeSheetHeadersAndFormatting(
  accessToken: string,
  spreadsheetId: string,
  targetSheets: Array<{ sheetId: number; title: string }>
): Promise<void> {
  const valueData = targetSheets
    .filter((s) => (ALL_SHEET_NAMES as string[]).includes(s.title))
    .map((s) => ({
      range: `'${s.title}'!A1`,
      majorDimension: 'ROWS',
      values: [SHEET_HEADERS[s.title as SheetName]],
    }));

  if (valueData.length > 0) {
    const valRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: valueData,
        }),
      }
    );
    if (!valRes.ok) {
      await parseGoogleError(valRes, 'Gagal menulis header kolom sheet.');
    }
  }

  const formatRequests = targetSheets
    .filter((s) => (ALL_SHEET_NAMES as string[]).includes(s.title))
    .flatMap((s) => [
      {
        updateSheetProperties: {
          properties: {
            sheetId: s.sheetId,
            gridProperties: { frozenRowCount: 1 },
          },
          fields: 'gridProperties.frozenRowCount',
        },
      },
      {
        repeatCell: {
          range: {
            sheetId: s.sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
            endColumnIndex: SHEET_HEADERS[s.title as SheetName].length,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.117, green: 0.227, blue: 0.541 },
              textFormat: {
                foregroundColor: { red: 1, green: 1, blue: 1 },
                bold: true,
                fontSize: 10,
              },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
    ]);

  if (formatRequests.length > 0) {
    const fmtRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests: formatRequests }),
      }
    );
    if (!fmtRes.ok) {
      // Formatting is non-fatal, log only
      console.warn('Warning: gagal memformat header sheet:', await fmtRes.text());
    }
  }
}

export async function inspectAndInitializeSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  metadata: SpreadsheetMetadata;
  createdSheets: string[];
  initializedHeaders: string[];
}> {
  let metadata = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(metadata.sheets.map((s) => s.title));
  const missingSheets = ALL_SHEET_NAMES.filter((name) => !existingTitles.has(name));

  if (missingSheets.length > 0) {
    const addRequests = missingSheets.map((name) => ({
      addSheet: {
        properties: {
          title: name,
          gridProperties: { frozenRowCount: 1 },
        },
      },
    }));

    const addRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests: addRequests }),
      }
    );

    if (!addRes.ok) {
      await parseGoogleError(addRes, 'Gagal membuat sheet yang belum tersedia.');
    }

    metadata = await getSpreadsheetMetadata(accessToken, spreadsheetId);
    const createdObjs = metadata.sheets.filter((s) => missingSheets.includes(s.title as SheetName));
    await writeSheetHeadersAndFormatting(accessToken, spreadsheetId, createdObjs);
  }

  // Check header row 1 of all existing sheets in one batchGet
  const headerRanges = ALL_SHEET_NAMES.map((s) => `'${s}'!A1:Z1`);
  const query = headerRanges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const headerRes = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  const initializedHeaders: string[] = [];
  if (headerRes.ok) {
    const json = (await headerRes.json()) as {
      valueRanges?: Array<{ range: string; values?: string[][] }>;
    };
    const sheetsNeedingHeaders: Array<{ sheetId: number; title: string }> = [];
    (json.valueRanges || []).forEach((vr, index) => {
      const sheetName = ALL_SHEET_NAMES[index];
      const firstRow = vr.values?.[0] || [];
      const expectedHeaders = SHEET_HEADERS[sheetName];
      if (
        firstRow.length === 0 ||
        firstRow[0] !== 'id' ||
        firstRow.length < expectedHeaders.length
      ) {
        const metaSheet = metadata.sheets.find((s) => s.title === sheetName);
        if (metaSheet && !missingSheets.includes(sheetName)) {
          sheetsNeedingHeaders.push(metaSheet);
          initializedHeaders.push(sheetName);
        }
      }
    });
    if (sheetsNeedingHeaders.length > 0) {
      await writeSheetHeadersAndFormatting(accessToken, spreadsheetId, sheetsNeedingHeaders);
    }
  }

  return {
    metadata,
    createdSheets: missingSheets,
    initializedHeaders,
  };
}

export interface SheetRowWithIndex<T extends BaseRecord = BaseRecord> {
  rowNumber: number; // 1-based row number in Google Sheets
  record: T;
}

export type AllSheetsIndexed = Record<SheetName, Array<SheetRowWithIndex<any>>>;

export async function batchReadAllSheets(
  accessToken: string,
  spreadsheetId: string
): Promise<AllSheetsIndexed> {
  const ranges = ALL_SHEET_NAMES.map((s) => `'${s}'!A1:Z`);
  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    await parseGoogleError(res, 'Gagal membaca seluruh sheet dari Spreadsheet.');
  }

  const json = (await res.json()) as {
    valueRanges?: Array<{ range: string; values?: string[][] }>;
  };

  const result = {} as AllSheetsIndexed;
  ALL_SHEET_NAMES.forEach((sheetName, idx) => {
    const rawValues = json.valueRanges?.[idx]?.values || [];
    const expectedHeaders = SHEET_HEADERS[sheetName];
    const headerRow = rawValues[0] || expectedHeaders;
    const rows: Array<SheetRowWithIndex<any>> = [];

    for (let i = 1; i < rawValues.length; i++) {
      const row = rawValues[i];
      if (!row || row.length === 0 || row.every((cell) => !String(cell ?? '').trim())) {
        continue;
      }
      const obj: Record<string, string> = {};
      for (let c = 0; c < expectedHeaders.length; c++) {
        const key = expectedHeaders[c];
        const headerIdx = headerRow.indexOf(key);
        const colIdx = headerIdx >= 0 ? headerIdx : c;
        obj[key] = row[colIdx] !== undefined ? String(row[colIdx]) : '';
      }
      if (!obj.id) {
        continue;
      }
      rows.push({
        rowNumber: i + 1,
        record: obj as unknown as BaseRecord,
      });
    }

    result[sheetName] = rows;
  });

  return result;
}

export async function batchReadSpecificSheets(
  accessToken: string,
  spreadsheetId: string,
  sheetNames: SheetName[]
): Promise<Partial<AllSheetsIndexed>> {
  const uniqueNames = Array.from(new Set(sheetNames));
  const ranges = uniqueNames.map((s) => `'${s}'!A1:Z`);
  const query = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');
  const res = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchGet?${query}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok) {
    await parseGoogleError(res, 'Gagal membaca data sheet dari Spreadsheet.');
  }

  const json = (await res.json()) as {
    valueRanges?: Array<{ range: string; values?: string[][] }>;
  };

  const result: Partial<AllSheetsIndexed> = {};
  uniqueNames.forEach((sheetName, idx) => {
    const rawValues = json.valueRanges?.[idx]?.values || [];
    const expectedHeaders = SHEET_HEADERS[sheetName];
    const headerRow = rawValues[0] || expectedHeaders;
    const rows: Array<SheetRowWithIndex<any>> = [];

    for (let i = 1; i < rawValues.length; i++) {
      const row = rawValues[i];
      if (!row || row.length === 0 || row.every((cell) => !String(cell ?? '').trim())) {
        continue;
      }
      const obj: Record<string, string> = {};
      for (let c = 0; c < expectedHeaders.length; c++) {
        const key = expectedHeaders[c];
        const headerIdx = headerRow.indexOf(key);
        const colIdx = headerIdx >= 0 ? headerIdx : c;
        obj[key] = row[colIdx] !== undefined ? String(row[colIdx]) : '';
      }
      if (!obj.id) continue;
      rows.push({
        rowNumber: i + 1,
        record: obj as unknown as BaseRecord,
      });
    }

    result[sheetName] = rows;
  });

  return result;
}

export interface UpsertBatchInput {
  sheetName: SheetName;
  records: Array<Record<string, unknown>>;
  matchByFields?: string[]; // optional composite business key if id isn't pre-known
}

export interface UpsertBatchResult {
  updatedCount: number;
  insertedCount: number;
  savedRecords: Record<SheetName, Array<Record<string, string>>>;
}

function columnIndexToLetter(colCount: number): string {
  let temp = '';
  let num = colCount;
  while (num > 0) {
    const rem = (num - 1) % 26;
    temp = String.fromCharCode(65 + rem) + temp;
    num = Math.floor((num - 1) / 26);
  }
  return temp || 'A';
}

export async function batchUpsertSheets(
  accessToken: string,
  spreadsheetId: string,
  batches: UpsertBatchInput[],
  existingDataOpt?: Partial<AllSheetsIndexed>
): Promise<UpsertBatchResult> {
  const targetSheets = Array.from(new Set(batches.map((b) => b.sheetName)));
  const existingMap =
    existingDataOpt && targetSheets.every((s) => existingDataOpt[s] !== undefined)
      ? existingDataOpt
      : await batchReadSpecificSheets(accessToken, spreadsheetId, targetSheets);

  const nowIso = new Date().toISOString();
  const updateValueRanges: Array<{ range: string; majorDimension: string; values: string[][] }> = [];
  const appendBySheet = new Map<SheetName, string[][]>();
  const savedRecords = {} as Record<SheetName, Array<Record<string, string>>>;

  let updatedCount = 0;
  let insertedCount = 0;

  for (const batch of batches) {
    const headers = SHEET_HEADERS[batch.sheetName];
    const endColLetter = columnIndexToLetter(headers.length);
    const existingRows = existingMap[batch.sheetName] || [];

    const byId = new Map<string, SheetRowWithIndex<any>>();
    for (const row of existingRows) {
      if (row.record.id) byId.set(row.record.id, row);
    }

    if (!savedRecords[batch.sheetName]) {
      savedRecords[batch.sheetName] = [];
    }

    for (const inputRec of batch.records) {
      let matched: SheetRowWithIndex<any> | undefined;

      const inputId = String(inputRec.id || '').trim();
      if (inputId && byId.has(inputId)) {
        matched = byId.get(inputId);
      } else if (batch.matchByFields && batch.matchByFields.length > 0) {
        matched = existingRows.find((r) =>
          batch.matchByFields!.every(
            (field) => String(r.record[field] ?? '') === String(inputRec[field] ?? '')
          )
        );
      }

      if (matched) {
        const currentVer = Number(matched.record.version || '1') || 1;
        if (
          inputRec.version !== undefined &&
          String(inputRec.version).trim() !== '' &&
          Number(inputRec.version) < currentVer
        ) {
          throw new HttpError(
            409,
            `Konflik data pada ${batch.sheetName} (ID: ${matched.record.id}). Data di Google Spreadsheet lebih baru—silakan sinkronisasi terlebih dahulu.`,
            'VERSION_CONFLICT'
          );
        }

        const nextVer = String(currentVer + 1);
        const merged: Record<string, string> = {};
        for (const h of headers) {
          if (h === 'id') {
            merged[h] = matched.record.id;
          } else if (h === 'version') {
            merged[h] = nextVer;
          } else if (h === 'updated_at') {
            merged[h] = nowIso;
          } else if (inputRec[h] !== undefined) {
            merged[h] = String(inputRec[h] ?? '');
          } else {
            merged[h] = String(matched.record[h] ?? '');
          }
        }

        const rowValues = headers.map((h) => merged[h] ?? '');
        updateValueRanges.push({
          range: `'${batch.sheetName}'!A${matched.rowNumber}:${endColLetter}${matched.rowNumber}`,
          majorDimension: 'ROWS',
          values: [rowValues],
        });
        matched.record = merged as unknown as BaseRecord;
        savedRecords[batch.sheetName].push(merged);
        updatedCount++;
      } else {
        const newId =
          inputId || `${batch.sheetName.slice(0, 4)}_${crypto.randomUUID().slice(0, 8)}`;
        const created: Record<string, string> = {};
        for (const h of headers) {
          if (h === 'id') {
            created[h] = newId;
          } else if (h === 'version') {
            created[h] = '1';
          } else if (h === 'updated_at') {
            created[h] = nowIso;
          } else {
            created[h] = inputRec[h] !== undefined ? String(inputRec[h] ?? '') : '';
          }
        }

        const rowValues = headers.map((h) => created[h] ?? '');
        const list = appendBySheet.get(batch.sheetName) || [];
        list.push(rowValues);
        appendBySheet.set(batch.sheetName, list);
        savedRecords[batch.sheetName].push(created);
        insertedCount++;
      }
    }
  }

  // Execute targeted batchUpdate for all modified rows in ONE API call
  if (updateValueRanges.length > 0) {
    const updRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          valueInputOption: 'RAW',
          data: updateValueRanges,
        }),
      }
    );
    if (!updRes.ok) {
      await parseGoogleError(updRes, 'Gagal memperbarui baris data di Spreadsheet.');
    }
  }

  // Execute append for new rows per sheet
  for (const [sheetName, rows] of appendBySheet.entries()) {
    if (rows.length === 0) continue;
    const appendRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/'${encodeURIComponent(
        sheetName
      )}'!A1:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          majorDimension: 'ROWS',
          values: rows,
        }),
      }
    );
    if (!appendRes.ok) {
      await parseGoogleError(appendRes, `Gagal menambahkan data baru ke sheet ${sheetName}.`);
    }
  }

  return { updatedCount, insertedCount, savedRecords };
}

export async function deleteRowsByIds(
  accessToken: string,
  spreadsheetId: string,
  sheetName: SheetName,
  ids: string[]
): Promise<number> {
  if (ids.length === 0) return 0;
  const idSet = new Set(ids);

  const [meta, sheetData] = await Promise.all([
    getSpreadsheetMetadata(accessToken, spreadsheetId),
    batchReadSpecificSheets(accessToken, spreadsheetId, [sheetName]),
  ]);

  const targetMeta = meta.sheets.find((s) => s.title === sheetName);
  if (!targetMeta) {
    throw new HttpError(404, `Sheet ${sheetName} tidak ditemukan.`, 'SHEET_NOT_FOUND');
  }

  const rows = sheetData[sheetName] || [];
  const rowNumbersToDelete = rows
    .filter((r) => idSet.has(r.record.id))
    .map((r) => r.rowNumber)
    .sort((a, b) => b - a); // descending so row indices don't shift

  if (rowNumbersToDelete.length === 0) {
    return 0;
  }

  // If deleting every data row in the sheet, clear A2:Z instead of deleteDimension
  // because Google Sheets rejects deleting the last remaining non-frozen row when row 1 is frozen.
  if (rowNumbersToDelete.length === rows.length) {
    const clearRes = await fetchWithRetry(
      `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values/'${encodeURIComponent(
        sheetName
      )}'!A2:Z:clear`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }
    );
    if (!clearRes.ok) {
      await parseGoogleError(clearRes, `Gagal mengosongkan data pada sheet ${sheetName}.`);
    }
    return rowNumbersToDelete.length;
  }

  const requests = rowNumbersToDelete.map((rowNum) => ({
    deleteDimension: {
      range: {
        sheetId: targetMeta.sheetId,
        dimension: 'ROWS',
        startIndex: rowNum - 1,
        endIndex: rowNum,
      },
    },
  }));

  const res = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    }
  );

  if (!res.ok) {
    await parseGoogleError(res, `Gagal menghapus data pada sheet ${sheetName}.`);
  }

  return rowNumbersToDelete.length;
}

export async function restoreSpreadsheetBackup(
  accessToken: string,
  spreadsheetId: string,
  backupSheets: Partial<Record<SheetName, Array<Record<string, unknown>>>>
): Promise<{ restoredSheets: number; restoredRows: number }> {
  // Ensure all 19 sheets exist
  await inspectAndInitializeSpreadsheet(accessToken, spreadsheetId);

  const sheetNamesToRestore = ALL_SHEET_NAMES.filter(
    (name) => Array.isArray(backupSheets[name]) && name !== SHEET_NAMES.LOG_AKTIVITAS
  );

  if (sheetNamesToRestore.length === 0) {
    throw new HttpError(400, 'File backup tidak memiliki data sheet yang valid.', 'INVALID_BACKUP');
  }

  // Clear rows A2:Z for target sheets in one batchClear call
  const clearRanges = sheetNamesToRestore.map((s) => `'${s}'!A2:Z`);
  const clearRes = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ranges: clearRanges }),
    }
  );
  if (!clearRes.ok) {
    await parseGoogleError(clearRes, 'Gagal membersihkan data lama sebelum pemulihan.');
  }

  // Write headers + restored rows via batchUpdate
  const dataPayload: Array<{ range: string; majorDimension: string; values: string[][] }> = [];
  let restoredRows = 0;

  for (const sheetName of sheetNamesToRestore) {
    const headers = SHEET_HEADERS[sheetName];
    const items = backupSheets[sheetName] || [];
    const values: string[][] = [headers];
    for (const item of items) {
      values.push(headers.map((h) => String(item[h] ?? '')));
      restoredRows++;
    }
    dataPayload.push({
      range: `'${sheetName}'!A1`,
      majorDimension: 'ROWS',
      values,
    });
  }

  const writeRes = await fetchWithRetry(
    `${SHEETS_API_BASE}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: dataPayload,
      }),
    }
  );
  if (!writeRes.ok) {
    await parseGoogleError(writeRes, 'Gagal menulis data pemulihan ke Spreadsheet.');
  }

  return { restoredSheets: sheetNamesToRestore.length, restoredRows };
}
