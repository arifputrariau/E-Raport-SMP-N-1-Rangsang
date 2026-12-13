import React, { useMemo, useState } from 'react';
import { Award, Edit2, Plus, Trash2, X } from 'lucide-react';
import {
  SHEET_NAMES,
  type EkstrakurikulerRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface ExtracurricularPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_EKSTRAKURIKULER,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.DATA_EKSTRAKURIKULER,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const ExtracurricularPage: React.FC<ExtracurricularPageProps> = ({
  snapshot,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const canEdit =
    snapshot.currentUser.role === 'Administrator' ||
    snapshot.currentUser.role === 'Operator' ||
    snapshot.currentUser.role === 'Wali Kelas';

  const allowedClasses = useMemo(() => {
    if (
      snapshot.currentUser.role === 'Administrator' ||
      snapshot.currentUser.role === 'Operator' ||
      snapshot.currentUser.role === 'Kepala Sekolah'
    ) {
      return snapshot.data.DATA_KELAS;
    }
    return snapshot.data.DATA_KELAS.filter((k) =>
      snapshot.currentUser.assignedKelasIds.includes(k.id)
    );
  }, [snapshot.data.DATA_KELAS, snapshot.currentUser]);

  const [tahunId, setTahunId] = useState(
    snapshot.activeTahunAjaranId || snapshot.data.DATA_TAHUN_AJARAN[0]?.id || ''
  );
  const [semesterId, setSemesterId] = useState(
    snapshot.activeSemesterId || snapshot.data.DATA_SEMESTER[0]?.id || ''
  );
  const [kelasId, setKelasId] = useState(allowedClasses[0]?.id || '');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<EkstrakurikulerRecord>>({});
  const [saving, setSaving] = useState(false);

  const studentsInClass = useMemo(
    () => snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === kelasId),
    [snapshot.data.DATA_SISWA, kelasId]
  );

  const siswaMap = useMemo(
    () => new Map(snapshot.data.DATA_SISWA.map((s) => [s.id, s.nama_lengkap])),
    [snapshot.data.DATA_SISWA]
  );

  const records = useMemo(() => {
    return snapshot.data.DATA_EKSTRAKURIKULER.filter(
      (e) =>
        (!kelasId || e.kelas_id === kelasId) &&
        (!tahunId || e.tahun_ajaran_id === tahunId) &&
        (!semesterId || e.semester_id === semesterId)
    );
  }, [snapshot.data.DATA_EKSTRAKURIKULER, kelasId, tahunId, semesterId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.siswa_id || !editing.nama_kegiatan?.trim()) {
      onNotify('error', 'Validasi', 'Siswa dan nama kegiatan ekstrakurikuler wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.DATA_EKSTRAKURIKULER, [
        {
          ...editing,
          kelas_id: kelasId,
          tahun_ajaran_id: tahunId,
          semester_id: semesterId,
        },
      ]);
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
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Kegiatan Ekstrakurikuler</h2>
            <p className="text-xs text-slate-600">
              Catat keikutsertaan siswa, pembina, predikat, deskripsi kegiatan, dan perkembangan.
            </p>
          </div>
        </div>

        {canEdit && (
          <button
            type="button"
            disabled={!kelasId || studentsInClass.length === 0}
            onClick={() => {
              setEditing({
                siswa_id: studentsInClass[0]?.id || '',
                nama_kegiatan: '',
                nama_pembina: '',
                predikat: 'Sangat Baik',
                deskripsi_kegiatan: '',
                catatan_perkembangan: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Tambah Ekstrakurikuler
          </button>
        )}
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Tahun Ajaran</label>
          <select
            value={tahunId}
            onChange={(e) => setTahunId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {snapshot.data.DATA_TAHUN_AJARAN.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tahun_ajaran}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Semester</label>
          <select
            value={semesterId}
            onChange={(e) => setSemesterId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {snapshot.data.DATA_SEMESTER.filter((s) => !tahunId || s.tahun_ajaran_id === tahunId).map(
              (s) => (
                <option key={s.id} value={s.id}>
                  Semester {s.nama_semester}
                </option>
              )
            )}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Kelas</label>
          <select
            value={kelasId}
            onChange={(e) => setKelasId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {allowedClasses.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-4 py-3">Siswa</th>
              <th className="px-4 py-3">Nama Kegiatan</th>
              <th className="px-4 py-3">Pembina</th>
              <th className="px-4 py-3">Predikat</th>
              <th className="px-4 py-3">Deskripsi &amp; Perkembangan</th>
              {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.map((rec) => (
              <tr key={rec.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-medium text-slate-900">
                  {siswaMap.get(rec.siswa_id) || rec.siswa_id}
                </td>
                <td className="px-4 py-2.5 font-semibold text-blue-800">{rec.nama_kegiatan}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">{rec.nama_pembina || '-'}</td>
                <td className="px-4 py-2.5 text-xs font-semibold text-emerald-700">
                  {rec.predikat}
                </td>
                <td className="max-w-md px-4 py-2.5 text-xs text-slate-600">
                  <div>{rec.deskripsi_kegiatan}</div>
                  {rec.catatan_perkembangan && (
                    <div className="mt-0.5 text-slate-500">
                      Catatan: {rec.catatan_perkembangan}
                    </div>
                  )}
                </td>
                {canEdit && (
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...rec });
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
                            title: 'Hapus Catatan Ekstrakurikuler?',
                            description: `Kegiatan ${rec.nama_kegiatan} milik ${
                              siswaMap.get(rec.siswa_id) || 'siswa'
                            } akan dihapus.`,
                            confirmLabel: 'Hapus',
                            variant: 'danger',
                            onConfirm: async () => {
                              await onDeleteRecords(SHEET_NAMES.DATA_EKSTRAKURIKULER, [rec.id]);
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
            {records.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 6 : 5} className="px-4 py-10 text-center text-sm text-slate-500">
                  Belum ada data ekstrakurikuler untuk kelas dan semester ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing.id ? 'Edit Ekstrakurikuler' : 'Tambah Ekstrakurikuler'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Siswa *</label>
                <select
                  required
                  value={editing.siswa_id || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, siswa_id: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {studentsInClass.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_lengkap}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nama Kegiatan *
                  </label>
                  <input
                    type="text"
                    required
                    value={editing.nama_kegiatan || ''}
                    onChange={(e) => setEditing((p) => ({ ...p, nama_kegiatan: e.target.value }))}
                    placeholder="Pramuka / Futsal / PMR"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Pembina</label>
                  <input
                    type="text"
                    value={editing.nama_pembina || ''}
                    onChange={(e) => setEditing((p) => ({ ...p, nama_pembina: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Predikat</label>
                <select
                  value={editing.predikat || 'Sangat Baik'}
                  onChange={(e) => setEditing((p) => ({ ...p, predikat: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Sangat Baik">Sangat Baik</option>
                  <option value="Baik">Baik</option>
                  <option value="Cukup">Cukup</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Deskripsi Kegiatan
                </label>
                <textarea
                  rows={2}
                  value={editing.deskripsi_kegiatan || ''}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, deskripsi_kegiatan: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Catatan Perkembangan Siswa
                </label>
                <textarea
                  rows={2}
                  value={editing.catatan_perkembangan || ''}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, catatan_perkembangan: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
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
                  {saving ? 'Menyimpan...' : 'Simpan Ekstrakurikuler'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
