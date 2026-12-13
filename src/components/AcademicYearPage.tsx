import React, { useState } from 'react';
import { Archive, Calendar, CheckCircle2, Plus } from 'lucide-react';
import { SHEET_NAMES, type WorkspaceSnapshot } from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface AcademicYearPageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_TAHUN_AJARAN | typeof SHEET_NAMES.DATA_SEMESTER,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const AcademicYearPage: React.FC<AcademicYearPageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [newTahun, setNewTahun] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddTahun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTahun.trim()) {
      onNotify('error', 'Validasi', 'Masukkan nama tahun ajaran, misalnya 2027/2028.');
      return;
    }
    setSaving(true);
    try {
      const taId = `TA_${newTahun.replace(/[^0-9]/g, '_') || Date.now()}`;
      await onSaveRecords(SHEET_NAMES.DATA_TAHUN_AJARAN, [
        {
          id: taId,
          tahun_ajaran: newTahun.trim(),
          tanggal_mulai: tanggalMulai,
          tanggal_selesai: tanggalSelesai,
          status_aktif: 'Tidak',
          diarsipkan: 'Tidak',
        },
      ]);
      await onSaveRecords(SHEET_NAMES.DATA_SEMESTER, [
        {
          id: `SEM_${taId}_1`,
          tahun_ajaran_id: taId,
          nama_semester: 'Ganjil',
          kode_semester: '1',
          status_aktif: 'Tidak',
        },
        {
          id: `SEM_${taId}_2`,
          tahun_ajaran_id: taId,
          nama_semester: 'Genap',
          kode_semester: '2',
          status_aktif: 'Tidak',
        },
      ]);
      setNewTahun('');
      setTanggalMulai('');
      setTanggalSelesai('');
    } finally {
      setSaving(false);
    }
  };

  const handleActivateTahun = (taId: string, label: string) => {
    onOpenConfirm({
      open: true,
      title: `Aktifkan Tahun Ajaran ${label}?`,
      description:
        'Tahun ajaran yang aktif akan menjadi periode bawaan pada Dashboard, Pengolahan Nilai, dan Cetak Rapor. Data tahun ajaran sebelumnya tetap tersimpan aman dan tidak dihapus.',
      confirmLabel: 'Aktifkan Tahun Ajaran',
      variant: 'primary',
      onConfirm: async () => {
        const updates = snapshot.data.DATA_TAHUN_AJARAN.map((t) => ({
          id: t.id,
          status_aktif: t.id === taId ? 'Ya' : 'Tidak',
          version: t.version,
        }));
        await onSaveRecords(SHEET_NAMES.DATA_TAHUN_AJARAN, updates);
        const firstSem = snapshot.data.DATA_SEMESTER.find((s) => s.tahun_ajaran_id === taId);
        if (firstSem) {
          const semUpdates = snapshot.data.DATA_SEMESTER.map((s) => ({
            id: s.id,
            status_aktif: s.id === firstSem.id ? 'Ya' : 'Tidak',
            version: s.version,
          }));
          await onSaveRecords(SHEET_NAMES.DATA_SEMESTER, semUpdates);
        }
      },
    });
  };

  const handleActivateSemester = async (semId: string) => {
    const semUpdates = snapshot.data.DATA_SEMESTER.map((s) => ({
      id: s.id,
      status_aktif: s.id === semId ? 'Ya' : 'Tidak',
      version: s.version,
    }));
    await onSaveRecords(SHEET_NAMES.DATA_SEMESTER, semUpdates);
  };

  const handleToggleArchive = (taId: string, currentArchived: string, label: string) => {
    const nextVal = currentArchived === 'Ya' ? 'Tidak' : 'Ya';
    onOpenConfirm({
      open: true,
      title: nextVal === 'Ya' ? `Arsipkan Tahun Ajaran ${label}?` : `Buka Arsip ${label}?`,
      description:
        nextVal === 'Ya'
          ? 'Data nilai, absensi, dan rapor pada tahun ajaran ini akan ditandai sebagai Arsip namun tetap dapat dibaca dan dicetak kapan saja.'
          : 'Tahun ajaran akan dikembalikan dari status arsip.',
      confirmLabel: nextVal === 'Ya' ? 'Arsipkan' : 'Buka Arsip',
      variant: 'primary',
      onConfirm: async () => {
        const target = snapshot.data.DATA_TAHUN_AJARAN.find((t) => t.id === taId);
        if (!target) return;
        await onSaveRecords(SHEET_NAMES.DATA_TAHUN_AJARAN, [
          {
            id: target.id,
            diarsipkan: nextVal,
            status_aktif: nextVal === 'Ya' ? 'Tidak' : target.status_aktif,
            version: target.version,
          },
        ]);
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tahun Ajaran, Semester &amp; Pengarsipan</h2>
            <p className="text-xs text-slate-600">
              Kelola tahun ajaran, semester Ganjil/Genap, dan pengarsipan data historis tanpa
              menghapus catatan lama.
            </p>
          </div>
        </div>
      </div>

      {canEdit && (
        <form
          onSubmit={handleAddTahun}
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 sm:items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700">Tahun Ajaran Baru *</label>
            <input
              type="text"
              required
              value={newTahun}
              onChange={(e) => setNewTahun(e.target.value)}
              placeholder="Contoh: 2027/2028"
              className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Tanggal Mulai</label>
            <input
              type="date"
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Tanggal Selesai</label>
            <input
              type="date"
              value={tanggalSelesai}
              onChange={(e) => setTanggalSelesai(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Tambah Tahun Ajaran'}
          </button>
        </form>
      )}

      <div className="space-y-4">
        {snapshot.data.DATA_TAHUN_AJARAN.map((ta) => {
          const isActiveTa = ta.status_aktif === 'Ya';
          const isArchived = ta.diarsipkan === 'Ya';
          const semesters = snapshot.data.DATA_SEMESTER.filter(
            (s) => s.tahun_ajaran_id === ta.id
          );

          return (
            <div
              key={ta.id}
              className={`rounded-xl border p-5 ${
                isActiveTa ? 'border-blue-300 bg-blue-50/30' : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      Tahun Ajaran {ta.tahun_ajaran}
                    </h3>
                    {isActiveTa && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aktif
                      </span>
                    )}
                    {isArchived && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                        <Archive className="h-3.5 w-3.5" />
                        Diarsipkan
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-slate-500">
                    {ta.tanggal_mulai || '-'} s.d. {ta.tanggal_selesai || '-'}
                  </p>
                </div>

                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    {!isActiveTa && !isArchived && (
                      <button
                        type="button"
                        onClick={() => handleActivateTahun(ta.id, ta.tahun_ajaran)}
                        className="rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        Jadikan Aktif
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(ta.id, ta.diarsipkan, ta.tahun_ajaran)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      {isArchived ? 'Buka Arsip' : 'Arsipkan'}
                    </button>
                  </div>
                )}
              </div>

              {/* Semesters */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {semesters.map((sem) => {
                  const isSemActive = sem.status_aktif === 'Ya';
                  return (
                    <div
                      key={sem.id}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                        isSemActive
                          ? 'border-blue-300 bg-white'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          Semester {sem.nama_semester}
                        </p>
                        <p className="text-xs text-slate-500">
                          {isSemActive ? 'Semester sedang berjalan' : 'Tidak aktif'}
                        </p>
                      </div>
                      {canEdit && !isSemActive && isActiveTa && (
                        <button
                          type="button"
                          onClick={() => handleActivateSemester(sem.id)}
                          className="rounded-lg border border-blue-600 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Aktifkan Semester
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
