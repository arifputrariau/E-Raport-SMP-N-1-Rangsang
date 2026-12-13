import React, { useMemo, useState } from 'react';
import { BookOpen, Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import {
  SHEET_NAMES,
  type MapelRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface SubjectsPageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_MAPEL,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.DATA_MAPEL,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const emptyMapel = (): Partial<MapelRecord> => ({
  kode_mapel: '',
  nama_mapel: '',
  kelompok: 'Mata Pelajaran Umum',
  guru_id: '',
  jam_pelajaran: '2',
  tingkat: 'Semua',
  capaian_kompetensi: '',
  status: 'Aktif',
});

export const SubjectsPage: React.FC<SubjectsPageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<MapelRecord>>(emptyMapel());
  const [saving, setSaving] = useState(false);

  const guruMap = useMemo(
    () => new Map(snapshot.data.DATA_GURU.map((g) => [g.id, g.nama_lengkap])),
    [snapshot.data.DATA_GURU]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.data.DATA_MAPEL.filter(
      (m) =>
        !q ||
        m.nama_mapel.toLowerCase().includes(q) ||
        m.kode_mapel.toLowerCase().includes(q) ||
        (guruMap.get(m.guru_id) || '').toLowerCase().includes(q)
    );
  }, [snapshot.data.DATA_MAPEL, guruMap, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.nama_mapel?.trim()) {
      onNotify('error', 'Validasi', 'Nama mata pelajaran wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.DATA_MAPEL, [editing]);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Mata Pelajaran &amp; Capaian Kompetensi</h2>
            <p className="text-xs text-slate-600">
              Atur kode mapel, kelompok, guru pengampu, alokasi jam pelajaran, dan materi capaian kompetensi.
            </p>
          </div>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing(emptyMapel());
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Mapel
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, nama mapel, atau guru pengampu..."
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Mata Pelajaran</th>
                <th className="px-4 py-3">Kelompok</th>
                <th className="px-4 py-3">Guru Pengampu</th>
                <th className="px-4 py-3 text-right">JP</th>
                <th className="px-4 py-3">Ringkasan Capaian Kompetensi</th>
                {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-xs font-semibold text-slate-700">
                    {m.kode_mapel || '-'}
                  </td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{m.nama_mapel}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{m.kelompok || '-'}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">
                    {guruMap.get(m.guru_id) || 'Belum ditentukan'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {m.jam_pelajaran || '-'}
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-xs text-slate-500">
                    {m.capaian_kompetensi || 'Menggunakan templat standar'}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ ...m });
                            setModalOpen(true);
                          }}
                          className="rounded p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenConfirm({
                              open: true,
                              title: 'Hapus Mata Pelajaran?',
                              description: `Mata pelajaran ${m.nama_mapel} akan dihapus dari sheet DATA_MAPEL.`,
                              confirmLabel: 'Hapus Mapel',
                              variant: 'danger',
                              onConfirm: async () => {
                                await onDeleteRecords(SHEET_NAMES.DATA_MAPEL, [m.id]);
                              },
                            })
                          }
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="px-4 py-10 text-center text-sm text-slate-500">
                    Belum ada data mata pelajaran.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing.id ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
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
                <label className="block text-xs font-semibold text-slate-700">Kode Mapel</label>
                <input
                  type="text"
                  value={editing.kode_mapel || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, kode_mapel: e.target.value }))}
                  placeholder="Contoh: MAT-10"
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Alokasi Jam (JP)</label>
                <input
                  type="number"
                  value={editing.jam_pelajaran || '2'}
                  onChange={(e) => setEditing((p) => ({ ...p, jam_pelajaran: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nama Mata Pelajaran *
                </label>
                <input
                  type="text"
                  required
                  value={editing.nama_mapel || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_mapel: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Kelompok Mapel</label>
                <select
                  value={editing.kelompok || 'Mata Pelajaran Umum'}
                  onChange={(e) => setEditing((p) => ({ ...p, kelompok: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Mata Pelajaran Umum">Mata Pelajaran Umum</option>
                  <option value="Mata Pelajaran Pilihan">Mata Pelajaran Pilihan</option>
                  <option value="Muatan Lokal">Muatan Lokal</option>
                  <option value="Kejuruan">Kejuruan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Guru Pengampu</label>
                <select
                  value={editing.guru_id || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, guru_id: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Guru --</option>
                  {snapshot.data.DATA_GURU.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama_lengkap}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Capaian Kompetensi Dasar (untuk generator deskripsi rapor)
                </label>
                <textarea
                  rows={3}
                  value={editing.capaian_kompetensi || ''}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, capaian_kompetensi: e.target.value }))
                  }
                  placeholder="Contoh: konsep aljabar linear, fungsi kuadrat, dan pemecahan masalah kontekstual"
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
                  {saving ? 'Menyimpan...' : 'Simpan Mata Pelajaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
