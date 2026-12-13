import type {
  AbsensiRecord,
  CatatanWaliKelasRecord,
  GuruRecord,
  IdentitasSekolahRecord,
  KelasRecord,
  MapelRecord,
  NilaiRecord,
  PengaturanRecord,
  SemesterRecord,
  SiswaRecord,
  TahunAjaranRecord,
  WorkspaceSnapshot,
} from '../../shared/sheetsSchema';

export type PrintDocType =
  | 'sampul'
  | 'biodata'
  | 'rapor'
  | 'kokurikuler'
  | 'leger'
  | 'mutasi'
  | 'sertifikat'
  | 'buku-induk';

export interface PrintMenuMeta {
  id: PrintDocType;
  label: string;
  shortLabel: string;
  description: string;
  orientation: 'portrait' | 'landscape';
}

export const PRINT_DOC_OPTIONS: PrintMenuMeta[] = [
  {
    id: 'sampul',
    label: 'Cetak Sampul Rapor',
    shortLabel: 'Sampul Rapor',
    description: 'Sampul depan dokumen rapor peserta didik beserta identitas sekolah dan siswa.',
    orientation: 'portrait',
  },
  {
    id: 'biodata',
    label: 'Cetak Biodata Siswa',
    shortLabel: 'Biodata Siswa',
    description: 'Lembar keterangan identitas sekolah dan biodata lengkap peserta didik + pas foto.',
    orientation: 'portrait',
  },
  {
    id: 'rapor',
    label: 'Cetak Rapor PDF',
    shortLabel: 'Rapor PDF',
    description: 'Laporan hasil belajar peserta didik per semester lengkap dengan capaian kompetensi.',
    orientation: 'portrait',
  },
  {
    id: 'kokurikuler',
    label: 'Cetak Rapor Kokurikuler',
    shortLabel: 'Rapor Kokurikuler',
    description: 'Laporan capaian proyek kokurikuler (8 Dimensi Profil Lulusan) dan catatan proses siswa.',
    orientation: 'portrait',
  },
  {
    id: 'leger',
    label: 'Cetak Leger',
    shortLabel: 'Leger Nilai',
    description: 'Rekapitulasi nilai seluruh mata pelajaran, jumlah, rata-rata, peringkat, dan absensi kelas.',
    orientation: 'landscape',
  },
  {
    id: 'mutasi',
    label: 'Cetak Data Mutasi',
    shortLabel: 'Data Mutasi',
    description: 'Surat keterangan pindah sekolah (mutasi keluar/masuk) dan daftar rekapitulasi mutasi.',
    orientation: 'portrait',
  },
  {
    id: 'sertifikat',
    label: 'Cetak Sertifikat Prestasi',
    shortLabel: 'Sertifikat Prestasi',
    description: 'Piagam penghargaan dan sertifikat prestasi akademik maupun non-akademik siswa.',
    orientation: 'landscape',
  },
  {
    id: 'buku-induk',
    label: 'Cetak Buku Induk Siswa',
    shortLabel: 'Buku Induk Siswa',
    description: 'Lembar buku induk longitudinal siswa lintas semester serta daftar induk registrasi siswa.',
    orientation: 'portrait',
  },
];

export interface MutasiRecord {
  id: string;
  siswa_id: string;
  jenis_mutasi: 'Mutasi Keluar' | 'Mutasi Masuk';
  nomor_surat: string;
  tanggal_mutasi: string;
  sekolah_asal_tujuan: string;
  kelas_ditinggalkan_diterima: string;
  alasan_pindah: string;
  catatan: string;
  updated_at?: string;
}

export interface PrestasiRecord {
  id: string;
  siswa_id: string;
  nomor_sertifikat: string;
  judul_prestasi: string;
  peringkat: string;
  tingkat: 'Sekolah' | 'Kecamatan' | 'Kabupaten/Kota' | 'Provinsi' | 'Nasional' | 'Internasional';
  penyelenggara: string;
  tanggal_sertifikat: string;
  nama_pembina: string;
  keterangan: string;
  updated_at?: string;
}

export interface LegerRow {
  siswa: SiswaRecord;
  scoresByMapel: Record<string, string>;
  totalNilai: number;
  rataRata: number;
  peringkat: number;
  sakit: number;
  izin: number;
  tanpaKeterangan: number;
  keputusan: string;
}

export interface LegerBundle {
  sekolah?: IdentitasSekolahRecord;
  kelas?: KelasRecord;
  waliKelas?: GuruRecord;
  tahunAjaran?: TahunAjaranRecord;
  semester?: SemesterRecord;
  mapelList: MapelRecord[];
  rows: LegerRow[];
  mapelStats: Record<
    string,
    {
      sum: number;
      avg: number;
      max: number;
      min: number;
      count: number;
    }
  >;
}

export function parseMutasiRecords(pengaturan: PengaturanRecord[]): MutasiRecord[] {
  const list: MutasiRecord[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'MUTASI_SISWA') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<MutasiRecord>;
      list.push({
        id: row.id,
        siswa_id: parsed.siswa_id || row.kunci,
        jenis_mutasi: parsed.jenis_mutasi === 'Mutasi Masuk' ? 'Mutasi Masuk' : 'Mutasi Keluar',
        nomor_surat: parsed.nomor_surat || '',
        tanggal_mutasi: parsed.tanggal_mutasi || '',
        sekolah_asal_tujuan: parsed.sekolah_asal_tujuan || '',
        kelas_ditinggalkan_diterima: parsed.kelas_ditinggalkan_diterima || '',
        alasan_pindah: parsed.alasan_pindah || '',
        catatan: parsed.catatan || '',
        updated_at: row.updated_at,
      });
    } catch {
      // ignore invalid json row
    }
  }
  return list;
}

export function parsePrestasiRecords(pengaturan: PengaturanRecord[]): PrestasiRecord[] {
  const list: PrestasiRecord[] = [];
  for (const row of pengaturan) {
    if (row.kategori !== 'PRESTASI_SISWA') continue;
    try {
      const parsed = JSON.parse(row.nilai) as Partial<PrestasiRecord>;
      list.push({
        id: row.id,
        siswa_id: parsed.siswa_id || row.kunci,
        nomor_sertifikat: parsed.nomor_sertifikat || '',
        judul_prestasi: parsed.judul_prestasi || '',
        peringkat: parsed.peringkat || '',
        tingkat: (parsed.tingkat as PrestasiRecord['tingkat']) || 'Sekolah',
        penyelenggara: parsed.penyelenggara || '',
        tanggal_sertifikat: parsed.tanggal_sertifikat || '',
        nama_pembina: parsed.nama_pembina || '',
        keterangan: parsed.keterangan || '',
        updated_at: row.updated_at,
      });
    } catch {
      // ignore invalid json row
    }
  }
  return list;
}

export function buildLegerBundle(params: {
  snapshot: WorkspaceSnapshot;
  kelasId: string;
  tahunId: string;
  semesterId: string;
}): LegerBundle {
  const { snapshot, kelasId, tahunId, semesterId } = params;
  const sekolah = snapshot.data.IDENTITAS_SEKOLAH[0];
  const kelas = snapshot.data.DATA_KELAS.find((k) => k.id === kelasId);
  const waliKelas = snapshot.data.DATA_GURU.find((g) => g.id === kelas?.wali_kelas_id);
  const tahunAjaran = snapshot.data.DATA_TAHUN_AJARAN.find((t) => t.id === tahunId);
  const semester = snapshot.data.DATA_SEMESTER.find((s) => s.id === semesterId);
  const mapelList = snapshot.data.DATA_MAPEL.filter((m) => m.status !== 'Nonaktif');

  const students = snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === kelasId).sort((a, b) =>
    a.nama_lengkap.localeCompare(b.nama_lengkap, 'id')
  );

  const nilaiMap = new Map<string, NilaiRecord>();
  for (const n of snapshot.data.DATA_NILAI) {
    if (tahunId && n.tahun_ajaran_id !== tahunId) continue;
    if (semesterId && n.semester_id !== semesterId) continue;
    nilaiMap.set(`${n.siswa_id}|${n.mapel_id}`, n);
  }

  const absensiMap = new Map<string, AbsensiRecord>();
  for (const a of snapshot.data.DATA_ABSENSI) {
    if (tahunId && a.tahun_ajaran_id !== tahunId) continue;
    if (semesterId && a.semester_id !== semesterId) continue;
    absensiMap.set(a.siswa_id, a);
  }

  const catatanMap = new Map<string, CatatanWaliKelasRecord>();
  for (const c of snapshot.data.CATATAN_WALI_KELAS) {
    if (tahunId && c.tahun_ajaran_id !== tahunId) continue;
    if (semesterId && c.semester_id !== semesterId) continue;
    catatanMap.set(c.siswa_id, c);
  }

  const rawRows: LegerRow[] = students.map((siswa) => {
    const scoresByMapel: Record<string, string> = {};
    let total = 0;
    let count = 0;

    for (const m of mapelList) {
      const rec = nilaiMap.get(`${siswa.id}|${m.id}`);
      const valStr = rec?.nilai_akhir || '';
      scoresByMapel[m.id] = valStr;
      const num = Number(valStr);
      if (valStr !== '' && !Number.isNaN(num)) {
        total += num;
        count++;
      }
    }

    const avg = count > 0 ? Math.round((total / count) * 100) / 100 : 0;
    const abs = absensiMap.get(siswa.id);
    const cat = catatanMap.get(siswa.id);

    return {
      siswa,
      scoresByMapel,
      totalNilai: Math.round(total * 100) / 100,
      rataRata: avg,
      peringkat: 0,
      sakit: Number(abs?.sakit || 0),
      izin: Number(abs?.izin || 0),
      tanpaKeterangan: Number(abs?.tanpa_keterangan || 0),
      keputusan: cat?.keputusan_naik_kelas || '-',
    };
  });

  // Compute rank based on totalNilai descending (only for students with scores > 0)
  const sortedForRank = [...rawRows]
    .filter((r) => r.totalNilai > 0)
    .sort((a, b) => b.totalNilai - a.totalNilai || b.rataRata - a.rataRata);
  const rankMap = new Map<string, number>();
  sortedForRank.forEach((r, idx) => {
    rankMap.set(r.siswa.id, idx + 1);
  });

  for (const row of rawRows) {
    row.peringkat = rankMap.get(row.siswa.id) || 0;
  }

  const mapelStats: LegerBundle['mapelStats'] = {};
  for (const m of mapelList) {
    const nums = rawRows
      .map((r) => {
        const raw = r.scoresByMapel[m.id];
        return raw !== '' ? Number(raw) : NaN;
      })
      .filter((v) => !Number.isNaN(v));
    if (nums.length > 0) {
      const sum = Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100;
      mapelStats[m.id] = {
        sum,
        avg: Math.round((sum / nums.length) * 100) / 100,
        max: Math.max(...nums),
        min: Math.min(...nums),
        count: nums.length,
      };
    } else {
      mapelStats[m.id] = { sum: 0, avg: 0, max: 0, min: 0, count: 0 };
    }
  }

  return {
    sekolah,
    kelas,
    waliKelas,
    tahunAjaran,
    semester,
    mapelList,
    rows: rawRows,
    mapelStats,
  };
}
