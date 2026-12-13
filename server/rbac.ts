import {
  DEFAULT_GRADING_CONFIG,
  SHEET_NAMES,
  type GradingConfig,
  type RbacUserEntry,
  type UserRole,
} from '../src/shared/sheetsSchema.ts';
import {
  HttpError,
  type AllSheetsIndexed,
} from './googleSheetsService.ts';

export interface ResolvedUserContext {
  email: string;
  role: UserRole;
  name: string;
  guru_id: string;
  assignedMapelIds: string[];
  assignedKelasIds: string[];
}

export function parseRbacUsers(sheets: Partial<AllSheetsIndexed>): RbacUserEntry[] {
  const rows = sheets[SHEET_NAMES.PENGATURAN] || [];
  const rbacRows = rows.filter((r) => r.record.kategori === 'RBAC_USER');
  const users: RbacUserEntry[] = [];

  for (const row of rbacRows) {
    try {
      const parsed = JSON.parse(row.record.nilai) as Partial<RbacUserEntry>;
      users.push({
        id: row.record.id,
        email: (parsed.email || row.record.kunci || '').toLowerCase(),
        nama: parsed.nama || row.record.keterangan || '',
        role: (parsed.role as UserRole) || 'Guru',
        guru_id: parsed.guru_id || '',
        aktif: parsed.aktif !== false,
      });
    } catch {
      // Fallback if stored plain
      if (row.record.kunci) {
        users.push({
          id: row.record.id,
          email: row.record.kunci.toLowerCase(),
          nama: row.record.keterangan || row.record.kunci,
          role: 'Guru',
          guru_id: '',
          aktif: true,
        });
      }
    }
  }
  return users;
}

export function parseGradingConfig(sheets: Partial<AllSheetsIndexed>): GradingConfig {
  const rows = sheets[SHEET_NAMES.PENGATURAN] || [];
  const bobotRow = rows.find((r) => r.record.kunci === 'BOBOT_NILAI');
  if (!bobotRow) return { ...DEFAULT_GRADING_CONFIG };
  try {
    const parsed = JSON.parse(bobotRow.record.nilai) as Partial<GradingConfig>;
    return {
      bobot_formatif: Number(parsed.bobot_formatif ?? DEFAULT_GRADING_CONFIG.bobot_formatif),
      bobot_sumatif: Number(parsed.bobot_sumatif ?? DEFAULT_GRADING_CONFIG.bobot_sumatif),
      kkm: Number(parsed.kkm ?? DEFAULT_GRADING_CONFIG.kkm),
      predikat_a_min: Number(parsed.predikat_a_min ?? DEFAULT_GRADING_CONFIG.predikat_a_min),
      predikat_b_min: Number(parsed.predikat_b_min ?? DEFAULT_GRADING_CONFIG.predikat_b_min),
      predikat_c_min: Number(parsed.predikat_c_min ?? DEFAULT_GRADING_CONFIG.predikat_c_min),
      mode_deskripsi_default:
        parsed.mode_deskripsi_default === 'manual' ? 'manual' : 'otomatis',
    };
  } catch {
    return { ...DEFAULT_GRADING_CONFIG };
  }
}

export function resolveUserContext(
  email: string,
  sheets: Partial<AllSheetsIndexed>
): ResolvedUserContext {
  const normalizedEmail = email.toLowerCase();
  const rbacUsers = parseRbacUsers(sheets);
  const gurus = (sheets[SHEET_NAMES.DATA_GURU] || []).map((r) => r.record);
  const mapels = (sheets[SHEET_NAMES.DATA_MAPEL] || []).map((r) => r.record);
  const kelasList = (sheets[SHEET_NAMES.DATA_KELAS] || []).map((r) => r.record);
  const waliList = (sheets[SHEET_NAMES.DATA_WALI_KELAS] || []).map((r) => r.record);

  const matchedRbac = rbacUsers.find((u) => u.email === normalizedEmail);
  const matchedGuru = gurus.find(
    (g) => (g.email || '').toLowerCase() === normalizedEmail
  );

  // If no RBAC users exist at all in PENGATURAN yet, bootstrap first connected user as Administrator
  if (rbacUsers.length === 0) {
    return {
      email: normalizedEmail,
      role: 'Administrator',
      name: matchedGuru?.nama_lengkap || normalizedEmail.split('@')[0],
      guru_id: matchedGuru?.id || '',
      assignedMapelIds: mapels.map((m) => m.id),
      assignedKelasIds: kelasList.map((k) => k.id),
    };
  }

  let role: UserRole | null = null;
  let guruId = '';
  let name = normalizedEmail.split('@')[0];

  if (matchedRbac) {
    if (!matchedRbac.aktif) {
      throw new HttpError(
        403,
        'Akun Anda berstatus nonaktif pada sistem e-RAPOR. Hubungi Administrator sekolah.',
        'USER_INACTIVE'
      );
    }
    role = matchedRbac.role;
    guruId = matchedRbac.guru_id || matchedGuru?.id || '';
    name = matchedRbac.nama || matchedGuru?.nama_lengkap || name;
  } else if (matchedGuru) {
    guruId = matchedGuru.id;
    name = matchedGuru.nama_lengkap || name;
    const isWali =
      kelasList.some((k) => k.wali_kelas_id === guruId) ||
      waliList.some((w) => w.guru_id === guruId && w.status !== 'Nonaktif');
    role = isWali ? 'Wali Kelas' : 'Guru';
  }

  if (!role) {
    throw new HttpError(
      403,
      `Akun ${normalizedEmail} belum terdaftar pada daftar pengguna atau data guru di Spreadsheet ini. Minta Administrator menambahkan email Anda pada menu Pengguna & Hak Akses.`,
      'USER_NOT_AUTHORIZED'
    );
  }

  const assignedMapelIds =
    role === 'Administrator' || role === 'Operator' || role === 'Kepala Sekolah'
      ? mapels.map((m) => m.id)
      : mapels.filter((m) => guruId && m.guru_id === guruId).map((m) => m.id);

  const assignedKelasIds =
    role === 'Administrator' || role === 'Operator' || role === 'Kepala Sekolah'
      ? kelasList.map((k) => k.id)
      : Array.from(
          new Set([
            ...kelasList
              .filter((k) => guruId && k.wali_kelas_id === guruId)
              .map((k) => k.id),
            ...waliList
              .filter((w) => guruId && w.guru_id === guruId && w.status !== 'Nonaktif')
              .map((w) => w.kelas_id),
          ])
        );

  return {
    email: normalizedEmail,
    role,
    name,
    guru_id: guruId,
    assignedMapelIds,
    assignedKelasIds,
  };
}

export function assertRoleAllowed(
  user: ResolvedUserContext,
  allowedRoles: UserRole[],
  actionLabel: string
): void {
  if (!allowedRoles.includes(user.role)) {
    throw new HttpError(
      403,
      `Hak akses ditolak: peran "${user.role}" tidak diizinkan untuk ${actionLabel}.`,
      'ROLE_FORBIDDEN'
    );
  }
}
