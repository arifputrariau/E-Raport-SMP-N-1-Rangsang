import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit2,
  GraduationCap,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  SHEET_NAMES,
  type SiswaRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import {
  downloadExcelTemplate,
  exportRowsToExcel,
  parseExcelFile,
} from '../lib/excelUtils';
import type { ConfirmDialogState } from './ConfirmModal';

interface StudentsPageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_SISWA,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.DATA_SISWA,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const STUDENT_EXCEL_TEMPLATE_HEADERS = [
  'NO',
  'NIS',
  'NISN',
  'NAMA_LENGKAP',
  'JK',
  'TEMPAT_LAHIR',
  'TANGGAL_LAHIR',
  'AGAMA',
  'ALAMAT_TINGGAL',
  'NAMA_AYAH',
  'NAMA_IBU',
  'PEKERJAAN_AYAH',
  'PEKERJAAN_IBU',
  'NO_HP_ORANGTUA',
  'ROMBEL',
  'STATUS',
];

const emptySiswa = (): Partial<SiswaRecord> => ({
  nis: '',
  nisn: '',
  nama_lengkap: '',
  jenis_kelamin: 'L',
  tempat_lahir: '',
  tanggal_lahir: '',
  agama: 'Islam',
  alamat: '',
  nama_orang_tua: '',
  nama_ayah: '',
  nama_ibu: '',
  pekerjaan_ayah: '',
  pekerjaan_ibu: '',
  no_telepon_orang_tua: '',
  kelas_id: '',
  tahun_masuk: String(new Date().getFullYear()),
  status_siswa: 'Aktif',
});

export const StudentsPage: React.FC<StudentsPageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<SiswaRecord>>(emptySiswa());
  const [saving, setSaving] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const kelasMap = useMemo(
    () => new Map(snapshot.data.DATA_KELAS.map((k) => [k.id, k.nama_kelas])),
    [snapshot.data.DATA_KELAS]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.data.DATA_SISWA.filter((s) => {
      const kelasName = (kelasMap.get(s.kelas_id) || '').toLowerCase();
      const matchSearch =
        !q ||
        s.nama_lengkap.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        kelasName.includes(q);
      const matchKelas = kelasFilter === 'Semua' || s.kelas_id === kelasFilter;
      return matchSearch && matchKelas;
    });
  }, [snapshot.data.DATA_SISWA, kelasMap, search, kelasFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.nama_lengkap?.trim() || (!editing.nis?.trim() && !editing.nisn?.trim())) {
      onNotify('error', 'Validasi', 'Nama lengkap dan minimal NIS atau NISN wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const combinedOrtu =
        editing.nama_orang_tua?.trim() ||
        [editing.nama_ayah?.trim(), editing.nama_ibu?.trim()].filter(Boolean).join(' / ');
      await onSaveRecords(SHEET_NAMES.DATA_SISWA, [
        {
          ...editing,
          nama_orang_tua: combinedOrtu,
        },
      ]);
      setModalOpen(false);
    } catch {
      // Error toast is handled by App.tsx
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map((s, idx) => ({
        NO: idx + 1,
        NIS: s.nis,
        NISN: s.nisn,
        NAMA_LENGKAP: s.nama_lengkap,
        JK: s.jenis_kelamin,
        TEMPAT_LAHIR: s.tempat_lahir,
        TANGGAL_LAHIR: s.tanggal_lahir,
        AGAMA: s.agama,
        ALAMAT_TINGGAL: s.alamat,
        NAMA_AYAH: s.nama_ayah || s.nama_orang_tua || '',
        NAMA_IBU: s.nama_ibu || '',
        PEKERJAAN_AYAH: s.pekerjaan_ayah || '',
        PEKERJAAN_IBU: s.pekerjaan_ibu || '',
        NO_HP_ORANGTUA: s.no_telepon_orang_tua,
        ROMBEL: kelasMap.get(s.kelas_id) || '',
        STATUS: s.status_siswa || 'Aktif',
      })),
      'DATA_SISWA',
      'data-peserta-didik-erapor.xlsx'
    );
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseExcelFile(file);
      const normClass = (v: string) => v.trim().toLowerCase().replace(/[\s-]+/g, '');
      const kelasByName = new Map<string, string>();
      for (const k of snapshot.data.DATA_KELAS) {
        kelasByName.set(k.nama_kelas.trim().toLowerCase(), k.id);
        kelasByName.set(normClass(k.nama_kelas), k.id);
      }

      const existingByNisn = new Map<string, SiswaRecord>();
      const existingByNis = new Map<string, SiswaRecord>();
      for (const s of snapshot.data.DATA_SISWA) {
        if (s.nisn?.trim()) existingByNisn.set(s.nisn.trim(), s);
        if (s.nis?.trim()) existingByNis.set(s.nis.trim(), s);
      }

      const valid = rows
        .filter(
          (r) =>
            (r.nama_lengkap || r.nama || r.nama_siswa || r.nama_peserta_didik) &&
            (r.nisn || r.nis)
        )
        .map((r) => {
          const namaLengkap =
            r.nama_lengkap || r.nama || r.nama_siswa || r.nama_peserta_didik || '';
          const nis = (r.nis || '').trim();
          const nisn = (r.nisn || '').trim();
          const rombelRaw = (r.rombel || r.kelas || r.nama_kelas || '').trim();
          const matchedKelasId =
            r.kelas_id ||
            kelasByName.get(rombelRaw.toLowerCase()) ||
            kelasByName.get(normClass(rombelRaw)) ||
            '';

          const namaAyah = (r.nama_ayah || '').trim();
          const namaIbu = (r.nama_ibu || '').trim();
          const combinedOrtu =
            (r.nama_orang_tua || r.orang_tua || '').trim() ||
            [namaAyah, namaIbu].filter(Boolean).join(' / ');

          const existing =
            (nisn ? existingByNisn.get(nisn) : undefined) ||
            (nis ? existingByNis.get(nis) : undefined);

          const jkRaw = (r.jk || r.jenis_kelamin || 'L').trim().toUpperCase();

          return {
            ...(existing ? { id: existing.id, version: existing.version } : {}),
            nis,
            nisn,
            nama_lengkap: namaLengkap,
            jenis_kelamin: jkRaw.startsWith('P') ? 'P' : 'L',
            tempat_lahir: r.tempat_lahir || '',
            tanggal_lahir: r.tanggal_lahir || '',
            agama: r.agama || 'Islam',
            alamat: r.alamat_tinggal || r.alamat || '',
            nama_orang_tua: combinedOrtu,
            nama_ayah: namaAyah,
            nama_ibu: namaIbu,
            pekerjaan_ayah: (r.pekerjaan_ayah || '').trim(),
            pekerjaan_ibu: (r.pekerjaan_ibu || '').trim(),
            no_telepon_orang_tua:
              r.no_hp_orangtua ||
              r.no_hp_orang_tua ||
              r.no_telepon_orang_tua ||
              r.telepon_orang_tua ||
              '',
            kelas_id: matchedKelasId || existing?.kelas_id || '',
            tahun_masuk:
              r.tahun_masuk || existing?.tahun_masuk || String(new Date().getFullYear()),
            status_siswa: r.status || r.status_siswa || 'Aktif',
          };
        });

      if (valid.length === 0) {
        onNotify(
          'error',
          'Data Excel Tidak Valid',
          'Pastikan kolom NAMA_LENGKAP dan NIS/NISN terisi sesuai template Excel.'
        );
        return;
      }

      onOpenConfirm({
        open: true,
        title: `Impor ${valid.length} Data Peserta Didik ke Google Spreadsheet?`,
        description:
          'Data baru akan ditambahkan dan siswa dengan NIS/NISN yang sudah ada akan diperbarui di sheet DATA_SISWA.',
        details: valid.slice(0, 4).map((s) => `${s.nama_lengkap} (NISN: ${s.nisn || '-'})`),
        confirmLabel: `Impor ${valid.length} Siswa`,
        variant: 'primary',
        onConfirm: async () => {
          try {
            await onSaveRecords(SHEET_NAMES.DATA_SISWA, valid);
          } catch {
            // handled by App.tsx
          }
        },
      });
    } catch {
      onNotify('error', 'Gagal Membaca Excel', 'Pastikan format file adalah .xlsx, .xls, atau .csv.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Data Peserta Didik (Siswa)</h2>
            <p className="text-xs text-slate-600">
              Total <span className="font-mono font-semibold tabular-nums">{snapshot.data.DATA_SISWA.length}</span> siswa tersimpan di sheet DATA_SISWA.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadExcelTemplate(
                STUDENT_EXCEL_TEMPLATE_HEADERS,
                {
                  NO: '1',
                  NIS: '2026001',
                  NISN: '0091234567',
                  NAMA_LENGKAP: 'Aisyah Putri Rahma',
                  JK: 'P',
                  TEMPAT_LAHIR: 'Bandung',
                  TANGGAL_LAHIR: '2010-05-14',
                  AGAMA: 'Islam',
                  ALAMAT_TINGGAL: 'Jl. Merdeka No. 12',
                  NAMA_AYAH: 'Ahmad Rahma',
                  NAMA_IBU: 'Siti Aminah',
                  PEKERJAAN_AYAH: 'Wiraswasta',
                  PEKERJAAN_IBU: 'Ibu Rumah Tangga',
                  NO_HP_ORANGTUA: '081298765432',
                  ROMBEL: snapshot.data.DATA_KELAS[0]?.nama_kelas || 'X-A',
                  STATUS: 'Aktif',
                },
                'template-data-peserta-didik.xlsx'
              )
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Template Excel
          </button>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor Excel
          </button>

          {canEdit && (
            <>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Impor Excel
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditing(emptySiswa());
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tambah Siswa
              </button>

              {snapshot.data.DATA_SISWA.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const total = snapshot.data.DATA_SISWA.length;
                    onOpenConfirm({
                      open: true,
                      title: `Hapus Seluruh ${total} Data Siswa?`,
                      description:
                        'Seluruh baris siswa pada sheet DATA_SISWA di Google Spreadsheet akan dihapus permanen.',
                      details: [
                        `Total baris siswa yang akan dihapus: ${total} siswa`,
                        'Tindakan ini tidak dapat dibatalkan setelah tersimpan.',
                      ],
                      confirmLabel: `Hapus Semua (${total} Siswa)`,
                      variant: 'danger',
                      onConfirm: async () => {
                        await onDeleteRecords(
                          SHEET_NAMES.DATA_SISWA,
                          snapshot.data.DATA_SISWA.map((s) => s.id)
                        );
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Semua Siswa
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filters + Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, NISN, NIS, atau nama kelas..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={kelasFilter}
            onChange={(e) => {
              setKelasFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          >
            <option value="Semua">Semua Kelas</option>
            <option value="">Belum Masuk Kelas</option>
            {snapshot.data.DATA_KELAS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">NIS / NISN</th>
                <th className="px-4 py-3">Nama Siswa</th>
                <th className="px-4 py-3">JK</th>
                <th className="px-4 py-3">Kelas</th>
                <th className="px-4 py-3">Orang Tua / Telp</th>
                <th className="px-4 py-3">Status</th>
                {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((s, idx) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                    <div>{s.nis || '-'}</div>
                    <div className="text-slate-400">{s.nisn || '-'}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-slate-900">{s.nama_lengkap}</div>
                    <div className="text-xs text-slate-500">
                      {s.tempat_lahir ? `${s.tempat_lahir}, ` : ''}
                      {s.tanggal_lahir || ''}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{s.jenis_kelamin || 'L'}</td>
                  <td className="px-4 py-2.5 text-xs font-semibold text-blue-700">
                    {kelasMap.get(s.kelas_id) || 'Belum diatur'}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    <div>{s.nama_orang_tua || '-'}</div>
                    {s.no_telepon_orang_tua && (
                      <div className="font-mono text-slate-400">{s.no_telepon_orang_tua}</div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    <span
                      className={`font-semibold ${
                        s.status_siswa === 'Aktif' || !s.status_siswa
                          ? 'text-emerald-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {s.status_siswa || 'Aktif'}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ ...s });
                            setModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                          title="Edit Siswa"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenConfirm({
                              open: true,
                              title: 'Hapus Data Siswa?',
                              description:
                                'Baris data siswa ini akan dihapus dari sheet DATA_SISWA di Google Spreadsheet.',
                              details: [`Nama: ${s.nama_lengkap}`, `NISN: ${s.nisn || '-'}`],
                              confirmLabel: 'Hapus Siswa',
                              variant: 'danger',
                              onConfirm: async () => {
                                await onDeleteRecords(SHEET_NAMES.DATA_SISWA, [s.id]);
                              },
                            })
                          }
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Hapus Siswa"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {paginated.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? 8 : 7} className="px-4 py-10 text-center text-sm text-slate-500">
                    Tidak ada data siswa yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Menampilkan {paginated.length} dari {filtered.length} siswa
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="font-mono tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing.id ? 'Edit Data Siswa' : 'Tambah Data Siswa Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">NIS</label>
                <input
                  type="text"
                  value={editing.nis || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nis: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">NISN *</label>
                <input
                  type="text"
                  value={editing.nisn || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nisn: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={editing.nama_lengkap || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_lengkap: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Jenis Kelamin</label>
                <select
                  value={editing.jenis_kelamin || 'L'}
                  onChange={(e) => setEditing((p) => ({ ...p, jenis_kelamin: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Agama</label>
                <select
                  value={editing.agama || 'Islam'}
                  onChange={(e) => setEditing((p) => ({ ...p, agama: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Islam">Islam</option>
                  <option value="Kristen">Kristen</option>
                  <option value="Katolik">Katolik</option>
                  <option value="Hindu">Hindu</option>
                  <option value="Buddha">Buddha</option>
                  <option value="Konghucu">Konghucu</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tempat Lahir</label>
                <input
                  type="text"
                  value={editing.tempat_lahir || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, tempat_lahir: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tanggal Lahir</label>
                <input
                  type="date"
                  value={editing.tanggal_lahir || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, tanggal_lahir: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Alamat Tinggal</label>
                <input
                  type="text"
                  value={editing.alamat || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, alamat: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Ayah</label>
                <input
                  type="text"
                  value={editing.nama_ayah || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_ayah: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Pekerjaan Ayah</label>
                <input
                  type="text"
                  value={editing.pekerjaan_ayah || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, pekerjaan_ayah: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Ibu</label>
                <input
                  type="text"
                  value={editing.nama_ibu || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_ibu: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Pekerjaan Ibu</label>
                <input
                  type="text"
                  value={editing.pekerjaan_ibu || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, pekerjaan_ibu: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Orang Tua / Wali (Tampilan Rapor)
                </label>
                <input
                  type="text"
                  placeholder="Otomatis dari Nama Ayah / Ibu jika dikosongkan"
                  value={editing.nama_orang_tua || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_orang_tua: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">No. HP Orang Tua</label>
                <input
                  type="text"
                  value={editing.no_telepon_orang_tua || ''}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, no_telepon_orang_tua: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Kelas</label>
                <select
                  value={editing.kelas_id || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, kelas_id: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Kelas --</option>
                  {snapshot.data.DATA_KELAS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tahun Masuk</label>
                <input
                  type="text"
                  value={editing.tahun_masuk || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, tahun_masuk: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Status Siswa</label>
                <select
                  value={editing.status_siswa || 'Aktif'}
                  onChange={(e) => setEditing((p) => ({ ...p, status_siswa: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Lulus">Lulus</option>
                  <option value="Pindah">Pindah</option>
                  <option value="Keluar">Keluar</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data Siswa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
