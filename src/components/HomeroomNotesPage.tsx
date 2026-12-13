import React, { useEffect, useMemo, useState } from 'react';
import { MessageSquare, Save } from 'lucide-react';
import { SHEET_NAMES, type WorkspaceSnapshot } from '../shared/sheetsSchema';

interface HomeroomNotesPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.CATATAN_WALI_KELAS,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
}

interface NoteDraft {
  id: string;
  siswa_id: string;
  nama_lengkap: string;
  catatan: string;
  keputusan_naik_kelas: string;
  dirty: boolean;
}

export const HomeroomNotesPage: React.FC<HomeroomNotesPageProps> = ({
  snapshot,
  onSaveRecords,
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
  const [rows, setRows] = useState<NoteDraft[]>([]);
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
    const noteMap = new Map(
      snapshot.data.CATATAN_WALI_KELAS.filter(
        (c) =>
          (!tahunId || c.tahun_ajaran_id === tahunId) &&
          (!semesterId || c.semester_id === semesterId)
      ).map((c) => [c.siswa_id, c])
    );

    setRows(
      students.map((s) => {
        const c = noteMap.get(s.id);
        return {
          id: c?.id || `CWK_${s.id}_${tahunId}_${semesterId}`,
          siswa_id: s.id,
          nama_lengkap: s.nama_lengkap,
          catatan: c?.catatan || '',
          keputusan_naik_kelas: c?.keputusan_naik_kelas || 'Lanjut Semester Berikutnya',
          dirty: false,
        };
      })
    );
  }, [snapshot.data, kelasId, tahunId, semesterId]);

  const handleSave = async () => {
    const records = rows
      .filter((r) => r.catatan.trim() !== '' || r.dirty)
      .map((r) => ({
        id: r.id,
        siswa_id: r.siswa_id,
        kelas_id: kelasId,
        tahun_ajaran_id: tahunId,
        semester_id: semesterId,
        catatan: r.catatan.trim(),
        keputusan_naik_kelas: r.keputusan_naik_kelas,
        wali_kelas_id: snapshot.currentUser.guru_id || '',
      }));
    if (records.length === 0) return;

    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.CATATAN_WALI_KELAS, records);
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
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Catatan Wali Kelas</h2>
            <p className="text-xs text-slate-600">
              Tuliskan catatan perkembangan motivasi, karakter, dan keputusan kenaikan kelas siswa.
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
            {saving ? 'Menyimpan...' : 'Simpan Semua Catatan'}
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

      <div className="space-y-3">
        {rows.map((r, idx) => (
          <div key={r.siswa_id} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-semibold text-slate-900">
                <span className="mr-2 font-mono text-xs text-slate-400">#{idx + 1}</span>
                {r.nama_lengkap}
              </div>
              <select
                disabled={!canEdit}
                value={r.keputusan_naik_kelas}
                onChange={(e) => {
                  const val = e.target.value;
                  setRows((prev) => {
                    const next = [...prev];
                    next[idx] = { ...next[idx], keputusan_naik_kelas: val, dirty: true };
                    return next;
                  });
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
              >
                <option value="Lanjut Semester Berikutnya">Lanjut Semester Berikutnya</option>
                <option value="Naik Kelas">Naik Kelas</option>
                <option value="Lulus">Lulus</option>
                <option value="Perlu Pendampingan Khusus">Perlu Pendampingan Khusus</option>
              </select>
            </div>
            <textarea
              rows={2}
              disabled={!canEdit}
              value={r.catatan}
              onChange={(e) => {
                const val = e.target.value;
                setRows((prev) => {
                  const next = [...prev];
                  next[idx] = { ...next[idx], catatan: val, dirty: true };
                  return next;
                });
              }}
              placeholder="Tuliskan catatan perkembangan siswa..."
              className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
            />
          </div>
        ))}
        {rows.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Belum ada siswa di kelas ini.
          </div>
        )}
      </div>
    </div>
  );
};
