import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  ALL_SHEET_NAMES,
  DEFAULT_GRADING_CONFIG,
  SHEET_NAMES,
  calculateFinalScore,
  calculatePredikat,
  computeNilaiRataRata,
  extractSpreadsheetId,
  findCpForContext,
  findLingkupMateriForContext,
  generateCpBasedDescription,
  parseCpMapelList,
  parseLingkupMateriList,
  type SheetName,
  type WorkspaceSnapshot,
} from './src/shared/sheetsSchema.ts';
import {
  HttpError,
  batchReadAllSheets,
  batchUpsertSheets,
  createNewSpreadsheet,
  deleteRowsByIds,
  inspectAndInitializeSpreadsheet,
  restoreSpreadsheetBackup,
  verifyGoogleAccessToken,
  type AllSheetsIndexed,
  type UpsertBatchInput,
} from './server/googleSheetsService.ts';
import {
  assertRoleAllowed,
  parseGradingConfig,
  resolveUserContext,
  type ResolvedUserContext,
} from './server/rbac.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

interface AuthenticatedRequest extends Request {
  accessToken?: string;
  userEmail?: string;
}

const SESSION_COOKIE_NAME = 'erapor_sid';

interface ServerSessionEntry {
  accessToken: string;
  email: string;
  displayName: string;
  photoURL?: string;
  expiresAtMs: number;
}

const serverSessions = new Map<string, ServerSessionEntry>();

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [sid, entry] of serverSessions.entries()) {
    if (entry.expiresAtMs <= now) {
      serverSessions.delete(sid);
    }
  }
  if (serverSessions.size > 2000) {
    const excess = serverSessions.size - 2000;
    let i = 0;
    for (const sid of serverSessions.keys()) {
      serverSessions.delete(sid);
      if (++i >= excess) break;
    }
  }
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie || '';
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  return req.secure || proto === 'https';
}

function setSessionCookie(res: Response, req: Request, sid: string, maxAgeSec: number): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${Math.max(60, Math.floor(maxAgeSec))}`,
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response, req: Request): void {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function assertCookieMutationOrigin(req: Request): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return;

  if (req.headers['x-requested-with'] !== 'eRaporClient') {
    throw new HttpError(403, 'Permintaan ditolak: header keamanan sesi tidak valid.', 'CSRF_REJECTED');
  }

  const origin = req.headers.origin;
  if (origin) {
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    let originHost = '';
    try {
      originHost = new URL(origin).host.toLowerCase();
    } catch {
      originHost = '';
    }
    if (!expectedHost || originHost !== expectedHost) {
      throw new HttpError(403, 'Permintaan lintas origin tidak diizinkan.', 'ORIGIN_MISMATCH');
    }
  }
}

function getBearerToken(req: Request): string {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return '';
  }
  return authHeader.slice(7).trim();
}

function getSpreadsheetIdFromRequest(req: Request): string {
  const raw =
    (req.headers['x-spreadsheet-id'] as string | undefined) ||
    (req.query.spreadsheetId as string | undefined) ||
    (req.body?.spreadsheetId as string | undefined) ||
    '';
  const id = extractSpreadsheetId(raw);
  if (!id) {
    throw new HttpError(400, 'Spreadsheet ID atau URL Google Spreadsheet tidak valid.', 'INVALID_SPREADSHEET_ID');
  }
  return id;
}

async function requireGoogleAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const bearer = getBearerToken(req);
    if (bearer) {
      const info = await verifyGoogleAccessToken(bearer);
      req.accessToken = bearer;
      req.userEmail = info.email;
      next();
      return;
    }

    const cookies = parseCookies(req);
    const sid = cookies[SESSION_COOKIE_NAME];
    if (!sid) {
      throw new HttpError(401, 'Autentikasi Google diperlukan. Silakan masuk terlebih dahulu.', 'UNAUTHORIZED');
    }

    assertCookieMutationOrigin(req);

    const session = serverSessions.get(sid);
    if (!session || session.expiresAtMs <= Date.now()) {
      serverSessions.delete(sid);
      clearSessionCookie(res, req);
      throw new HttpError(401, 'Sesi masuk Anda telah berakhir. Silakan masuk kembali.', 'SESSION_EXPIRED');
    }

    try {
      const info = await verifyGoogleAccessToken(session.accessToken);
      req.accessToken = session.accessToken;
      req.userEmail = info.email;
      next();
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) {
        serverSessions.delete(sid);
        clearSessionCookie(res, req);
      }
      throw err;
    }
  } catch (err) {
    next(err);
  }
}

function buildSnapshot(
  spreadsheetId: string,
  title: string,
  spreadsheetUrl: string,
  sheets: AllSheetsIndexed,
  user: ResolvedUserContext,
  missingSheets: string[] = []
): WorkspaceSnapshot {
  const gradingConfig = parseGradingConfig(sheets);
  const tahunList = sheets.DATA_TAHUN_AJARAN.map((r) => r.record);
  const semesterList = sheets.DATA_SEMESTER.map((r) => r.record);
  const activeTahun =
    tahunList.find((t) => t.status_aktif === 'Ya' || t.status_aktif === 'true') || tahunList[0];
  const activeSemester =
    semesterList.find(
      (s) =>
        (s.status_aktif === 'Ya' || s.status_aktif === 'true') &&
        (!activeTahun || s.tahun_ajaran_id === activeTahun.id)
    ) || semesterList[0];

  const data = {} as WorkspaceSnapshot['data'];
  for (const name of ALL_SHEET_NAMES) {
    (data as any)[name] = (sheets[name] || []).map((r) => r.record);
  }

  return {
    spreadsheetId,
    spreadsheetTitle: title,
    spreadsheetUrl,
    lastSyncedAt: new Date().toISOString(),
    currentUser: {
      email: user.email,
      name: user.name,
      role: user.role,
      guru_id: user.guru_id,
      assignedMapelIds: user.assignedMapelIds,
      assignedKelasIds: user.assignedKelasIds,
    },
    gradingConfig,
    activeTahunAjaranId: activeTahun?.id || '',
    activeSemesterId: activeSemester?.id || '',
    sheetHealth: {
      totalRequired: ALL_SHEET_NAMES.length,
      existingCount: ALL_SHEET_NAMES.length - missingSheets.length,
      missingSheets,
    },
    data,
  };
}

async function ensureDefaultSpreadsheetConfig(
  accessToken: string,
  spreadsheetId: string,
  userEmail: string,
  sheets: AllSheetsIndexed
): Promise<AllSheetsIndexed> {
  const batches: UpsertBatchInput[] = [];
  const pengaturan = sheets.PENGATURAN.map((r) => r.record);
  const hasBobot = pengaturan.some((p) => p.kunci === 'BOBOT_NILAI');
  const hasRbac = pengaturan.some((p) => p.kategori === 'RBAC_USER');

  const pengaturanInserts: Array<Record<string, unknown>> = [];
  if (!hasBobot) {
    pengaturanInserts.push({
      id: 'CFG_BOBOT_NILAI',
      kunci: 'BOBOT_NILAI',
      nilai: JSON.stringify(DEFAULT_GRADING_CONFIG),
      kategori: 'SISTEM',
      keterangan: 'Rumus bobot nilai formatif, sumatif, KKM, dan predikat',
    });
  }
  if (!hasRbac) {
    pengaturanInserts.push({
      id: `USR_${crypto.randomUUID().slice(0, 8)}`,
      kunci: userEmail.toLowerCase(),
      nilai: JSON.stringify({
        email: userEmail.toLowerCase(),
        nama: userEmail.split('@')[0],
        role: 'Administrator',
        guru_id: '',
        aktif: true,
      }),
      kategori: 'RBAC_USER',
      keterangan: 'Administrator awal pengelola database e-RAPOR',
    });
  }
  if (pengaturanInserts.length > 0) {
    batches.push({ sheetName: SHEET_NAMES.PENGATURAN, records: pengaturanInserts });
  }

  // Ensure default academic year & semesters exist ONLY if completely empty
  if (sheets.DATA_TAHUN_AJARAN.length === 0) {
    const taId = 'TA_2026_2027';
    batches.push({
      sheetName: SHEET_NAMES.DATA_TAHUN_AJARAN,
      records: [
        {
          id: taId,
          tahun_ajaran: '2026/2027',
          tanggal_mulai: '2026-07-13',
          tanggal_selesai: '2027-06-25',
          status_aktif: 'Ya',
          diarsipkan: 'Tidak',
        },
      ],
    });
    if (sheets.DATA_SEMESTER.length === 0) {
      batches.push({
        sheetName: SHEET_NAMES.DATA_SEMESTER,
        records: [
          {
            id: 'SEM_2026_1',
            tahun_ajaran_id: taId,
            nama_semester: 'Ganjil',
            kode_semester: '1',
            status_aktif: 'Ya',
          },
          {
            id: 'SEM_2026_2',
            tahun_ajaran_id: taId,
            nama_semester: 'Genap',
            kode_semester: '2',
            status_aktif: 'Tidak',
          },
        ],
      });
    }
  }

  if (batches.length > 0) {
    await batchUpsertSheets(accessToken, spreadsheetId, batches, sheets);
    return batchReadAllSheets(accessToken, spreadsheetId);
  }
  return sheets;
}

function makeLogRecord(
  user: ResolvedUserContext,
  aksi: string,
  entitas: string,
  targetId: string,
  ringkasan: string
): Record<string, unknown> {
  return {
    id: `LOG_${crypto.randomUUID().slice(0, 8)}`,
    waktu: new Date().toISOString(),
    pengguna_email: user.email,
    peran: user.role,
    aksi,
    entitas,
    target_id: targetId,
    ringkasan,
  };
}

// --- API ROUTES ---

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'e-RAPOR DIGITAL', timestamp: new Date().toISOString() });
});

app.post(
  '/api/auth/session',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bearer = getBearerToken(req);
      if (!bearer) {
        throw new HttpError(401, 'Token akses Google diperlukan.', 'UNAUTHORIZED');
      }
      const info = await verifyGoogleAccessToken(bearer);
      pruneExpiredSessions();

      const now = Date.now();
      const tokenExpMs = info.exp ? info.exp * 1000 : now + 50 * 60 * 1000;
      const ttlMs = Math.max(60_000, Math.min(tokenExpMs - now, 55 * 60 * 1000));

      const cookies = parseCookies(req);
      const oldSid = cookies[SESSION_COOKIE_NAME];
      if (oldSid) serverSessions.delete(oldSid);

      const sid = crypto.randomBytes(32).toString('hex');
      const displayName =
        String(req.body?.displayName || '').trim() || info.email.split('@')[0] || 'Pengguna';
      const photoURL =
        typeof req.body?.photoURL === 'string' && req.body.photoURL.startsWith('https://')
          ? req.body.photoURL
          : undefined;

      serverSessions.set(sid, {
        accessToken: bearer,
        email: info.email,
        displayName,
        photoURL,
        expiresAtMs: now + ttlMs,
      });

      setSessionCookie(res, req, sid, Math.floor(ttlMs / 1000));
      res.json({
        authenticated: true,
        profile: {
          email: info.email,
          displayName,
          photoURL,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

app.get('/api/auth/session', async (req: Request, res: Response) => {
  try {
    const bearer = getBearerToken(req);
    if (bearer) {
      const info = await verifyGoogleAccessToken(bearer);
      res.json({
        authenticated: true,
        profile: {
          email: info.email,
          displayName: info.email.split('@')[0],
        },
      });
      return;
    }

    const cookies = parseCookies(req);
    const sid = cookies[SESSION_COOKIE_NAME];
    if (!sid) {
      res.json({ authenticated: false });
      return;
    }

    const session = serverSessions.get(sid);
    if (!session || session.expiresAtMs <= Date.now()) {
      serverSessions.delete(sid);
      clearSessionCookie(res, req);
      res.json({ authenticated: false });
      return;
    }

    await verifyGoogleAccessToken(session.accessToken);
    res.json({
      authenticated: true,
      profile: {
        email: session.email,
        displayName: session.displayName,
        photoURL: session.photoURL,
      },
    });
  } catch {
    const cookies = parseCookies(req);
    const sid = cookies[SESSION_COOKIE_NAME];
    if (sid) serverSessions.delete(sid);
    clearSessionCookie(res, req);
    res.json({ authenticated: false });
  }
});

app.post('/api/auth/logout', (req: Request, res: Response, next: NextFunction) => {
  try {
    assertCookieMutationOrigin(req);
    const cookies = parseCookies(req);
    const sid = cookies[SESSION_COOKIE_NAME];
    if (sid) {
      serverSessions.delete(sid);
    }
    clearSessionCookie(res, req);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

app.post(
  '/api/spreadsheet/create',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const title = String(req.body?.title || 'e-RAPOR DIGITAL — Database Terpusat').trim();
      const meta = await createNewSpreadsheet(req.accessToken!, title);
      let sheets = await batchReadAllSheets(req.accessToken!, meta.spreadsheetId);
      sheets = await ensureDefaultSpreadsheetConfig(
        req.accessToken!,
        meta.spreadsheetId,
        req.userEmail!,
        sheets
      );
      const user = resolveUserContext(req.userEmail!, sheets);
      await batchUpsertSheets(
        req.accessToken!,
        meta.spreadsheetId,
        [
          {
            sheetName: SHEET_NAMES.LOG_AKTIVITAS,
            records: [
              makeLogRecord(
                user,
                'CREATE_SPREADSHEET',
                'SISTEM',
                meta.spreadsheetId,
                `Membuat database Google Spreadsheet baru: ${meta.title}`
              ),
            ],
          },
        ],
        sheets
      );
      sheets = await batchReadAllSheets(req.accessToken!, meta.spreadsheetId);
      res.json(buildSnapshot(meta.spreadsheetId, meta.title, meta.spreadsheetUrl, sheets, user));
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  '/api/spreadsheet/connect',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const { metadata, createdSheets } = await inspectAndInitializeSpreadsheet(
        req.accessToken!,
        spreadsheetId
      );
      let sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      sheets = await ensureDefaultSpreadsheetConfig(
        req.accessToken!,
        spreadsheetId,
        req.userEmail!,
        sheets
      );
      const user = resolveUserContext(req.userEmail!, sheets);

      if (createdSheets.length > 0) {
        await batchUpsertSheets(
          req.accessToken!,
          spreadsheetId,
          [
            {
              sheetName: SHEET_NAMES.LOG_AKTIVITAS,
              records: [
                makeLogRecord(
                  user,
                  'INIT_SHEETS',
                  'SISTEM',
                  spreadsheetId,
                  `Inisialisasi ${createdSheets.length} sheet: ${createdSheets.join(', ')}`
                ),
              ],
            },
          ],
          sheets
        );
        sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      }

      res.json({
        ...buildSnapshot(
          metadata.spreadsheetId,
          metadata.title,
          metadata.spreadsheetUrl,
          sheets,
          user
        ),
        createdSheets,
      });
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  '/api/spreadsheet/test',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const started = Date.now();
      const { metadata, createdSheets } = await inspectAndInitializeSpreadsheet(
        req.accessToken!,
        spreadsheetId
      );
      const latencyMs = Date.now() - started;
      const existingTitles = new Set(metadata.sheets.map((s) => s.title));
      const missingSheets = ALL_SHEET_NAMES.filter((s) => !existingTitles.has(s));

      res.json({
        connected: true,
        spreadsheetId: metadata.spreadsheetId,
        spreadsheetUrl: metadata.spreadsheetUrl,
        title: metadata.title,
        latencyMs,
        totalRequiredSheets: ALL_SHEET_NAMES.length,
        existingSheetsCount: ALL_SHEET_NAMES.length - missingSheets.length,
        createdSheets,
        missingSheets,
        testedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

app.get(
  '/api/workspace/snapshot',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const { metadata } = await inspectAndInitializeSpreadsheet(req.accessToken!, spreadsheetId);
      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);
      res.json(
        buildSnapshot(metadata.spreadsheetId, metadata.title, metadata.spreadsheetUrl, sheets, user)
      );
    } catch (err) {
      next(err);
    }
  }
);

function validateRecordInputs(sheetName: SheetName, record: Record<string, unknown>): void {
  if (sheetName === SHEET_NAMES.IDENTITAS_SEKOLAH) {
    if (!String(record.nama_sekolah || '').trim()) {
      throw new HttpError(400, 'Nama sekolah wajib diisi.', 'VALIDATION_ERROR');
    }
    const logo = String(record.logo_url || '');
    if (logo.length > 45000) {
      throw new HttpError(
        400,
        'Ukuran logo terlalu besar untuk sel Google Spreadsheet. Gunakan gambar yang lebih kecil atau URL gambar.',
        'LOGO_TOO_LARGE'
      );
    }
  }
  if (sheetName === SHEET_NAMES.DATA_GURU && !String(record.nama_lengkap || '').trim()) {
    throw new HttpError(400, 'Nama lengkap guru wajib diisi.', 'VALIDATION_ERROR');
  }
  if (sheetName === SHEET_NAMES.DATA_SISWA) {
    if (!String(record.nama_lengkap || '').trim()) {
      throw new HttpError(400, 'Nama lengkap siswa wajib diisi.', 'VALIDATION_ERROR');
    }
    if (!String(record.nisn || '').trim() && !String(record.nis || '').trim()) {
      throw new HttpError(400, 'NIS atau NISN siswa wajib diisi.', 'VALIDATION_ERROR');
    }
  }
  if (sheetName === SHEET_NAMES.DATA_KELAS && !String(record.nama_kelas || '').trim()) {
    throw new HttpError(400, 'Nama kelas wajib diisi.', 'VALIDATION_ERROR');
  }
  if (sheetName === SHEET_NAMES.DATA_MAPEL && !String(record.nama_mapel || '').trim()) {
    throw new HttpError(400, 'Nama mata pelajaran wajib diisi.', 'VALIDATION_ERROR');
  }
  if (sheetName === SHEET_NAMES.DATA_ABSENSI) {
    for (const field of ['sakit', 'izin', 'tanpa_keterangan']) {
      const val = Number(record[field] ?? 0);
      if (Number.isNaN(val) || val < 0 || val > 366) {
        throw new HttpError(400, `Nilai absensi ${field} harus berupa angka 0–366.`, 'VALIDATION_ERROR');
      }
    }
  }
}

function authorizeSheetWrite(
  user: ResolvedUserContext,
  sheetName: SheetName,
  records: Array<Record<string, unknown>>
): void {
  switch (sheetName) {
    case SHEET_NAMES.PENGATURAN: {
      const isPrintArchiveOnly =
        records.length > 0 &&
        records.every(
          (r) => r.kategori === 'MUTASI_SISWA' || r.kategori === 'PRESTASI_SISWA'
        );
      const isCpOrLmOnly =
        records.length > 0 &&
        records.every(
          (r) => r.kategori === 'CP_MAPEL' || r.kategori === 'LINGKUP_MATERI'
        );
      const isProyekOnly =
        records.length > 0 &&
        records.every(
          (r) => r.kategori === 'PROYEK_KOKURIKULER' || r.kategori === 'NILAI_PROYEK'
        );

      if (isPrintArchiveOnly) {
        assertRoleAllowed(
          user,
          ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
          'mengelola data mutasi atau prestasi siswa untuk dokumen cetak'
        );
      } else if (isCpOrLmOnly) {
        assertRoleAllowed(
          user,
          ['Administrator', 'Operator', 'Guru', 'Wali Kelas'],
          'mengelola Capaian Pembelajaran (CP) dan Lingkup Materi'
        );
        if (user.role === 'Guru' || user.role === 'Wali Kelas') {
          for (const rec of records) {
            let mapelIdFromRec = String(rec.kunci || '').split('|')[0] || '';
            try {
              const parsed = JSON.parse(String(rec.nilai || '{}')) as { mapel_id?: string };
              if (parsed.mapel_id) mapelIdFromRec = parsed.mapel_id;
            } catch {
              // ignore
            }
            if (!mapelIdFromRec || !user.assignedMapelIds.includes(mapelIdFromRec)) {
              throw new HttpError(
                403,
                'Akses ditolak: Anda hanya dapat mengelola CP atau Lingkup Materi untuk mata pelajaran yang Anda ampu.',
                'MAPEL_FORBIDDEN'
              );
            }
          }
        }
      } else if (isProyekOnly) {
        assertRoleAllowed(
          user,
          ['Administrator', 'Operator', 'Wali Kelas'],
          'mengelola Proyek dan Penilaian Rapor Kokurikuler'
        );
        if (user.role === 'Wali Kelas') {
          for (const rec of records) {
            let kelasIdFromRec = '';
            try {
              const parsed = JSON.parse(String(rec.nilai || '{}')) as { kelas_id?: string };
              if (parsed.kelas_id) kelasIdFromRec = parsed.kelas_id;
            } catch {
              // ignore
            }
            if (!kelasIdFromRec || !user.assignedKelasIds.includes(kelasIdFromRec)) {
              throw new HttpError(
                403,
                'Akses ditolak: Wali kelas hanya dapat mengelola Rapor Proyek untuk kelas binaannya.',
                'KELAS_FORBIDDEN'
              );
            }
          }
        }
      } else {
        assertRoleAllowed(user, ['Administrator'], 'mengubah pengaturan sistem dan hak akses');
      }
      break;
    }
    case SHEET_NAMES.DATA_TAHUN_AJARAN:
    case SHEET_NAMES.DATA_SEMESTER:
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator'],
        'mengelola tahun ajaran dan semester'
      );
      break;
    case SHEET_NAMES.IDENTITAS_SEKOLAH:
    case SHEET_NAMES.DATA_GURU:
    case SHEET_NAMES.DATA_SISWA:
    case SHEET_NAMES.DATA_KELAS:
    case SHEET_NAMES.DATA_MAPEL:
    case SHEET_NAMES.DATA_WALI_KELAS:
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator'],
        `mengelola data master (${sheetName})`
      );
      break;
    case SHEET_NAMES.DATA_NILAI:
    case SHEET_NAMES.NILAI_FORMATIF:
    case SHEET_NAMES.NILAI_SUMATIF:
    case SHEET_NAMES.NILAI_AKHIR:
    case SHEET_NAMES.DESKRIPSI_RAPOR:
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator', 'Guru', 'Wali Kelas'],
        'mengelola nilai atau deskripsi capaian'
      );
      if (user.role === 'Guru' || user.role === 'Wali Kelas') {
        for (const rec of records) {
          const mapelId = String(rec.mapel_id || '');
          if (!mapelId || !user.assignedMapelIds.includes(mapelId)) {
            throw new HttpError(
              403,
              `Akses ditolak: Anda hanya dapat mengelola nilai atau deskripsi untuk mata pelajaran yang Anda ampu.`,
              'MAPEL_FORBIDDEN'
            );
          }
        }
      }
      break;
    case SHEET_NAMES.DATA_ABSENSI:
    case SHEET_NAMES.DATA_EKSTRAKURIKULER:
    case SHEET_NAMES.CATATAN_WALI_KELAS:
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator', 'Wali Kelas'],
        `mengelola ${sheetName}`
      );
      if (user.role === 'Wali Kelas') {
        for (const rec of records) {
          const kelasId = String(rec.kelas_id || '');
          if (!kelasId || !user.assignedKelasIds.includes(kelasId)) {
            throw new HttpError(
              403,
              `Akses ditolak: Anda hanya dapat mengelola data absensi, ekstrakurikuler, dan catatan untuk kelas binaan Anda.`,
              'KELAS_FORBIDDEN'
            );
          }
        }
      }
      break;
    case SHEET_NAMES.DATA_RAPOR:
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator', 'Wali Kelas', 'Kepala Sekolah'],
        'mengelola status rapor siswa'
      );
      if (user.role === 'Wali Kelas') {
        for (const rec of records) {
          const kelasId = String(rec.kelas_id || '');
          if (!kelasId || !user.assignedKelasIds.includes(kelasId)) {
            throw new HttpError(
              403,
              'Akses ditolak: Wali kelas hanya dapat mengelola rapor kelas binaannya.',
              'KELAS_FORBIDDEN'
            );
          }
        }
      }
      break;
    default:
      throw new HttpError(403, `Penulisan langsung ke ${sheetName} tidak diizinkan.`, 'FORBIDDEN');
  }
}

app.post(
  '/api/records/upsert',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const sheetName = req.body?.sheetName as SheetName;
      const records = req.body?.records as Array<Record<string, unknown>>;
      const matchByFields = req.body?.matchByFields as string[] | undefined;

      if (!ALL_SHEET_NAMES.includes(sheetName)) {
        throw new HttpError(400, 'Nama sheet target tidak valid.', 'INVALID_SHEET');
      }
      if (!Array.isArray(records) || records.length === 0) {
        throw new HttpError(400, 'Minimal satu data harus dikirim.', 'EMPTY_RECORDS');
      }

      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);

      const existingById = new Map(
        (sheets[sheetName] || []).map((row) => [row.record.id, row.record])
      );

      const mergedForValidation = records.map((rec) => {
        const recId = String(rec.id || '').trim();
        const existing = recId ? existingById.get(recId) : undefined;
        return existing ? { ...existing, ...rec } : rec;
      });

      authorizeSheetWrite(user, sheetName, mergedForValidation);

      for (let i = 0; i < records.length; i++) {
        validateRecordInputs(sheetName, mergedForValidation[i]);
        if (sheetName === SHEET_NAMES.DATA_ABSENSI) {
          const s = Number(mergedForValidation[i].sakit || 0);
          const iVal = Number(mergedForValidation[i].izin || 0);
          const a = Number(mergedForValidation[i].tanpa_keterangan || 0);
          records[i].total_tidak_hadir = String(s + iVal + a);
        }
      }

      const summaryId =
        records.length === 1
          ? String(records[0].id || records[0].nama_lengkap || records[0].nama_kelas || 'RECORD')
          : `${records.length} baris`;

      const result = await batchUpsertSheets(
        req.accessToken!,
        spreadsheetId,
        [
          { sheetName, records, matchByFields },
          {
            sheetName: SHEET_NAMES.LOG_AKTIVITAS,
            records: [
              makeLogRecord(
                user,
                'UPSERT',
                sheetName,
                summaryId,
                `Menyimpan ${records.length} record ke ${sheetName}`
              ),
            ],
          },
        ],
        sheets
      );

      res.json({
        success: true,
        ...result,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  '/api/records/delete',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const sheetName = req.body?.sheetName as SheetName;
      const ids = req.body?.ids as string[];

      if (!ALL_SHEET_NAMES.includes(sheetName)) {
        throw new HttpError(400, 'Nama sheet tidak valid.', 'INVALID_SHEET');
      }
      if (!Array.isArray(ids) || ids.length === 0) {
        throw new HttpError(400, 'Daftar ID yang akan dihapus kosong.', 'EMPTY_IDS');
      }

      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);

      const targetRecords = (sheets[sheetName] || [])
        .filter((r) => ids.includes(r.record.id))
        .map((r) => r.record);
      authorizeSheetWrite(user, sheetName, targetRecords);

      if (sheetName === SHEET_NAMES.PENGATURAN) {
        for (const rec of targetRecords) {
          if (rec.kunci === user.email && rec.kategori === 'RBAC_USER') {
            throw new HttpError(
              400,
              'Anda tidak dapat menghapus akses Administrator Anda sendiri.',
              'SELF_DELETE_BLOCKED'
            );
          }
        }
      }

      const deletedCount = await deleteRowsByIds(req.accessToken!, spreadsheetId, sheetName, ids);
      await batchUpsertSheets(
        req.accessToken!,
        spreadsheetId,
        [
          {
            sheetName: SHEET_NAMES.LOG_AKTIVITAS,
            records: [
              makeLogRecord(
                user,
                'DELETE',
                sheetName,
                ids.join(','),
                `Menghapus ${deletedCount} record dari ${sheetName}`
              ),
            ],
          },
        ],
        sheets
      );

      res.json({ success: true, deletedCount });
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  '/api/grades/batch-save',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const {
        kelas_id,
        mapel_id,
        tahun_ajaran_id,
        semester_id,
        entries,
        autoGenerateDeskripsi = true,
      } = req.body as {
        kelas_id: string;
        mapel_id: string;
        tahun_ajaran_id: string;
        semester_id: string;
        autoGenerateDeskripsi?: boolean;
        entries: Array<{
          siswa_id: string;
          n1?: number | string;
          n2?: number | string;
          n3?: number | string;
          n4?: number | string;
          n5?: number | string;
          n6?: number | string;
          uh?: number | string;
          mid?: number | string;
          sas?: number | string;
          tp1?: number | string;
          tp2?: number | string;
          tp3?: number | string;
          tp4?: number | string;
          nilai_formatif?: number | string;
          sumatif_lingkup?: number | string;
          sumatif_akhir_semester?: number | string;
          nilai_sumatif?: number | string;
          deskripsi_lengkap?: string;
          mode_deskripsi?: string;
        }>;
      };

      if (!kelas_id || !mapel_id || !tahun_ajaran_id || !semester_id) {
        throw new HttpError(
          400,
          'Kelas, mata pelajaran, tahun ajaran, dan semester wajib dipilih.',
          'VALIDATION_ERROR'
        );
      }
      if (!Array.isArray(entries) || entries.length === 0) {
        throw new HttpError(400, 'Tidak ada data nilai yang dikirim.', 'EMPTY_RECORDS');
      }

      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);

      assertRoleAllowed(
        user,
        ['Administrator', 'Operator', 'Guru', 'Wali Kelas'],
        'menyimpan nilai siswa'
      );
      if ((user.role === 'Guru' || user.role === 'Wali Kelas') && !user.assignedMapelIds.includes(mapel_id)) {
        throw new HttpError(
          403,
          'Akses ditolak: Anda hanya diperbolehkan mengolah nilai mata pelajaran yang Anda ampu.',
          'MAPEL_FORBIDDEN'
        );
      }

      const gradingConfig = parseGradingConfig(sheets);
      const siswaMap = new Map(sheets.DATA_SISWA.map((r) => [r.record.id, r.record]));
      const mapelObj = sheets.DATA_MAPEL.find((r) => r.record.id === mapel_id)?.record;
      const pengaturanRecords = sheets.PENGATURAN.map((r) => r.record);
      const cpList = parseCpMapelList(pengaturanRecords);
      const cpData = findCpForContext(cpList, {
        mapelId: mapel_id,
        kelasId: kelas_id,
        tahunId: tahun_ajaran_id,
        semesterId: semester_id,
      });
      const lmList = parseLingkupMateriList(pengaturanRecords);
      const lmData = findLingkupMateriForContext(lmList, {
        mapelId: mapel_id,
        kelasId: kelas_id,
        tahunId: tahun_ajaran_id,
        semesterId: semester_id,
      });

      const existingDescMap = new Map(
        sheets.DESKRIPSI_RAPOR.filter(
          (d) =>
            d.record.mapel_id === mapel_id &&
            d.record.tahun_ajaran_id === tahun_ajaran_id &&
            d.record.semester_id === semester_id
        ).map((d) => [d.record.siswa_id, d.record])
      );

      const nilaiRecords: Array<Record<string, unknown>> = [];
      const formatifRecords: Array<Record<string, unknown>> = [];
      const sumatifRecords: Array<Record<string, unknown>> = [];
      const akhirRecords: Array<Record<string, unknown>> = [];
      const deskripsiRecords: Array<Record<string, unknown>> = [];

      const parseScore = (val: unknown): number | null => {
        if (val === undefined || val === null) return null;
        const cleaned = String(val).trim().replace(',', '.');
        if (cleaned === '') return null;
        const n = Number(cleaned);
        if (Number.isNaN(n) || n < 0 || n > 100) {
          throw new HttpError(400, `Nilai harus berada pada rentang 0 sampai 100 (nilai: ${val}).`, 'INVALID_SCORE');
        }
        return Math.round(n * 100) / 100;
      };

      for (const entry of entries) {
        if (!entry.siswa_id) continue;
        const compositeId = `${entry.siswa_id}_${mapel_id}_${tahun_ajaran_id}_${semester_id}`;

        const n1 = parseScore(entry.n1 ?? entry.tp1);
        const n2 = parseScore(entry.n2 ?? entry.tp2);
        const n3 = parseScore(entry.n3 ?? entry.tp3);
        const n4 = parseScore(entry.n4 ?? entry.tp4);
        const n5 = parseScore(entry.n5);
        const n6 = parseScore(entry.n6);
        const uh = parseScore(entry.uh);
        const mid = parseScore(entry.mid ?? entry.sumatif_lingkup);
        const sas = parseScore(entry.sas ?? entry.sumatif_akhir_semester);

        const allNineScores = [n1, n2, n3, n4, n5, n6, uh, mid, sas].filter(
          (v): v is number => v !== null
        );
        const directFormatif = parseScore(entry.nilai_formatif);
        const directSumatif = parseScore(entry.nilai_sumatif);

        const hasAnyInput =
          allNineScores.length > 0 || directFormatif !== null || directSumatif !== null;

        if (!hasAnyInput) continue;

        const formatifParts = [n1, n2, n3, n4, n5, n6, uh].filter(
          (v): v is number => v !== null
        );
        const avgFormatif =
          formatifParts.length > 0
            ? Math.round((formatifParts.reduce((a, b) => a + b, 0) / formatifParts.length) * 100) / 100
            : directFormatif ?? 0;

        const sumatifParts = [mid, sas].filter((v): v is number => v !== null);
        const avgSumatif =
          sumatifParts.length > 0
            ? Math.round((sumatifParts.reduce((a, b) => a + b, 0) / sumatifParts.length) * 100) / 100
            : directSumatif ?? 0;

        const avgNine = computeNilaiRataRata(allNineScores);
        const finalScore =
          avgNine !== null
            ? avgNine
            : calculateFinalScore(avgFormatif, avgSumatif, gradingConfig);
        const predikat = calculatePredikat(finalScore, gradingConfig);
        const tuntas = finalScore >= gradingConfig.kkm ? 'Ya' : 'Tidak';

        nilaiRecords.push({
          id: `NL_${compositeId}`,
          siswa_id: entry.siswa_id,
          mapel_id,
          kelas_id,
          tahun_ajaran_id,
          semester_id,
          nilai_formatif: String(avgFormatif),
          nilai_sumatif: String(avgSumatif),
          nilai_akhir: String(finalScore),
          predikat,
          status_simpan: 'Tersimpan',
          diinput_oleh: user.email,
        });

        formatifRecords.push({
          id: `NF_${compositeId}`,
          siswa_id: entry.siswa_id,
          mapel_id,
          kelas_id,
          tahun_ajaran_id,
          semester_id,
          tp1: n1 !== null ? String(n1) : '',
          tp2: n2 !== null ? String(n2) : '',
          tp3: n3 !== null ? String(n3) : '',
          tp4: n4 !== null ? String(n4) : '',
          rata_rata: String(avgFormatif),
          n5: n5 !== null ? String(n5) : '',
          n6: n6 !== null ? String(n6) : '',
          uh: uh !== null ? String(uh) : '',
        });

        sumatifRecords.push({
          id: `NS_${compositeId}`,
          siswa_id: entry.siswa_id,
          mapel_id,
          kelas_id,
          tahun_ajaran_id,
          semester_id,
          sumatif_lingkup: mid !== null ? String(mid) : '',
          sumatif_akhir_semester: sas !== null ? String(sas) : '',
          rata_rata: String(avgSumatif),
        });

        akhirRecords.push({
          id: `NA_${compositeId}`,
          siswa_id: entry.siswa_id,
          mapel_id,
          kelas_id,
          tahun_ajaran_id,
          semester_id,
          bobot_formatif: String(gradingConfig.bobot_formatif),
          bobot_sumatif: String(gradingConfig.bobot_sumatif),
          nilai_akhir: String(finalScore),
          predikat,
          tuntas,
        });

        const existingDesc = existingDescMap.get(entry.siswa_id);
        const siswaName = siswaMap.get(entry.siswa_id)?.nama_lengkap || 'Siswa';
        const mapelName = mapelObj?.nama_mapel || 'Mata Pelajaran';

        if (entry.deskripsi_lengkap !== undefined && entry.deskripsi_lengkap.trim() !== '') {
          deskripsiRecords.push({
            id: `DSK_${compositeId}`,
            siswa_id: entry.siswa_id,
            mapel_id,
            kelas_id,
            tahun_ajaran_id,
            semester_id,
            mode_deskripsi: entry.mode_deskripsi || 'manual',
            kompetensi_dikuasai: existingDesc?.kompetensi_dikuasai || '',
            kompetensi_perlu_ditingkatkan: existingDesc?.kompetensi_perlu_ditingkatkan || '',
            deskripsi_lengkap: entry.deskripsi_lengkap.trim(),
            diedit_oleh: user.email,
          });
        } else if (autoGenerateDeskripsi) {
          const gen = generateCpBasedDescription({
            namaSiswa: siswaName,
            namaMapel: mapelName,
            nilaiAkhir: finalScore,
            scores: { n1, n2, n3, n4, n5, n6 },
            cp: cpData,
            lingkupMateri: lmData,
            fallbackCapaian: mapelObj?.capaian_kompetensi,
            kkm: gradingConfig.kkm,
          });
          deskripsiRecords.push({
            id: `DSK_${compositeId}`,
            siswa_id: entry.siswa_id,
            mapel_id,
            kelas_id,
            tahun_ajaran_id,
            semester_id,
            mode_deskripsi: 'otomatis',
            kompetensi_dikuasai: gen.dikuasai,
            kompetensi_perlu_ditingkatkan: gen.perluDitingkatkan,
            deskripsi_lengkap: gen.lengkap,
            diedit_oleh: user.email,
          });
        }
      }

      if (nilaiRecords.length === 0) {
        throw new HttpError(400, 'Tidak ada nilai valid yang dapat disimpan.', 'EMPTY_RECORDS');
      }

      const batches: UpsertBatchInput[] = [
        { sheetName: SHEET_NAMES.DATA_NILAI, records: nilaiRecords },
        { sheetName: SHEET_NAMES.NILAI_FORMATIF, records: formatifRecords },
        { sheetName: SHEET_NAMES.NILAI_SUMATIF, records: sumatifRecords },
        { sheetName: SHEET_NAMES.NILAI_AKHIR, records: akhirRecords },
      ];
      if (deskripsiRecords.length > 0) {
        batches.push({ sheetName: SHEET_NAMES.DESKRIPSI_RAPOR, records: deskripsiRecords });
      }
      batches.push({
        sheetName: SHEET_NAMES.LOG_AKTIVITAS,
        records: [
          makeLogRecord(
            user,
            'BATCH_SAVE_NILAI',
            'DATA_NILAI',
            `${kelas_id}_${mapel_id}`,
            `Menyimpan ${nilaiRecords.length} nilai mapel ${mapelObj?.nama_mapel || mapel_id}`
          ),
        ],
      });

      const result = await batchUpsertSheets(req.accessToken!, spreadsheetId, batches, sheets);

      res.json({
        success: true,
        processedCount: nilaiRecords.length,
        ...result,
        savedAt: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

app.get(
  '/api/backup/export',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);
      assertRoleAllowed(
        user,
        ['Administrator', 'Operator', 'Kepala Sekolah'],
        'mengunduh cadangan database'
      );

      const exportPayload: Record<string, unknown> = {
        exportedAt: new Date().toISOString(),
        exportedBy: user.email,
        spreadsheetId,
        version: '1.0',
        sheets: {} as Record<string, unknown[]>,
      };

      for (const name of ALL_SHEET_NAMES) {
        (exportPayload.sheets as Record<string, unknown[]>)[name] = sheets[name].map(
          (r) => r.record
        );
      }

      res.json(exportPayload);
    } catch (err) {
      next(err);
    }
  }
);

app.post(
  '/api/backup/restore',
  requireGoogleAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const spreadsheetId = getSpreadsheetIdFromRequest(req);
      const backupSheets = req.body?.sheets as Partial<
        Record<SheetName, Array<Record<string, unknown>>>
      >;
      if (!backupSheets || typeof backupSheets !== 'object') {
        throw new HttpError(400, 'Format file backup JSON tidak valid.', 'INVALID_BACKUP');
      }

      const sheets = await batchReadAllSheets(req.accessToken!, spreadsheetId);
      const user = resolveUserContext(req.userEmail!, sheets);
      assertRoleAllowed(user, ['Administrator'], 'memulihkan database dari backup');

      const restoreRes = await restoreSpreadsheetBackup(
        req.accessToken!,
        spreadsheetId,
        backupSheets
      );

      await batchUpsertSheets(req.accessToken!, spreadsheetId, [
        {
          sheetName: SHEET_NAMES.LOG_AKTIVITAS,
          records: [
            makeLogRecord(
              user,
              'RESTORE_BACKUP',
              'SISTEM',
              spreadsheetId,
              `Memulihkan ${restoreRes.restoredSheets} sheet (${restoreRes.restoredRows} baris) dari cadangan JSON`
            ),
          ],
        },
      ]);

      res.json({ success: true, ...restoreRes, restoredAt: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  }
);

// Error handler
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  console.error('Unhandled server error:', err);
  res.status(500).json({
    error: err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.',
    code: 'INTERNAL_SERVER_ERROR',
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`e-RAPOR DIGITAL server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
