import React, { useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Save } from 'lucide-react';
import { SHEET_NAMES, type WorkspaceSnapshot } from '../shared/sheetsSchema';

interface AttendancePageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_ABSENSI,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

interface AttendanceDraft {
  id: string;
  siswa_id: string;
  nisn: string;
  nama_lengkap: string;
  sakit: string;
  izin: string;
  tanpa_keterangan: string;
  dirty: boolean;
}

export const AttendancePage: React.FC<AttendancePageProps> = ({
  snapshot,
  onSaveRecords,
  onNotify,
}) => {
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

  const canEdit =
    snapshot.currentUser.role === 'Administrator' ||
    snapshot.currentUser.role === 'Operator' ||
    snapshot.currentUser.role === 'Wali Kelas';

  const [tahunId, setTahunId] = useState(
    snapshot.activeTahunAjaranId || snapshot.data.DATA_TAHUN_AJARAN[0]?.id || ''
  );
  const [semesterId, setSemesterId] = useState(
    snapshot.activeSemesterId || snapshot.data.DATA_SEMESTER[0]?.id || ''
  );
  const [kelasId, setKelasId] = useState(allowedClasses[0]?.id || '');
  const [rows, setRows] = useState<AttendanceDraft[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!kelasId && allowedClasses.length > 0) setKelasId(allowedClasses[0].id);
  }, [allowedClasses, kelasId]);

  useEffect(() => {
    if (!kelasId) {
      setRows([]);
      return;
    }
    const students = snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === kelasId);
    const absMap = new Map(
      snapshot.data.DATA_ABSENSI.filter(
        (a) =>
          (!tahunId || a.tahun_ajaran_id === tahunId) &&
          (!semesterId || a.semester_id === semesterId)
      ).map((a) => [a.siswa_id, a])
    );

    setRows(
      students.map((s) => {
        const a = absMap.get(s.id);
        return {
          id: a?.id || `ABS_${s.id}_${tahunId}_${semesterId}`,
          siswa_id: s.id,
          nisn: s.nisn || s.nis || '-',
          nama_lengkap: s.nama_lengkap,
          sakit: a?.sakit || '0',
          izin: a?.izin || '0',
          tanpa_keterangan: a?.tanpa_keterangan || '0',
          dirty: false,
        };
      })
    );
  }, [snapshot.data, kelasId, tahunId, semesterId]);

  const updateField = (idx: number, field: 'sakit' | 'izin' | 'tanpa_keterangan', val: string) => {
    if (!canEdit) return;
    setRows((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: val, dirty: true };
      return next;
    });
  };

  const handleSave = async () => {
    if (rows.length === 0) return;
    for (const r of rows) {
      for (const n of [Number(r.sakit), Number(r.izin), Number(r.tanpa_keterangan)]) {
        if (Number.isNaN(n) || n < 0) {
          onNotify('error', 'Validasi', `Jumlah hari absensi ${r.nama_lengkap} tidak valid.`);
          return;
        }
      }
    }
    setSaving(true);
    try {
      await onSaveRecords(
        SHEET_NAMES.DATA_ABSENSI,
        rows.map((r) => {
          const s = Number(r.sakit || 0);
          const i = Number(r.izin || 0);
          const a = Number(r.tanpa_keterangan || 0);
          return {
            id: r.id,
            siswa_id: r.siswa_id,
            kelas_id: kelasId,
            tahun_ajaran_id: tahunId,
            semester_id: semesterId,
            sakit: String(s),
            izin: String(i),
            tanpa_keterangan: String(a),
            total_tidak_hadir: String(s + i + a),
          };
        })
      );
      setRows((prev) => prev.map((r) => ({ ...r, dirty: false })));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Rekap Ketidakhadiran (Absensi)</h2>
            <p className="text-xs text-slate-600">
              Total hari tidak hadir dihitung otomatis dari Sakit, Izin, dan Tanpa Keterangan.
            </p>
          </div>
        </div>
        {canEdit && (
          <button
            type="button"
            disabled={saving || rows.length === 0}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan Absensi'}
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
              <th className="w-12 px-4 py-3 text-center">No</th>
              <th className="px-4 py-3">NISN</th>
              <th className="px-4 py-3">Nama Siswa</th>
              <th className="w-28 px-3 py-3 text-center">Sakit (hari)</th>
              <th className="w-28 px-3 py-3 text-center">Izin (hari)</th>
              <th className="w-36 px-3 py-3 text-center">Tanpa Ket. (hari)</th>
              <th className="w-28 px-4 py-3 text-center">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, idx) => {
              const total =
                Number(r.sakit || 0) + Number(r.izin || 0) + Number(r.tanpa_keterangan || 0);
              return (
                <tr key={r.siswa_id} className={r.dirty ? 'bg-amber-50/40' : 'hover:bg-slate-50'}>
                  <td className="px-4 py-2 text-center font-mono text-xs text-slate-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-slate-600 tabular-nums">
                    {r.nisn}
                  </td>
                  <td className="px-4 py-2 font-medium text-slate-900">{r.nama_lengkap}</td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={r.sakit}
                      onChange={(e) => updateField(idx, 'sakit', e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-center font-mono text-sm tabular-nums"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={r.izin}
                      onChange={(e) => updateField(idx, 'izin', e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-center font-mono text-sm tabular-nums"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <input
                      type="number"
                      min={0}
                      disabled={!canEdit}
                      value={r.tanpa_keterangan}
                      onChange={(e) => updateField(idx, 'tanpa_keterangan', e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-center font-mono text-sm tabular-nums"
                    />
                  </td>
                  <td className="px-4 py-2 text-center font-mono text-sm font-bold text-blue-700 tabular-nums">
                    {total} hari
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                  Belum ada data siswa pada kelas yang dipilih.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
