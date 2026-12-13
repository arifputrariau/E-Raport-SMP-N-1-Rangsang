export const SHEET_NAMES = {
  PENGATURAN: 'PENGATURAN',
  IDENTITAS_SEKOLAH: 'IDENTITAS_SEKOLAH',
  DATA_GURU: 'DATA_GURU',
  DATA_SISWA: 'DATA_SISWA',
  DATA_KELAS: 'DATA_KELAS',
  DATA_MAPEL: 'DATA_MAPEL',
  DATA_TAHUN_AJARAN: 'DATA_TAHUN_AJARAN',
  DATA_SEMESTER: 'DATA_SEMESTER',
  DATA_WALI_KELAS: 'DATA_WALI_KELAS',
  DATA_NILAI: 'DATA_NILAI',
  NILAI_FORMATIF: 'NILAI_FORMATIF',
  NILAI_SUMATIF: 'NILAI_SUMATIF',
  NILAI_AKHIR: 'NILAI_AKHIR',
  DESKRIPSI_RAPOR: 'DESKRIPSI_RAPOR',
  DATA_ABSENSI: 'DATA_ABSENSI',
  DATA_EKSTRAKURIKULER: 'DATA_EKSTRAKURIKULER',
  CATATAN_WALI_KELAS: 'CATATAN_WALI_KELAS',
  DATA_RAPOR: 'DATA_RAPOR',
  LOG_AKTIVITAS: 'LOG_AKTIVITAS',
} as const;

export type SheetName = (typeof SHEET_NAMES)[keyof typeof SHEET_NAMES];

export const ALL_SHEET_NAMES: SheetName[] = Object.values(SHEET_NAMES);

export const SHEET_HEADERS: Record<SheetName, string[]> = {
  PENGATURAN: ['id', 'kunci', 'nilai', 'kategori', 'keterangan', 'version', 'updated_at'],
  IDENTITAS_SEKOLAH: [
    'id',
    'nama_sekolah',
    'npsn',
    'alamat',
    'desa_kelurahan',
    'kecamatan',
    'kabupaten_kota',
    'provinsi',
    'kode_pos',
    'telepon',
    'email_sekolah',
    'website',
    'nama_kepala_sekolah',
    'nip_kepala_sekolah',
    'tempat_terbit_rapor',
    'tanggal_terbit_rapor',
    'logo_url',
    'version',
    'updated_at',
  ],
  DATA_GURU: [
    'id',
    'nama_lengkap',
    'nip',
    'nuptk',
    'jenis_kelamin',
    'email',
    'no_telepon',
    'mapel_diampu',
    'status_guru',
    'version',
    'updated_at',
  ],
  DATA_SISWA: [
    'id',
    'nis',
    'nisn',
    'nama_lengkap',
    'jenis_kelamin',
    'tempat_lahir',
    'tanggal_lahir',
    'agama',
    'alamat',
    'nama_orang_tua',
    'no_telepon_orang_tua',
    'kelas_id',
    'tahun_masuk',
    'status_siswa',
    'version',
    'updated_at',
    'nama_ayah',
    'nama_ibu',
    'pekerjaan_ayah',
    'pekerjaan_ibu',
  ],
  DATA_KELAS: [
    'id',
    'nama_kelas',
    'tingkat',
    'jurusan',
    'tahun_ajaran_id',
    'wali_kelas_id',
    'kapasitas',
    'status',
    'version',
    'updated_at',
  ],
  DATA_MAPEL: [
    'id',
    'kode_mapel',
    'nama_mapel',
    'kelompok',
    'guru_id',
    'jam_pelajaran',
    'tingkat',
    'capaian_kompetensi',
    'status',
    'version',
    'updated_at',
  ],
  DATA_TAHUN_AJARAN: [
    'id',
    'tahun_ajaran',
    'tanggal_mulai',
    'tanggal_selesai',
    'status_aktif',
    'diarsipkan',
    'version',
    'updated_at',
  ],
  DATA_SEMESTER: [
    'id',
    'tahun_ajaran_id',
    'nama_semester',
    'kode_semester',
    'status_aktif',
    'version',
    'updated_at',
  ],
  DATA_WALI_KELAS: [
    'id',
    'guru_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'status',
    'version',
    'updated_at',
  ],
  DATA_NILAI: [
    'id',
    'siswa_id',
    'mapel_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'nilai_formatif',
    'nilai_sumatif',
    'nilai_akhir',
    'predikat',
    'status_simpan',
    'diinput_oleh',
    'version',
    'updated_at',
  ],
  NILAI_FORMATIF: [
    'id',
    'siswa_id',
    'mapel_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'tp1',
    'tp2',
    'tp3',
    'tp4',
    'rata_rata',
    'version',
    'updated_at',
    'n5',
    'n6',
    'uh',
  ],
  NILAI_SUMATIF: [
    'id',
    'siswa_id',
    'mapel_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'sumatif_lingkup',
    'sumatif_akhir_semester',
    'rata_rata',
    'version',
    'updated_at',
  ],
  NILAI_AKHIR: [
    'id',
    'siswa_id',
    'mapel_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'bobot_formatif',
    'bobot_sumatif',
    'nilai_akhir',
    'predikat',
    'tuntas',
    'version',
    'updated_at',
  ],
  DESKRIPSI_RAPOR: [
    'id',
    'siswa_id',
    'mapel_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'mode_deskripsi',
    'kompetensi_dikuasai',
    'kompetensi_perlu_ditingkatkan',
    'deskripsi_lengkap',
    'diedit_oleh',
    'version',
    'updated_at',
  ],
  DATA_ABSENSI: [
    'id',
    'siswa_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'sakit',
    'izin',
    'tanpa_keterangan',
    'total_tidak_hadir',
    'version',
    'updated_at',
  ],
  DATA_EKSTRAKURIKULER: [
    'id',
    'siswa_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'nama_kegiatan',
    'nama_pembina',
    'predikat',
    'deskripsi_kegiatan',
    'catatan_perkembangan',
    'version',
    'updated_at',
  ],
  CATATAN_WALI_KELAS: [
    'id',
    'siswa_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'catatan',
    'keputusan_naik_kelas',
    'wali_kelas_id',
    'version',
    'updated_at',
  ],
  DATA_RAPOR: [
    'id',
    'siswa_id',
    'kelas_id',
    'tahun_ajaran_id',
    'semester_id',
    'status_rapor',
    'jumlah_mapel_dinilai',
    'rata_rata_nilai',
    'tanggal_cetak',
    'dicetak_oleh',
    'version',
    'updated_at',
  ],
  LOG_AKTIVITAS: [
    'id',
    'waktu',
    'pengguna_email',
    'peran',
    'aksi',
    'entitas',
    'target_id',
    'ringkasan',
    'version',
    'updated_at',
  ],
};

export type UserRole =
  | 'Administrator'
  | 'Operator'
  | 'Guru'
  | 'Wali Kelas'
  | 'Kepala Sekolah';

export interface BaseRecord {
  id: string;
  version: string;
  updated_at: string;
}

export interface PengaturanRecord extends BaseRecord {
  kunci: string;
  nilai: string;
  kategori: string;
  keterangan: string;
}

export interface IdentitasSekolahRecord extends BaseRecord {
  nama_sekolah: string;
  npsn: string;
  alamat: string;
  desa_kelurahan: string;
  kecamatan: string;
  kabupaten_kota: string;
  provinsi: string;
  kode_pos: string;
  telepon: string;
  email_sekolah: string;
  website: string;
  nama_kepala_sekolah: string;
  nip_kepala_sekolah: string;
  tempat_terbit_rapor: string;
  tanggal_terbit_rapor: string;
  logo_url: string;
}

export interface GuruRecord extends BaseRecord {
  nama_lengkap: string;
  nip: string;
  nuptk: string;
  jenis_kelamin: string;
  email: string;
  no_telepon: string;
  mapel_diampu: string;
  status_guru: string;
}

export interface SiswaRecord extends BaseRecord {
  nis: string;
  nisn: string;
  nama_lengkap: string;
  jenis_kelamin: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  agama: string;
  alamat: string;
  nama_orang_tua: string;
  no_telepon_orang_tua: string;
  kelas_id: string;
  tahun_masuk: string;
  status_siswa: string;
  nama_ayah?: string;
  nama_ibu?: string;
  pekerjaan_ayah?: string;
  pekerjaan_ibu?: string;
}

export interface KelasRecord extends BaseRecord {
  nama_kelas: string;
  tingkat: string;
  jurusan: string;
  tahun_ajaran_id: string;
  wali_kelas_id: string;
  kapasitas: string;
  status: string;
}

export interface MapelRecord extends BaseRecord {
  kode_mapel: string;
  nama_mapel: string;
  kelompok: string;
  guru_id: string;
  jam_pelajaran: string;
  tingkat: string;
  capaian_kompetensi: string;
  status: string;
}

export interface TahunAjaranRecord extends BaseRecord {
  tahun_ajaran: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status_aktif: string;
  diarsipkan: string;
}

export interface SemesterRecord extends BaseRecord {
  tahun_ajaran_id: string;
  nama_semester: string;
  kode_semester: string;
  status_aktif: string;
}

export interface WaliKelasRecord extends BaseRecord {
  guru_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  status: string;
}

export interface NilaiRecord extends BaseRecord {
  siswa_id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  nilai_formatif: string;
  nilai_sumatif: string;
  nilai_akhir: string;
  predikat: string;
  status_simpan: string;
  diinput_oleh: string;
}

export interface NilaiFormatifRecord extends BaseRecord {
  siswa_id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  tp1: string;
  tp2: string;
  tp3: string;
  tp4: string;
  rata_rata: string;
  n5?: string;
  n6?: string;
  uh?: string;
}

export interface NilaiSumatifRecord extends BaseRecord {
  siswa_id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  sumatif_lingkup: string;
  sumatif_akhir_semester: string;
  rata_rata: string;
}

export interface NilaiAkhirRecord extends BaseRecord {
  siswa_id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  bobot_formatif: string;
  bobot_sumatif: string;
  nilai_akhir: string;
  predikat: string;
  tuntas: string;
}

export interface DeskripsiRaporRecord extends BaseRecord {
  siswa_id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  mode_deskripsi: string;
  kompetensi_dikuasai: string;
  kompetensi_perlu_ditingkatkan: string;
  deskripsi_lengkap: string;
  diedit_oleh: string;
}

export interface AbsensiRecord extends BaseRecord {
  siswa_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  sakit: string;
  izin: string;
  tanpa_keterangan: string;
  total_tidak_hadir: string;
}

export interface EkstrakurikulerRecord extends BaseRecord {
  siswa_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  nama_kegiatan: string;
  nama_pembina: string;
  predikat: string;
  deskripsi_kegiatan: string;
  catatan_perkembangan: string;
}

export interface CatatanWaliKelasRecord extends BaseRecord {
  siswa_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  catatan: string;
  keputusan_naik_kelas: string;
  wali_kelas_id: string;
}

export interface DataRaporRecord extends BaseRecord {
  siswa_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  status_rapor: string;
  jumlah_mapel_dinilai: string;
  rata_rata_nilai: string;
  tanggal_cetak: string;
  dicetak_oleh: string;
}

export interface LogAktivitasRecord extends BaseRecord {
  waktu: string;
  pengguna_email: string;
  peran: string;
  aksi: string;
  entitas: string;
  target_id: string;
  ringkasan: string;
}

export interface GradingConfig {
  bobot_formatif: number;
  bobot_sumatif: number;
  kkm: number;
  predikat_a_min: number;
  predikat_b_min: number;
  predikat_c_min: number;
  mode_deskripsi_default: 'otomatis' | 'manual';
}

export const DEFAULT_GRADING_CONFIG: GradingConfig = {
  bobot_formatif: 40,
  bobot_sumatif: 60,
  kkm: 75,
  predikat_a_min: 90,
  predikat_b_min: 80,
  predikat_c_min: 70,
  mode_deskripsi_default: 'otomatis',
};

export interface RbacUserEntry {
  id: string;
  email: string;
  nama: string;
  role: UserRole;
  guru_id: string;
  aktif: boolean;
}

export interface WorkspaceSnapshot {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  lastSyncedAt: string;
  currentUser: {
    email: string;
    name: string;
    role: UserRole;
    guru_id: string;
    assignedMapelIds: string[];
    assignedKelasIds: string[];
  };
  gradingConfig: GradingConfig;
  activeTahunAjaranId: string;
  activeSemesterId: string;
  sheetHealth: {
    totalRequired: number;
    existingCount: number;
    missingSheets: string[];
  };
  data: {
    PENGATURAN: PengaturanRecord[];
    IDENTITAS_SEKOLAH: IdentitasSekolahRecord[];
    DATA_GURU: GuruRecord[];
    DATA_SISWA: SiswaRecord[];
    DATA_KELAS: KelasRecord[];
    DATA_MAPEL: MapelRecord[];
    DATA_TAHUN_AJARAN: TahunAjaranRecord[];
    DATA_SEMESTER: SemesterRecord[];
    DATA_WALI_KELAS: WaliKelasRecord[];
    DATA_NILAI: NilaiRecord[];
    NILAI_FORMATIF: NilaiFormatifRecord[];
    NILAI_SUMATIF: NilaiSumatifRecord[];
    NILAI_AKHIR: NilaiAkhirRecord[];
    DESKRIPSI_RAPOR: DeskripsiRaporRecord[];
    DATA_ABSENSI: AbsensiRecord[];
    DATA_EKSTRAKURIKULER: EkstrakurikulerRecord[];
    CATATAN_WALI_KELAS: CatatanWaliKelasRecord[];
    DATA_RAPOR: DataRaporRecord[];
    LOG_AKTIVITAS: LogAktivitasRecord[];
  };
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return '';
}

export function calculatePredikat(score: number, cfg: GradingConfig): string {
  if (Number.isNaN(score)) return '-';
  if (score >= cfg.predikat_a_min) return 'A';
  if (score >= cfg.predikat_b_min) return 'B';
  if (score >= cfg.predikat_c_min) return 'C';
  return 'D';
}

export function calculateFinalScore(
  formatif: number,
  sumatif: number,
  cfg: GradingConfig
): number {
  const totalWeight = cfg.bobot_formatif + cfg.bobot_sumatif;
  if (totalWeight <= 0) return Math.round((formatif + sumatif) / 2);
  const raw =
    (formatif * cfg.bobot_formatif + sumatif * cfg.bobot_sumatif) / totalWeight;
  return Math.round(raw * 100) / 100;
}

export function generateIndonesianCompetenceDescription(params: {
  namaSiswa: string;
  namaMapel: string;
  nilaiAkhir: number;
  capaianKompetensi?: string;
  kkm?: number;
}): {
  dikuasai: string;
  perluDitingkatkan: string;
  lengkap: string;
} {
  const { namaSiswa, namaMapel, nilaiAkhir, capaianKompetensi, kkm = 75 } = params;
  const materiUtama =
    capaianKompetensi && capaianKompetensi.trim().length > 0
      ? capaianKompetensi.trim()
      : `konsep esensial dan penerapan materi pada mata pelajaran ${namaMapel}`;

  let dikuasai = '';
  let perluDitingkatkan = '';

  if (nilaiAkhir >= 90) {
    dikuasai = `Menunjukkan penguasaan yang sangat baik dalam memahami dan menerapkan ${materiUtama}.`;
    perluDitingkatkan = `Terus pertahankan konsistensi belajar serta kembangkan kemampuan analisis pada tingkat lanjutan.`;
  } else if (nilaiAkhir >= 80) {
    dikuasai = `Menunjukkan penguasaan yang baik dalam memahami ${materiUtama}.`;
    perluDitingkatkan = `Dapat lebih ditingkatkan ketelitian dalam menyelesaikan soal pemecahan masalah dan pendalaman materi.`;
  } else if (nilaiAkhir >= kkm) {
    dikuasai = `Menunjukkan penguasaan yang cukup baik terhadap dasar-dasar ${materiUtama}.`;
    perluDitingkatkan = `Perlu latihan terarah dan penguatan pemahaman agar capaian belajar semakin optimal.`;
  } else {
    dikuasai = `Mulai mengenal konsep dasar pada ${materiUtama}.`;
    perluDitingkatkan = `Memerlukan pendampingan belajar secara bertahap dan latihan tambahan pada kompetensi inti ${namaMapel}.`;
  }

  const lengkap = `${namaSiswa} ${dikuasai.charAt(0).toLowerCase()}${dikuasai.slice(1)} ${perluDitingkatkan}`;
  return { dikuasai, perluDitingkatkan, lengkap };
}

export interface CpMapelData {
  id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  cp1: string;
  cp2: string;
  cp3: string;
  cp4: string;
  cp5: string;
  cp6: string;
}

export function parseCpMapelList(pengaturan: PengaturanRecord[]): CpMapelData[] {
  const list: CpMapelData[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'CP_MAPEL') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<CpMapelData>;
      list.push({
        id: row.id,
        mapel_id: parsed.mapel_id || '',
        kelas_id: parsed.kelas_id || '',
        tahun_ajaran_id: parsed.tahun_ajaran_id || '',
        semester_id: parsed.semester_id || '',
        cp1: parsed.cp1 || '',
        cp2: parsed.cp2 || '',
        cp3: parsed.cp3 || '',
        cp4: parsed.cp4 || '',
        cp5: parsed.cp5 || '',
        cp6: parsed.cp6 || '',
      });
    } catch {
      // ignore invalid json
    }
  }
  return list;
}

export function findCpForContext(
  cpList: CpMapelData[],
  params: {
    mapelId: string;
    kelasId?: string;
    tahunId?: string;
    semesterId?: string;
  }
): CpMapelData | undefined {
  const { mapelId, kelasId = '', tahunId = '', semesterId = '' } = params;
  return (
    cpList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.kelas_id === kelasId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    ) ||
    cpList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    ) ||
    cpList.find((c) => c.mapel_id === mapelId)
  );
}

export function computeNilaiRataRata(
  values: Array<number | string | null | undefined>
): number | null {
  const nums = values
    .map((v) => {
      if (v === undefined || v === null) return null;
      const s = String(v).trim().replace(',', '.');
      if (s === '') return null;
      const n = Number(s);
      return Number.isNaN(n) ? null : n;
    })
    .filter((n): n is number => n !== null);
  if (nums.length === 0) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return Math.round((sum / nums.length) * 100) / 100;
}

function formatCpPhrase(raw: string): string {
  const cleaned = raw.trim().replace(/\.+$/, '');
  if (!cleaned) return '';
  if (/^bab\s+/i.test(cleaned)) {
    return 'Bab ' + cleaned.slice(4);
  }
  if (cleaned.length >= 2 && cleaned[1] === cleaned[1].toLowerCase() && /[a-z]/i.test(cleaned[0])) {
    return cleaned[0].toLowerCase() + cleaned.slice(1);
  }
  return cleaned;
}

function joinIndonesianPhrases(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} serta ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, serta ${items[items.length - 1]}`;
}

export interface LingkupMateriData {
  id: string;
  mapel_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  lm1: string;
  lm2: string;
  lm3: string;
  lm4: string;
  lm5: string;
  lm6: string;
}

export function parseLingkupMateriList(pengaturan: PengaturanRecord[]): LingkupMateriData[] {
  const list: LingkupMateriData[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'LINGKUP_MATERI') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<LingkupMateriData>;
      list.push({
        id: row.id,
        mapel_id: parsed.mapel_id || '',
        kelas_id: parsed.kelas_id || '',
        tahun_ajaran_id: parsed.tahun_ajaran_id || '',
        semester_id: parsed.semester_id || '',
        lm1: parsed.lm1 || '',
        lm2: parsed.lm2 || '',
        lm3: parsed.lm3 || '',
        lm4: parsed.lm4 || '',
        lm5: parsed.lm5 || '',
        lm6: parsed.lm6 || '',
      });
    } catch {
      // ignore invalid json
    }
  }
  return list;
}

export function findLingkupMateriForContext(
  lmList: LingkupMateriData[],
  params: {
    mapelId: string;
    kelasId?: string;
    tahunId?: string;
    semesterId?: string;
  }
): LingkupMateriData | undefined {
  const { mapelId, kelasId = '', tahunId = '', semesterId = '' } = params;
  return (
    lmList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.kelas_id === kelasId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    ) ||
    lmList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    ) ||
    lmList.find((c) => c.mapel_id === mapelId)
  );
}

function combineLmAndCpPhrase(lmText: string, cpText: string): string {
  if (lmText && cpText) {
    if (cpText.toLowerCase().includes(lmText.toLowerCase())) return cpText;
    if (lmText.toLowerCase().includes(cpText.toLowerCase())) return lmText;
    return `${lmText} (${cpText})`;
  }
  return lmText || cpText;
}

export function generateCpBasedDescription(params: {
  namaSiswa: string;
  namaMapel: string;
  nilaiAkhir: number;
  scores: {
    n1?: number | string | null;
    n2?: number | string | null;
    n3?: number | string | null;
    n4?: number | string | null;
    n5?: number | string | null;
    n6?: number | string | null;
  };
  cp?: Partial<CpMapelData>;
  lingkupMateri?: Partial<LingkupMateriData>;
  fallbackCapaian?: string;
  kkm?: number;
}): {
  dikuasai: string;
  perluDitingkatkan: string;
  lengkap: string;
} {
  const {
    namaSiswa,
    namaMapel,
    nilaiAkhir,
    scores,
    cp,
    lingkupMateri,
    fallbackCapaian,
    kkm = 75,
  } = params;

  const scoreArr = [scores.n1, scores.n2, scores.n3, scores.n4, scores.n5, scores.n6];
  const cpArr = [cp?.cp1, cp?.cp2, cp?.cp3, cp?.cp4, cp?.cp5, cp?.cp6];
  const lmArr = [
    lingkupMateri?.lm1,
    lingkupMateri?.lm2,
    lingkupMateri?.lm3,
    lingkupMateri?.lm4,
    lingkupMateri?.lm5,
    lingkupMateri?.lm6,
  ];

  const validPairs: Array<{ index: number; score: number; phrase: string }> = [];
  for (let i = 0; i < 6; i++) {
    const rawScore = scoreArr[i];
    const cpText = formatCpPhrase(cpArr[i] || '');
    const lmText = formatCpPhrase(lmArr[i] || '');
    const combinedPhrase = combineLmAndCpPhrase(lmText, cpText);
    if (rawScore === undefined || rawScore === null) continue;
    const str = String(rawScore).trim().replace(',', '.');
    if (str === '') continue;
    const num = Number(str);
    if (!Number.isNaN(num) && combinedPhrase) {
      validPairs.push({ index: i + 1, score: num, phrase: combinedPhrase });
    }
  }

  if (validPairs.length === 0) {
    return generateIndonesianCompetenceDescription({
      namaSiswa,
      namaMapel,
      nilaiAkhir,
      capaianKompetensi: fallbackCapaian,
      kkm,
    });
  }

  if (validPairs.length === 1) {
    const item = validPairs[0];
    if (item.score >= kkm) {
      const dikuasai = `Menunjukkan penguasaan yang ${item.score >= 90 ? 'sangat baik' : 'baik'} dalam ${item.phrase}.`;
      const perluDitingkatkan = `Terus pertahankan dan kembangkan pemahaman pada kompetensi lanjutan ${namaMapel}.`;
      const lengkap = `${namaSiswa} menunjukkan penguasaan yang ${item.score >= 90 ? 'sangat baik' : 'baik'} dalam ${item.phrase}. ${perluDitingkatkan}`;
      return { dikuasai, perluDitingkatkan, lengkap };
    }
    const dikuasai = `Mulai mengenal dasar materi ${namaMapel}.`;
    const perluDitingkatkan = `Memerlukan pendampingan dan latihan terarah dalam ${item.phrase}.`;
    const lengkap = `${namaSiswa} mulai mengenal dasar materi ${namaMapel}, serta memerlukan pendampingan dan latihan terarah dalam ${item.phrase}.`;
    return { dikuasai, perluDitingkatkan, lengkap };
  }

  // Sort highest to lowest; for N = 4 -> 2 highest and 2 lowest (disjoint)
  const sortedDesc = [...validPairs].sort((a, b) => b.score - a.score || a.index - b.index);
  const k = sortedDesc.length;
  const topCount = Math.ceil(k / 2);
  const bottomCount = Math.floor(k / 2);

  const topItems = sortedDesc.slice(0, topCount);
  const bottomItems = sortedDesc
    .slice(k - bottomCount)
    .sort((a, b) => a.score - b.score || a.index - b.index);

  const topAvg = topItems.reduce((acc, item) => acc + item.score, 0) / topItems.length;
  const qualifier = topAvg >= 90 ? 'sangat baik' : topAvg >= 80 ? 'baik' : 'cukup baik';

  const topText = joinIndonesianPhrases(topItems.map((i) => i.phrase));
  const bottomText = joinIndonesianPhrases(bottomItems.map((i) => i.phrase));

  const dikuasai = `Menunjukkan penguasaan yang ${qualifier} dalam ${topText}.`;
  const perluDitingkatkan = `Perlu bimbingan dan pendampingan lebih lanjut dalam ${bottomText}.`;
  const lengkap = `${namaSiswa} menunjukkan penguasaan yang ${qualifier} dalam ${topText}, serta perlu bimbingan dan pendampingan lebih lanjut dalam ${bottomText}.`;

  return { dikuasai, perluDitingkatkan, lengkap };
}

/* -------------------------------------------------------------------------- */
/* RAPOR PROYEK / KOKURIKULER (8 DIMENSI PROFIL LULUSAN)                      */
/* -------------------------------------------------------------------------- */
export const DIMENSI_PROFIL_LULUSAN = [
  {
    id: 'keimanan',
    nomor: 1,
    label: 'Keimanan dan Ketakwaan terhadap Tuhan Yang Maha Esa',
    shortLabel: 'Keimanan & Ketakwaan',
  },
  {
    id: 'kewargaan',
    nomor: 2,
    label: 'Kewargaan',
    shortLabel: 'Kewargaan',
  },
  {
    id: 'penalaran_kritis',
    nomor: 3,
    label: 'Penalaran Kritis',
    shortLabel: 'Penalaran Kritis',
  },
  {
    id: 'kreativitas',
    nomor: 4,
    label: 'Kreativitas',
    shortLabel: 'Kreativitas',
  },
  {
    id: 'kolaborasi',
    nomor: 5,
    label: 'Kolaborasi',
    shortLabel: 'Kolaborasi',
  },
  {
    id: 'kemandirian',
    nomor: 6,
    label: 'Kemandirian',
    shortLabel: 'Kemandirian',
  },
  {
    id: 'kesehatan',
    nomor: 7,
    label: 'Kesehatan',
    shortLabel: 'Kesehatan',
  },
  {
    id: 'komunikasi',
    nomor: 8,
    label: 'Komunikasi',
    shortLabel: 'Komunikasi',
  },
] as const;

export type ProyekRatingCode = 'BB' | 'MB' | 'BSH' | 'SB' | '';

export const PREDIKAT_PROYEK_OPTIONS: Array<{
  kode: Exclude<ProyekRatingCode, ''>;
  label: string;
}> = [
  { kode: 'BB', label: 'Butuh Bimbingan' },
  { kode: 'MB', label: 'Mulai Berkembang' },
  { kode: 'BSH', label: 'Berkembang Sesuai Harapan' },
  { kode: 'SB', label: 'Sangat Berkembang' },
];

export interface ProyekKokurikuler {
  id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  kelas_id: string;
  tema: string;
  judul_proyek: string;
  deskripsi_proyek: string;
  dimensi_ids: string[];
  dibuat_oleh?: string;
}

export interface NilaiProyekSiswa {
  id: string;
  proyek_id: string;
  siswa_id: string;
  kelas_id: string;
  tahun_ajaran_id: string;
  semester_id: string;
  nilai_dimensi: Record<string, ProyekRatingCode>;
  catatan_proses: string;
}

export function parseProyekList(pengaturan: PengaturanRecord[]): ProyekKokurikuler[] {
  const list: ProyekKokurikuler[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'PROYEK_KOKURIKULER') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<ProyekKokurikuler>;
      list.push({
        id: row.id,
        tahun_ajaran_id: parsed.tahun_ajaran_id || '',
        semester_id: parsed.semester_id || '',
        kelas_id: parsed.kelas_id || '',
        tema: parsed.tema || '',
        judul_proyek: parsed.judul_proyek || '',
        deskripsi_proyek: parsed.deskripsi_proyek || '',
        dimensi_ids: Array.isArray(parsed.dimensi_ids) ? parsed.dimensi_ids : [],
        dibuat_oleh: parsed.dibuat_oleh || '',
      });
    } catch {
      // ignore invalid json
    }
  }
  return list;
}

export function parseNilaiProyekList(pengaturan: PengaturanRecord[]): NilaiProyekSiswa[] {
  const list: NilaiProyekSiswa[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'NILAI_PROYEK') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<NilaiProyekSiswa>;
      list.push({
        id: row.id,
        proyek_id: parsed.proyek_id || '',
        siswa_id: parsed.siswa_id || '',
        kelas_id: parsed.kelas_id || '',
        tahun_ajaran_id: parsed.tahun_ajaran_id || '',
        semester_id: parsed.semester_id || '',
        nilai_dimensi:
          parsed.nilai_dimensi && typeof parsed.nilai_dimensi === 'object'
            ? (parsed.nilai_dimensi as Record<string, ProyekRatingCode>)
            : {},
        catatan_proses: parsed.catatan_proses || '',
      });
    } catch {
      // ignore invalid json
    }
  }
  return list;
}

export function generateCatatanProsesProyek(params: {
  namaSiswa: string;
  judulProyek: string;
  dimensiIds: string[];
  nilaiDimensi: Record<string, ProyekRatingCode>;
}): string {
  const { namaSiswa, judulProyek, dimensiIds, nilaiDimensi } = params;
  const dimMap = new Map<string, string>(
    DIMENSI_PROFIL_LULUSAN.map((d) => [d.id, d.label])
  );
  const strong: string[] = [];
  const growing: string[] = [];
  const needHelp: string[] = [];

  for (const id of dimensiIds) {
    const label = dimMap.get(id) || id;
    const score = nilaiDimensi[id];
    if (score === 'SB' || score === 'BSH') strong.push(label);
    else if (score === 'MB') growing.push(label);
    else if (score === 'BB') needHelp.push(label);
  }

  const parts: string[] = [];
  if (strong.length > 0) {
    parts.push(
      `Dalam mengerjakan proyek "${judulProyek}", ${namaSiswa} telah menunjukkan perkembangan yang baik pada dimensi ${joinIndonesianPhrases(strong)}.`
    );
  } else {
    parts.push(
      `Dalam mengerjakan proyek "${judulProyek}", ${namaSiswa} mengikuti rangkaian kegiatan proyek dengan aktif.`
    );
  }
  if (growing.length > 0) {
    parts.push(`Dimensi ${joinIndonesianPhrases(growing)} mulai berkembang secara konsisten.`);
  }
  if (needHelp.length > 0) {
    parts.push(
      `Pendampingan lanjutan diperlukan untuk menguatkan dimensi ${joinIndonesianPhrases(needHelp)}.`
    );
  }
  return parts.join(' ');
}

