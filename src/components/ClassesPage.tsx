import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  Download,
  Edit2,
  FileSpreadsheet,
  Layers,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  SHEET_NAMES,
  type KelasRecord,
  type SiswaRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import { downloadExcelTemplate, parseExcelFile } from '../lib/excelUtils';
import type { ConfirmDialogState } from './ConfirmModal';

interface ClassesPageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.DATA_KELAS | typeof SHEET_NAMES.DATA_SISWA | typeof SHEET_NAMES.DATA_WALI_KELAS,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.DATA_KELAS,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const emptyKelas = (tahunId: string): Partial<KelasRecord> => ({
  nama_kelas: '',
  tingkat: 'X',
  jurusan: 'Umum',
  tahun_ajaran_id: tahunId,
  wali_kelas_id: '',
  kapasitas: '36',
  status: 'Aktif',
});

export const ClassesPage: React.FC<ClassesPageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [selectedKelasId, setSelectedKelasId] = useState<string>(
    snapshot.data.DATA_KELAS[0]?.id || ''
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<KelasRecord>>(
    emptyKelas(snapshot.activeTahunAjaranId)
  );
  const [saving, setSaving] = useState(false);
  const [addStudentId, setAddStudentId] = useState('');
  const [moveTargetMap, setMoveTargetMap] = useState<Record<string, string>>({});

  // Excel import preview state
  const importClassInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreviewOpen, setImportPreviewOpen] = useState(false);
  const [createMissingStudents, setCreateMissingStudents] = useState(true);
  const [importingStudents, setImportingStudents] = useState(false);
  const [importMatches, setImportMatches] = useState<
    Array<{
      nisn: string;
      nis: string;
      nama_lengkap: string;
      jenis_kelamin: string;
      matchedStudent?: SiswaRecord;
      matchType: 'nisn' | 'nama' | 'new';
      alreadyInClass: boolean;
    }>
  >([]);

  const guruMap = useMemo(
    () => new Map(snapshot.data.DATA_GURU.map((g) => [g.id, g.nama_lengkap])),
    [snapshot.data.DATA_GURU]
  );

  const selectedKelas = useMemo(
    () =>
      snapshot.data.DATA_KELAS.find((k) => k.id === selectedKelasId) ||
      snapshot.data.DATA_KELAS[0],
    [snapshot.data.DATA_KELAS, selectedKelasId]
  );

  const studentsInSelected = useMemo(() => {
    if (!selectedKelas) return [];
    return snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === selectedKelas.id);
  }, [snapshot.data.DATA_SISWA, selectedKelas]);

  const unassignedStudents = useMemo(
    () => snapshot.data.DATA_SISWA.filter((s) => !s.kelas_id),
    [snapshot.data.DATA_SISWA]
  );

  const handleSaveKelas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing.nama_kelas?.trim()) {
      onNotify('error', 'Validasi', 'Nama kelas wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const kelasId = editing.id || `KLS_${Date.now().toString(36).toUpperCase()}`;
      await onSaveRecords(SHEET_NAMES.DATA_KELAS, [{ ...editing, id: kelasId }]);
      if (editing.wali_kelas_id) {
        await onSaveRecords(SHEET_NAMES.DATA_WALI_KELAS, [
          {
            id: `WK_${kelasId}_${snapshot.activeTahunAjaranId || 'ALL'}`,
            guru_id: editing.wali_kelas_id,
            kelas_id: kelasId,
            tahun_ajaran_id: editing.tahun_ajaran_id || snapshot.activeTahunAjaranId,
            semester_id: snapshot.activeSemesterId,
            status: 'Aktif',
          },
        ]);
      }
      setSelectedKelasId(kelasId);
      setModalOpen(false);
    } catch {
      // Error toast is already displayed by App.tsx
    } finally {
      setSaving(false);
    }
  };

  const handleAssignStudent = async () => {
    if (!selectedKelas || !addStudentId) return;
    const student = snapshot.data.DATA_SISWA.find((s) => s.id === addStudentId);
    if (!student) return;
    try {
      await onSaveRecords(SHEET_NAMES.DATA_SISWA, [
        { id: student.id, kelas_id: selectedKelas.id, version: student.version },
      ]);
      setAddStudentId('');
    } catch {
      // Error toast is already displayed by App.tsx
    }
  };

  const handleMoveStudent = async (studentId: string, targetKelasId: string) => {
    if (!targetKelasId) return;
    const student = snapshot.data.DATA_SISWA.find((s) => s.id === studentId);
    if (!student) return;
    const targetName =
      snapshot.data.DATA_KELAS.find((k) => k.id === targetKelasId)?.nama_kelas || targetKelasId;

    onOpenConfirm({
      open: true,
      title: 'Pindahkan Siswa ke Kelas Lain?',
      description: `${student.nama_lengkap} akan dipindahkan ke kelas ${targetName}.`,
      confirmLabel: 'Pindahkan Siswa',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await onSaveRecords(SHEET_NAMES.DATA_SISWA, [
            { id: student.id, kelas_id: targetKelasId, version: student.version },
          ]);
        } catch {
          // Error toast is already displayed by App.tsx
        }
      },
    });
  };

  const handleImportExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedKelas) return;
    e.target.value = '';

    try {
      const rows = await parseExcelFile(file);
      if (rows.length === 0) {
        onNotify('error', 'File Excel Kosong', 'Tidak ada baris data yang ditemukan pada file Excel.');
        return;
      }

      const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
      const stripZeros = (s: string) => s.trim().replace(/^0+/, '');

      const byExactNisn = new Map<string, SiswaRecord>();
      const byStrippedNisn = new Map<string, SiswaRecord>();
      const byName = new Map<string, SiswaRecord>();

      for (const s of snapshot.data.DATA_SISWA) {
        if (s.nisn?.trim()) {
          byExactNisn.set(s.nisn.trim(), s);
          const stripped = stripZeros(s.nisn);
          if (stripped.length >= 6) byStrippedNisn.set(stripped, s);
        }
        if (s.nama_lengkap?.trim()) {
          byName.set(normName(s.nama_lengkap), s);
        }
      }

      const parsedMatches: typeof importMatches = [];
      const seenKeys = new Set<string>();

      for (const r of rows) {
        const rawNama =
          r.nama_lengkap || r.nama_siswa || r.nama || r.nama_peserta_didik || r.peserta_didik || '';
        const rawNisn = r.nisn || r.no_nisn || r.nomor_nisn || '';
        const rawNis = r.nis || '';
        const jkRaw = (r.jenis_kelamin || r.jk || 'L').toUpperCase();
        const jk = jkRaw.startsWith('P') ? 'P' : 'L';

        if (!rawNama.trim() && !rawNisn.trim()) continue;

        const nisnKey = rawNisn.trim();
        const nameKey = normName(rawNama);
        const dedupeKey = `${nisnKey}|${nameKey}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        let matchedStudent: SiswaRecord | undefined;
        let matchType: 'nisn' | 'nama' | 'new' = 'new';

        if (nisnKey) {
          matchedStudent =
            byExactNisn.get(nisnKey) ||
            (stripZeros(nisnKey).length >= 6 ? byStrippedNisn.get(stripZeros(nisnKey)) : undefined);
          if (matchedStudent) matchType = 'nisn';
        }

        if (!matchedStudent && nameKey) {
          matchedStudent = byName.get(nameKey);
          if (matchedStudent) matchType = 'nama';
        }

        parsedMatches.push({
          nisn: nisnKey || matchedStudent?.nisn || '',
          nis: rawNis || matchedStudent?.nis || '',
          nama_lengkap: rawNama.trim() || matchedStudent?.nama_lengkap || '',
          jenis_kelamin: matchedStudent?.jenis_kelamin || jk,
          matchedStudent,
          matchType,
          alreadyInClass: matchedStudent?.kelas_id === selectedKelas.id,
        });
      }

      if (parsedMatches.length === 0) {
        onNotify(
          'error',
          'Kolom Tidak Dikenali',
          'Pastikan file Excel memiliki kolom "nama" / "nama_lengkap" dan/atau "nisn".'
        );
        return;
      }

      setImportMatches(parsedMatches);
      setImportPreviewOpen(true);
    } catch {
      onNotify('error', 'Gagal Membaca Excel', 'Pastikan file berformat .xlsx, .xls, atau .csv.');
    }
  };

  const handleConfirmImportClassMembers = async () => {
    if (!selectedKelas) return;
    const recordsToSave: Array<Record<string, unknown>> = [];

    for (const item of importMatches) {
      if (item.matchedStudent) {
        if (item.alreadyInClass && (!item.nisn || item.matchedStudent.nisn === item.nisn)) {
          continue;
        }
        recordsToSave.push({
          id: item.matchedStudent.id,
          kelas_id: selectedKelas.id,
          ...(item.nisn && !item.matchedStudent.nisn ? { nisn: item.nisn } : {}),
          version: item.matchedStudent.version,
        });
      } else if (createMissingStudents && item.nama_lengkap) {
        recordsToSave.push({
          nis: item.nis,
          nisn: item.nisn || '-',
          nama_lengkap: item.nama_lengkap,
          jenis_kelamin: item.jenis_kelamin,
          kelas_id: selectedKelas.id,
          tahun_masuk: String(new Date().getFullYear()),
          status_siswa: 'Aktif',
        });
      }
    }

    if (recordsToSave.length === 0) {
      onNotify('info', 'Tidak Ada Perubahan', 'Semua siswa pada file Excel sudah berada di kelas ini.');
      setImportPreviewOpen(false);
      return;
    }

    setImportingStudents(true);
    try {
      await onSaveRecords(SHEET_NAMES.DATA_SISWA, recordsToSave);
      setImportPreviewOpen(false);
      setImportMatches([]);
    } catch {
      // Error toast is already displayed by App.tsx handleSaveRecords
    } finally {
      setImportingStudents(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Kelas &amp; Rombongan Belajar</h2>
            <p className="text-xs text-slate-600">
              Kelola kelas, wali kelas, dan penempatan anggota rombongan belajar.
            </p>
          </div>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => {
              setEditing(emptyKelas(snapshot.activeTahunAjaranId));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Kelas
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Class List */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              Daftar Kelas ({snapshot.data.DATA_KELAS.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {snapshot.data.DATA_KELAS.map((k) => {
              const count = snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === k.id).length;
              const active = selectedKelas?.id === k.id;
              return (
                <div
                  key={k.id}
                  onClick={() => setSelectedKelasId(k.id)}
                  className={`flex cursor-pointer items-center justify-between px-5 py-3.5 transition-colors ${
                    active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{k.nama_kelas}</span>
                      <span className="text-xs text-slate-500">· Tingkat {k.tingkat || '-'}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Wali Kelas: {guruMap.get(k.wali_kelas_id) || 'Belum ditentukan'}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-blue-700 tabular-nums">
                      {count} / {k.kapasitas || '36'} siswa
                    </p>
                  </div>

                  {canEdit && (
                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...k });
                          setModalOpen(true);
                        }}
                        className="rounded p-1.5 text-slate-500 hover:bg-white hover:text-blue-700"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenConfirm({
                            open: true,
                            title: 'Hapus Kelas?',
                            description: `Kelas ${k.nama_kelas} akan dihapus dari sheet DATA_KELAS.`,
                            confirmLabel: 'Hapus Kelas',
                            variant: 'danger',
                            onConfirm: async () => {
                              await onDeleteRecords(SHEET_NAMES.DATA_KELAS, [k.id]);
                            },
                          })
                        }
                        className="rounded p-1.5 text-slate-500 hover:bg-white hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {snapshot.data.DATA_KELAS.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada kelas. Klik &ldquo;Tambah Kelas&rdquo; untuk memulai.
              </div>
            )}
          </div>
        </div>

        {/* Right: Class Roster & Transfer */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
          {selectedKelas ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Anggota Kelas {selectedKelas.nama_kelas}
                  </h3>
                  <p className="text-xs text-slate-600">
                    Wali Kelas: {guruMap.get(selectedKelas.wali_kelas_id) || 'Belum diatur'} ·{' '}
                    <span className="font-mono tabular-nums">{studentsInSelected.length}</span> siswa
                  </p>
                </div>

                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        downloadExcelTemplate(
                          ['nisn', 'nama_lengkap', 'jenis_kelamin'],
                          {
                            nisn: '0091234567',
                            nama_lengkap: 'Aisyah Putri Rahma',
                            jenis_kelamin: 'P',
                          },
                          `template-anggota-${selectedKelas.nama_kelas.replace(/\s+/g, '_')}.xlsx`
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      title="Unduh template Excel anggota kelas"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Template
                    </button>

                    <input
                      ref={importClassInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleImportExcelFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => importClassInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-700 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Impor Excel
                    </button>

                    {unassignedStudents.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={addStudentId}
                          onChange={(e) => setAddStudentId(e.target.value)}
                          className="max-w-[180px] rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          <option value="">+ Pilih Siswa ({unassignedStudents.length})</option>
                          {unassignedStudents.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nama_lengkap} ({s.nisn || s.nis})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!addStudentId}
                          onClick={handleAssignStudent}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-40"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Tambah
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-2.5">No</th>
                      <th className="px-4 py-2.5">NISN</th>
                      <th className="px-4 py-2.5">Nama Siswa</th>
                      <th className="px-4 py-2.5">JK</th>
                      {canEdit && <th className="px-4 py-2.5 text-right">Pindah Kelas</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {studentsInSelected.map((s, idx) => (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-slate-600 tabular-nums">
                          {s.nisn || s.nis || '-'}
                        </td>
                        <td className="px-4 py-2 font-medium text-slate-900">{s.nama_lengkap}</td>
                        <td className="px-4 py-2 text-xs text-slate-600">{s.jenis_kelamin}</td>
                        {canEdit && (
                          <td className="px-4 py-2 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <select
                                value={moveTargetMap[s.id] || ''}
                                onChange={(e) =>
                                  setMoveTargetMap((prev) => ({ ...prev, [s.id]: e.target.value }))
                                }
                                className="rounded border border-slate-300 px-2 py-1 text-xs"
                              >
                                <option value="">Pindah ke...</option>
                                {snapshot.data.DATA_KELAS.filter((k) => k.id !== selectedKelas.id).map(
                                  (k) => (
                                    <option key={k.id} value={k.id}>
                                      {k.nama_kelas}
                                    </option>
                                  )
                                )}
                              </select>
                              <button
                                type="button"
                                disabled={!moveTargetMap[s.id]}
                                onClick={() => handleMoveStudent(s.id, moveTargetMap[s.id])}
                                className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-40"
                                title="Pindahkan"
                              >
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                    {studentsInSelected.length === 0 && (
                      <tr>
                        <td
                          colSpan={canEdit ? 5 : 4}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Belum ada siswa di kelas ini. Tambahkan melalui menu Data Siswa atau pilih
                          siswa di atas.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex h-64 flex-col items-center justify-center p-8 text-center text-slate-500">
              <Users className="h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm">Pilih salah satu kelas di sebelah kiri untuk melihat daftar siswa.</p>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing.id ? 'Edit Kelas' : 'Tambah Kelas Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveKelas} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Kelas *</label>
                <input
                  type="text"
                  required
                  value={editing.nama_kelas || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, nama_kelas: e.target.value }))}
                  placeholder="Contoh: X-A atau VII-1"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tingkat</label>
                  <input
                    type="text"
                    value={editing.tingkat || ''}
                    onChange={(e) => setEditing((p) => ({ ...p, tingkat: e.target.value }))}
                    placeholder="I–XII / X / VII"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Kapasitas</label>
                  <input
                    type="number"
                    value={editing.kapasitas || '36'}
                    onChange={(e) => setEditing((p) => ({ ...p, kapasitas: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 font-mono px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Wali Kelas</label>
                <select
                  value={editing.wali_kelas_id || ''}
                  onChange={(e) => setEditing((p) => ({ ...p, wali_kelas_id: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">-- Pilih Wali Kelas --</option>
                  {snapshot.data.DATA_GURU.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama_lengkap}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tahun Ajaran</label>
                <select
                  value={editing.tahun_ajaran_id || snapshot.activeTahunAjaranId}
                  onChange={(e) => setEditing((p) => ({ ...p, tahun_ajaran_id: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {snapshot.data.DATA_TAHUN_AJARAN.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.tahun_ajaran}
                    </option>
                  ))}
                </select>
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
                  {saving ? 'Menyimpan...' : 'Simpan Kelas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Excel Import Preview Modal for Class Members */}
      {importPreviewOpen && selectedKelas && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="h-5 w-5 text-blue-700" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Pratinjau Impor Anggota Kelas {selectedKelas.nama_kelas}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Mencocokkan otomatis berdasarkan NISN dan Nama Siswa di Google Spreadsheet.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={importingStudents}
                onClick={() => setImportPreviewOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Dikenali (NISN/Nama)</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {importMatches.filter((m) => m.matchType !== 'new').length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Siswa Baru</div>
                <div className="mt-1 font-mono text-base font-bold text-blue-700 tabular-nums">
                  {importMatches.filter((m) => m.matchType === 'new').length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Sudah di Kelas Ini</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-600 tabular-nums">
                  {importMatches.filter((m) => m.alreadyInClass).length}
                </div>
              </div>
            </div>

            {importMatches.some((m) => m.matchType === 'new') && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-900">
                <input
                  type="checkbox"
                  checked={createMissingStudents}
                  onChange={(e) => setCreateMissingStudents(e.target.checked)}
                  className="rounded border-slate-300 text-blue-700"
                />
                <span>
                  Otomatis daftarkan siswa yang belum ada di Data Siswa ke dalam sheet DATA_SISWA
                  dan masukkan ke kelas {selectedKelas.nama_kelas}.
                </span>
              </label>
            )}

            <div className="mt-4 flex-1 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-50">
                  <tr className="border-b border-slate-200 font-semibold text-slate-600">
                    <th className="px-3 py-2">No</th>
                    <th className="px-3 py-2">NISN</th>
                    <th className="px-3 py-2">Nama Siswa</th>
                    <th className="px-3 py-2">Status Pengenalan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importMatches.map((m, idx) => (
                    <tr key={`${m.nisn}-${m.nama_lengkap}-${idx}`} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700 tabular-nums">
                        {m.nisn || '-'}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {m.nama_lengkap}
                      </td>
                      <td className="px-3 py-2">
                        {m.alreadyInClass ? (
                          <span className="text-slate-500">Sudah ada di kelas ini</span>
                        ) : m.matchType === 'nisn' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Cocok via NISN
                          </span>
                        ) : m.matchType === 'nama' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Cocok via Nama
                          </span>
                        ) : (
                          <span className="font-semibold text-blue-700">
                            {createMissingStudents ? 'Siswa Baru (akan dibuat)' : 'Dilewati (belum terdaftar)'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                disabled={importingStudents}
                onClick={() => setImportPreviewOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importingStudents}
                onClick={handleConfirmImportClassMembers}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {importingStudents ? 'Menyimpan...' : `Simpan ke Kelas ${selectedKelas.nama_kelas}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
