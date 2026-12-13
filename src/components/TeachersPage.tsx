import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  SHEET_NAMES,
  type GuruRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import {
  downloadExcelTemplate,
  exportRowsToExcel,
  parseExcelFile,
} from '../lib/excelUtils';
import type { ConfirmDialogState } from './ConfirmModal';

interface TeachersPageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_GURU,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.DATA_GURU,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const emptyGuru = (): Partial<GuruRecord> => ({
  nama_lengkap: '',
  nip: '',
  nuptk: '',
  jenis_kelamin: 'L',
  email: '',
  no_telepon: '',
  mapel_diampu: '',
  status_guru: 'Aktif',
});

export const TeachersPage: React.FC<TeachersPageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<GuruRecord>>(emptyGuru());
  const [saving, setSaving] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.data.DATA_GURU.filter((g) => {
      const matchSearch =
        !q ||
        g.nama_lengkap.toLowerCase().includes(q) ||
        g.nip.toLowerCase().includes(q) ||
        g.nuptk.toLowerCase().includes(q) ||
        g.email.toLowerCase().includes(q) ||
        g.mapel_diampu.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === 'Semua' || (g.status_guru || 'Aktif') === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [snapshot.data.DATA_GURU, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.nama_lengkap?.trim()) {
      onNotify('error', 'Validasi', 'Nama lengkap guru wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.DATA_GURU, [editing]);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map((g) => ({
        nama_lengkap: g.nama_lengkap,
        nip: g.nip,
        nuptk: g.nuptk,
        jenis_kelamin: g.jenis_kelamin,
        email: g.email,
        no_telepon: g.no_telepon,
        mapel_diampu: g.mapel_diampu,
        status_guru: g.status_guru,
      })),
      'DATA_GURU',
      'data-guru-erapor.xlsx'
    );
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const rows = await parseExcelFile(file);
      const valid = rows
        .filter((r) => r.nama_lengkap || r.nama)
        .map((r) => ({
          nama_lengkap: r.nama_lengkap || r.nama || '',
          nip: r.nip || '',
          nuptk: r.nuptk || '',
          jenis_kelamin: (r.jenis_kelamin || 'L').toUpperCase().startsWith('P') ? 'P' : 'L',
          email: r.email || '',
          no_telepon: r.no_telepon || r.telepon || '',
          mapel_diampu: r.mapel_diampu || r.mapel || '',
          status_guru: r.status_guru || 'Aktif',
        }));

      if (valid.length === 0) {
        onNotify('error', 'File Excel Kosong', 'Pastikan terdapat kolom nama_lengkap pada file Excel.');
        return;
      }

      onOpenConfirm({
        open: true,
        title: `Impor ${valid.length} Data Guru ke Google Spreadsheet?`,
        description: 'Data guru dari file Excel akan ditambahkan ke sheet DATA_GURU.',
        details: valid.slice(0, 4).map((v) => `${v.nama_lengkap} (${v.nip || 'Non-NIP'})`),
        confirmLabel: `Impor ${valid.length} Guru`,
        variant: 'primary',
        onConfirm: async () => {
          await onSaveRecords(SHEET_NAMES.DATA_GURU, valid);
        },
      });
    } catch {
      onNotify('error', 'Gagal Membaca Excel', 'Pastikan format file adalah .xlsx atau .xls.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Data Guru &amp; Pendidik</h2>
            <p className="text-xs text-slate-600">
              Total <span className="font-mono font-semibold tabular-nums">{snapshot.data.DATA_GURU.length}</span> guru tersimpan di sheet DATA_GURU.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadExcelTemplate(
                [
                  'nama_lengkap',
                  'nip',
                  'nuptk',
                  'jenis_kelamin',
                  'email',
                  'no_telepon',
                  'mapel_diampu',
                  'status_guru',
                ],
                {
                  nama_lengkap: 'Budi Santoso, S.Pd',
                  nip: '198501012010011001',
                  nuptk: '1234567890123456',
                  jenis_kelamin: 'L',
                  email: 'budi@sekolah.sch.id',
                  no_telepon: '081234567890',
                  mapel_diampu: 'Matematika',
                  status_guru: 'Aktif',
                },
                'template-impor-guru.xlsx'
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
                  setEditing(emptyGuru());
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-4 w-4" />
                Tambah Guru
              </button>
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
              placeholder="Cari nama, NIP, NUPTK, email, atau mapel..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          >
            <option value="Semua">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">No</th>
                <th className="px-4 py-3">Nama Lengkap</th>
                <th className="px-4 py-3">NIP / NUPTK</th>
                <th className="px-4 py-3">JK</th>
                <th className="px-4 py-3">Kontak</th>
                <th className="px-4 py-3">Mapel Diampu</th>
                <th className="px-4 py-3">Status</th>
                {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((g, idx) => (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                    {(page - 1) * pageSize + idx + 1}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{g.nama_lengkap}</td>
                  <td className="px-4 py-2.5 font-mono text-xs text-slate-600 tabular-nums">
                    <div>{g.nip || '-'}</div>
                    {g.nuptk && <div className="text-slate-400">NUPTK: {g.nuptk}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{g.jenis_kelamin || 'L'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    <div>{g.email || '-'}</div>
                    {g.no_telepon && <div className="font-mono text-slate-400">{g.no_telepon}</div>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{g.mapel_diampu || '-'}</td>
                  <td className="px-4 py-2.5 text-xs">
                    <span
                      className={`font-semibold ${
                        g.status_guru === 'Nonaktif' ? 'text-slate-400' : 'text-emerald-700'
                      }`}
                    >
                      {g.status_guru || 'Aktif'}
                    </span>
                  </td>
                  {canEdit && (
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ ...g });
                            setModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                          title="Edit Guru"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenConfirm({
                              open: true,
                              title: 'Hapus Data Guru?',
                              description: 'Baris data guru ini akan dihapus permanen dari sheet DATA_GURU.',
                              details: [`Nama: ${g.nama_lengkap}`, `NIP: ${g.nip || '-'}`],
                              confirmLabel: 'Hapus Guru',
                              variant: 'danger',
                              onConfirm: async () => {
                                await onDeleteRecords(SHEET_NAMES.DATA_GURU, [g.id]);
                              },
                            })
                          }
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          title="Hapus Guru"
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
                    Tidak ada data guru yang sesuai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Menampilkan {paginated.length} dari {filtered.length} guru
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
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing.id ? 'Edit Data Guru' : 'Tambah Data Guru Baru'}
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
                <label className="block text-xs font-semibold text-slate-700">NIP</label>
                <input
                  type="text"
                  value={editing.nip || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nip: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">NUPTK</label>
                <input
                  type="text"
                  value={editing.nuptk || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nuptk: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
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
                <label className="block text-xs font-semibold text-slate-700">Status Guru</label>
                <select
                  value={editing.status_guru || 'Aktif'}
                  onChange={(e) => setEditing((p) => ({ ...p, status_guru: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Google</label>
                <input
                  type="email"
                  value={editing.email || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, email: e.target.value }))}
                  placeholder="guru@sekolah.sch.id"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Nomor Telepon</label>
                <input
                  type="text"
                  value={editing.no_telepon || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, no_telepon: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Mata Pelajaran yang Diampu</label>
                <input
                  type="text"
                  value={editing.mapel_diampu || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, mapel_diampu: e.target.value }))}
                  placeholder="Contoh: Matematika, Informatika"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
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
                  {saving ? 'Menyimpan...' : 'Simpan Data Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
