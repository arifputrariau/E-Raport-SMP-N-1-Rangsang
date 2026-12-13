import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FolderPlus,
  Layers,
  Printer,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DIMENSI_PROFIL_LULUSAN,
  PREDIKAT_PROYEK_OPTIONS,
  SHEET_NAMES,
  generateCatatanProsesProyek,
  parseNilaiProyekList,
  parseProyekList,
  type NilaiProyekSiswa,
  type ProyekKokurikuler,
  type ProyekRatingCode,
  type SheetName,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface ProyekKokurikulerPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: SheetName,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (sheetName: SheetName, ids: string[]) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNavigateToPrintKokurikuler: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const TEMA_PROYEK_SUGGESTIONS = [
  'Gaya Hidup Berkelanjutan',
  'Kearifan Lokal',
  'Bhinneka Tunggal Ika',
  'Bangunlah Jiwa dan Raganya',
  'Suara Demokrasi',
  'Rekayasa dan Teknologi',
  'Kewirausahaan',
  'Kebekerjaan',
  'Kokurikuler Lintas Disiplin',
];

const RATING_ACTIVE_STYLES: Record<Exclude<ProyekRatingCode, ''>, string> = {
  BB: 'border-rose-600 bg-rose-600 text-white font-bold',
  MB: 'border-amber-500 bg-amber-500 text-white font-bold',
  BSH: 'border-blue-700 bg-blue-700 text-white font-bold',
  SB: 'border-emerald-700 bg-emerald-700 text-white font-bold',
};

interface DraftNilaiRow {
  nilai_dimensi: Record<string, ProyekRatingCode>;
  catatan_proses: string;
}

export const ProyekKokurikulerPage: React.FC<ProyekKokurikulerPageProps> = ({
  snapshot,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNavigateToPrintKokurikuler,
  onNotify,
}) => {
  const isWaliKelas = snapshot.currentUser.role === 'Wali Kelas';

  const allowedClasses = useMemo(() => {
    if (
      snapshot.currentUser.role === 'Administrator' ||
      snapshot.currentUser.role === 'Operator'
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

  useEffect(() => {
    if (allowedClasses.length > 0 && !allowedClasses.some((c) => c.id === kelasId)) {
      setKelasId(allowedClasses[0].id);
    }
  }, [allowedClasses, kelasId]);

  const allProyek = useMemo(
    () => parseProyekList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  const allNilaiProyek = useMemo(
    () => parseNilaiProyekList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  const filteredProyek = useMemo(
    () =>
      allProyek.filter(
        (p) =>
          p.kelas_id === kelasId &&
          (!tahunId || p.tahun_ajaran_id === tahunId) &&
          (!semesterId || p.semester_id === semesterId)
      ),
    [allProyek, kelasId, tahunId, semesterId]
  );

  const [selectedProyekId, setSelectedProyekId] = useState<string>('');

  useEffect(() => {
    if (filteredProyek.length === 0) {
      setSelectedProyekId('');
      return;
    }
    if (!filteredProyek.some((p) => p.id === selectedProyekId)) {
      setSelectedProyekId(filteredProyek[0].id);
    }
  }, [filteredProyek, selectedProyekId]);

  const activeProyek = useMemo(
    () => filteredProyek.find((p) => p.id === selectedProyekId) || null,
    [filteredProyek, selectedProyekId]
  );

  const studentsInClass = useMemo(
    () =>
      snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === kelasId).sort((a, b) =>
        a.nama_lengkap.localeCompare(b.nama_lengkap, 'id')
      ),
    [snapshot.data.DATA_SISWA, kelasId]
  );

  // Project Modal State (Create / Edit)
  const [modalOpen, setModalOpen] = useState(false);
  const [savingProyek, setSavingProyek] = useState(false);
  const [editingProyekId, setEditingProyekId] = useState<string>('');
  const [temaInput, setTemaInput] = useState('Gaya Hidup Berkelanjutan');
  const [judulInput, setJudulInput] = useState('');
  const [deskripsiInput, setDeskripsiInput] = useState('');
  const [selectedDimensiIds, setSelectedDimensiIds] = useState<string[]>([
    'keimanan',
    'kolaborasi',
    'penalaran_kritis',
  ]);

  // Student Grades Draft State
  const [draftRows, setDraftRows] = useState<Record<string, DraftNilaiRow>>({});
  const [dirtyGrades, setDirtyGrades] = useState(false);
  const [savingGrades, setSavingGrades] = useState(false);

  // Mass Fill Controls
  const [massDimensiId, setMassDimensiId] = useState<string>('');
  const [massRating, setMassRating] = useState<Exclude<ProyekRatingCode, ''>>('BSH');

  useEffect(() => {
    if (!activeProyek) {
      setDraftRows({});
      setDirtyGrades(false);
      setMassDimensiId('');
      return;
    }
    if (
      activeProyek.dimensi_ids.length > 0 &&
      !activeProyek.dimensi_ids.includes(massDimensiId)
    ) {
      setMassDimensiId(activeProyek.dimensi_ids[0]);
    }
    const existingMap = new Map<string, NilaiProyekSiswa>(
      allNilaiProyek
        .filter((n) => n.proyek_id === activeProyek.id)
        .map((n) => [n.siswa_id, n])
    );

    const nextDraft: Record<string, DraftNilaiRow> = {};
    for (const s of studentsInClass) {
      const saved = existingMap.get(s.id);
      nextDraft[s.id] = {
        nilai_dimensi: saved ? { ...saved.nilai_dimensi } : {},
        catatan_proses: saved?.catatan_proses || '',
      };
    }
    setDraftRows(nextDraft);
    setDirtyGrades(false);
  }, [activeProyek, studentsInClass, allNilaiProyek, massDimensiId]);

  const activeDimensiList = useMemo(() => {
    if (!activeProyek) return [];
    const dimMap = new Map<string, (typeof DIMENSI_PROFIL_LULUSAN)[number]>(
      DIMENSI_PROFIL_LULUSAN.map((d) => [d.id, d])
    );
    return activeProyek.dimensi_ids
      .map((id) => dimMap.get(id))
      .filter((d): d is (typeof DIMENSI_PROFIL_LULUSAN)[number] => Boolean(d));
  }, [activeProyek]);

  const openCreateModal = () => {
    setEditingProyekId('');
    setTemaInput('Gaya Hidup Berkelanjutan');
    setJudulInput('');
    setDeskripsiInput('');
    setSelectedDimensiIds(['keimanan', 'kolaborasi', 'penalaran_kritis']);
    setModalOpen(true);
  };

  const openEditModal = (proyek: ProyekKokurikuler) => {
    setEditingProyekId(proyek.id);
    setTemaInput(proyek.tema || '');
    setJudulInput(proyek.judul_proyek || '');
    setDeskripsiInput(proyek.deskripsi_proyek || '');
    setSelectedDimensiIds(
      proyek.dimensi_ids.length > 0 ? [...proyek.dimensi_ids] : ['keimanan']
    );
    setModalOpen(true);
  };

  const toggleDimensiInForm = (id: string) => {
    setSelectedDimensiIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveProyek = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kelasId) {
      onNotify('warning', 'Pilih Kelas', 'Pilih kelas binaan terlebih dahulu.');
      return;
    }
    if (!judulInput.trim()) {
      onNotify('warning', 'Judul Proyek Wajib Diisi', 'Masukkan nama/judul proyek kokurikuler.');
      return;
    }
    if (!deskripsiInput.trim()) {
      onNotify(
        'warning',
        'Deskripsi Proyek Wajib Diisi',
        'Isi deskripsi proyek yang akan tampil pada Rapor Kokurikuler.'
      );
      return;
    }
    if (selectedDimensiIds.length === 0) {
      onNotify(
        'warning',
        'Pilih Dimensi Profil Lulusan',
        'Pilih minimal 1 dari 8 Dimensi Profil Lulusan untuk dinilai.'
      );
      return;
    }

    // Preserve canonical ordering 1..8
    const orderedDimensi = DIMENSI_PROFIL_LULUSAN.map((d) => d.id).filter((id) =>
      selectedDimensiIds.includes(id)
    );

    const recId = editingProyekId || `PRY_${Date.now().toString(36).toUpperCase()}`;
    const payload: ProyekKokurikuler = {
      id: recId,
      tahun_ajaran_id: tahunId,
      semester_id: semesterId,
      kelas_id: kelasId,
      tema: temaInput.trim() || 'Proyek Kokurikuler',
      judul_proyek: judulInput.trim(),
      deskripsi_proyek: deskripsiInput.trim(),
      dimensi_ids: orderedDimensi,
      dibuat_oleh: snapshot.currentUser.email,
    };

    setSavingProyek(true);
    try {
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [
        {
          id: recId,
          kunci: `${kelasId}|${tahunId}|${semesterId}`,
          nilai: JSON.stringify(payload),
          kategori: 'PROYEK_KOKURIKULER',
          keterangan: `Proyek: ${payload.judul_proyek}`,
        },
      ]);
      setSelectedProyekId(recId);
      setModalOpen(false);
    } catch {
      // handled by App.tsx
    } finally {
      setSavingProyek(false);
    }
  };

  const handleDeleteProyek = (proyek: ProyekKokurikuler) => {
    const relatedGradeIds = allNilaiProyek
      .filter((n) => n.proyek_id === proyek.id)
      .map((n) => n.id);
    const idsToDelete = [proyek.id, ...relatedGradeIds];

    onOpenConfirm({
      open: true,
      title: 'Hapus Proyek Kokurikuler?',
      description: `Proyek "${proyek.judul_proyek}" beserta ${relatedGradeIds.length} data penilaian siswanya akan dihapus dari Google Spreadsheet.`,
      confirmLabel: 'Hapus Proyek',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await onDeleteRecords(SHEET_NAMES.PENGATURAN, idsToDelete);
        } catch {
          // handled by App.tsx
        }
      },
    });
  };

  const setStudentDimensiRating = (
    siswaId: string,
    dimensiId: string,
    code: Exclude<ProyekRatingCode, ''>
  ) => {
    setDraftRows((prev) => {
      const current = prev[siswaId] || { nilai_dimensi: {}, catatan_proses: '' };
      const existingCode = current.nilai_dimensi[dimensiId] || '';
      const nextCode: ProyekRatingCode = existingCode === code ? '' : code;
      return {
        ...prev,
        [siswaId]: {
          ...current,
          nilai_dimensi: {
            ...current.nilai_dimensi,
            [dimensiId]: nextCode,
          },
        },
      };
    });
    setDirtyGrades(true);
  };

  const setStudentCatatan = (siswaId: string, text: string) => {
    setDraftRows((prev) => {
      const current = prev[siswaId] || { nilai_dimensi: {}, catatan_proses: '' };
      return {
        ...prev,
        [siswaId]: {
          ...current,
          catatan_proses: text,
        },
      };
    });
    setDirtyGrades(true);
  };

  const handleMassFillDimension = () => {
    if (!activeProyek || !massDimensiId) return;
    setDraftRows((prev) => {
      const next = { ...prev };
      for (const s of studentsInClass) {
        const current = next[s.id] || { nilai_dimensi: {}, catatan_proses: '' };
        next[s.id] = {
          ...current,
          nilai_dimensi: {
            ...current.nilai_dimensi,
            [massDimensiId]: massRating,
          },
        };
      }
      return next;
    });
    setDirtyGrades(true);
    const dimLabel =
      DIMENSI_PROFIL_LULUSAN.find((d) => d.id === massDimensiId)?.shortLabel || massDimensiId;
    onNotify('info', 'Nilai Massal Diterapkan', `${dimLabel} diisi "${massRating}" untuk semua siswa.`);
  };

  const handleAutoGenerateCatatanRow = (siswaId: string, namaSiswa: string) => {
    if (!activeProyek) return;
    const row = draftRows[siswaId] || { nilai_dimensi: {}, catatan_proses: '' };
    const note = generateCatatanProsesProyek({
      namaSiswa,
      judulProyek: activeProyek.judul_proyek,
      dimensiIds: activeProyek.dimensi_ids,
      nilaiDimensi: row.nilai_dimensi,
    });
    setStudentCatatan(siswaId, note);
  };

  const handleAutoGenerateAllCatatan = (overwriteExisting: boolean) => {
    if (!activeProyek) return;
    let updatedCount = 0;
    setDraftRows((prev) => {
      const next = { ...prev };
      for (const s of studentsInClass) {
        const current = next[s.id] || { nilai_dimensi: {}, catatan_proses: '' };
        if (!overwriteExisting && current.catatan_proses.trim()) continue;
        const hasAnyGrade = activeProyek.dimensi_ids.some((id) => Boolean(current.nilai_dimensi[id]));
        if (!hasAnyGrade) continue;

        next[s.id] = {
          ...current,
          catatan_proses: generateCatatanProsesProyek({
            namaSiswa: s.nama_lengkap,
            judulProyek: activeProyek.judul_proyek,
            dimensiIds: activeProyek.dimensi_ids,
            nilaiDimensi: current.nilai_dimensi,
          }),
        };
        updatedCount++;
      }
      return next;
    });
    if (updatedCount > 0) {
      setDirtyGrades(true);
      onNotify(
        'success',
        'Catatan Proses Dibuat',
        `${updatedCount} catatan proses siswa disusun otomatis dari capaian dimensi.`
      );
    } else {
      onNotify(
        'warning',
        'Belum Ada Nilai Dimensi',
        'Isi minimal satu nilai dimensi (BB/MB/BSH/SB) terlebih dahulu sebelum membuat catatan otomatis.'
      );
    }
  };

  const handleSaveAllGrades = async () => {
    if (!activeProyek || studentsInClass.length === 0) return;

    const recordsToSave: Array<Record<string, unknown>> = [];
    for (const s of studentsInClass) {
      const draft = draftRows[s.id];
      if (!draft) continue;
      const hasScore = activeProyek.dimensi_ids.some((id) => Boolean(draft.nilai_dimensi[id]));
      const hasNote = Boolean(draft.catatan_proses.trim());
      if (!hasScore && !hasNote) continue;

      const recId = `NPRY_${activeProyek.id}_${s.id}`;
      const payload: NilaiProyekSiswa = {
        id: recId,
        proyek_id: activeProyek.id,
        siswa_id: s.id,
        kelas_id: kelasId,
        tahun_ajaran_id: tahunId,
        semester_id: semesterId,
        nilai_dimensi: draft.nilai_dimensi,
        catatan_proses: draft.catatan_proses.trim(),
      };
      recordsToSave.push({
        id: recId,
        kunci: `${activeProyek.id}|${s.id}`,
        nilai: JSON.stringify(payload),
        kategori: 'NILAI_PROYEK',
        keterangan: `Nilai Proyek ${activeProyek.judul_proyek} - ${s.nama_lengkap}`,
      });
    }

    if (recordsToSave.length === 0) {
      onNotify(
        'warning',
        'Belum Ada Penilaian',
        'Isi minimal satu predikat dimensi atau catatan proses sebelum menyimpan.'
      );
      return;
    }

    setSavingGrades(true);
    try {
      await onSaveRecords(SHEET_NAMES.PENGATURAN, recordsToSave);
      setDirtyGrades(false);
    } catch {
      // handled by App.tsx
    } finally {
      setSavingGrades(false);
    }
  };

  const countGradedStudentsForProyek = (proyekId: string): number => {
    const siswaSet = new Set(studentsInClass.map((s) => s.id));
    return allNilaiProyek.filter((n) => n.proyek_id === proyekId && siswaSet.has(n.siswa_id)).length;
  };

  const activeKelasName =
    allowedClasses.find((k) => k.id === kelasId)?.nama_kelas || 'Kelas Belum Dipilih';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">
              Proyek Kokurikuler &amp; 8 Dimensi Profil Lulusan
            </h2>
            <span className="border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800 rounded">
              Khusus Wali Kelas
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Wali kelas menambahkan proyek, memilih dimensi dari 8 Dimensi Profil Lulusan, menginput predikat (BB, MB, BSH, SB), dan menyusun catatan proses untuk Rapor Kokurikuler.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateToPrintKokurikuler}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 text-blue-700" />
            Cetak Rapor Kokurikuler
          </button>
          <button
            type="button"
            disabled={!kelasId}
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FolderPlus className="h-4 w-4" />
            Tambah Proyek
          </button>
        </div>
      </div>

      {/* Filters */}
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
            {snapshot.data.DATA_SEMESTER.filter(
              (s) => !tahunId || s.tahun_ajaran_id === tahunId
            ).map((s) => (
              <option key={s.id} value={s.id}>
                Semester {s.nama_semester}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500">
            Kelas {isWaliKelas ? '(Kelas Binaan Anda)' : ''}
          </label>
          <select
            value={kelasId}
            onChange={(e) => setKelasId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {allowedClasses.length === 0 && <option value="">Belum ada kelas ditugaskan</option>}
            {allowedClasses.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>
      </div>

      {allowedClasses.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
          Akun Wali Kelas Anda belum dipetakan ke rombel mana pun. Hubungi Operator/Administrator untuk menetapkan Wali Kelas di menu <strong>Kelas &amp; Rombel</strong>.
        </div>
      ) : (
        <>
          {/* Daftar Proyek di Kelas */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">
                Daftar Proyek Kelas {activeKelasName} ({filteredProyek.length})
              </h3>
              {dirtyGrades && (
                <span className="text-xs font-semibold text-amber-700">
                  Ada perubahan nilai/catatan proses yang belum disimpan
                </span>
              )}
            </div>

            {filteredProyek.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Layers className="mx-auto h-9 w-9 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  Belum ada proyek kokurikuler di kelas {activeKelasName}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Klik tombol <strong>Tambah Proyek</strong> untuk membuat proyek, menyusun deskripsi proyek, dan memilih dimensi Profil Lulusan.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <FolderPlus className="h-4 w-4" />
                  Tambah Proyek Pertama
                </button>
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {filteredProyek.map((pr, idx) => {
                  const isActive = activeProyek?.id === pr.id;
                  const gradedCount = countGradedStudentsForProyek(pr.id);
                  const dimNames = pr.dimensi_ids
                    .map((id) => DIMENSI_PROFIL_LULUSAN.find((d) => d.id === id))
                    .filter(Boolean);

                  return (
                    <div
                      key={pr.id}
                      onClick={() => setSelectedProyekId(pr.id)}
                      className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/40 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold tracking-wide text-blue-700 uppercase">
                            Proyek {idx + 1} · {pr.tema || 'Kokurikuler'}
                          </p>
                          <h4 className="mt-0.5 truncate text-sm font-bold text-slate-900">
                            {pr.judul_proyek}
                          </h4>
                        </div>
                        <div
                          className="flex shrink-0 items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditModal(pr)}
                            title="Edit proyek"
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProyek(pr)}
                            title="Hapus proyek"
                            className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {pr.deskripsi_proyek}
                      </p>

                      <div className="mt-3 border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                        <div className="font-semibold text-slate-700">
                          Dimensi Dinilai ({dimNames.length}):
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-slate-600">
                          {dimNames.map((d) => `${d!.nomor}. ${d!.shortLabel}`).join(' · ') || '-'}
                        </p>
                        <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums">
                          <span className="text-slate-500">
                            Dinilai: <strong className="text-slate-900">{gradedCount}</strong> /{' '}
                            {studentsInClass.length} siswa
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center gap-1 font-sans font-semibold text-blue-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Aktif
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Grading Workspace for Active Project */}
          {activeProyek && (
            <div className="rounded-xl border border-slate-200 bg-white">
              {/* Project Details & Actions Toolbar */}
              <div className="space-y-4 border-b border-slate-200 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-3xl">
                    <p className="text-[11px] font-bold tracking-wide text-blue-700 uppercase">
                      Penilaian Proyek Aktif · {activeProyek.tema}
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-slate-900">
                      {activeProyek.judul_proyek}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {activeProyek.deskripsi_proyek}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={studentsInClass.length === 0}
                      onClick={() => handleAutoGenerateAllCatatan(false)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                      Buat Catatan Proses Otomatis
                    </button>
                    <button
                      type="button"
                      disabled={savingGrades || studentsInClass.length === 0}
                      onClick={handleSaveAllGrades}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <Save className="h-4 w-4" />
                      {savingGrades ? 'Menyimpan...' : 'Simpan Nilai & Catatan Proyek'}
                    </button>
                  </div>
                </div>

                {/* Skala Legend & Mass Fill Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                    <span className="font-bold text-slate-900">Skala Penilaian:</span>
                    {PREDIKAT_PROYEK_OPTIONS.map((opt) => (
                      <span key={opt.kode}>
                        <strong className="font-mono text-slate-900">{opt.kode}</strong> = {opt.label}
                      </span>
                    ))}
                  </div>

                  {activeDimensiList.length > 0 && studentsInClass.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">Isi Massal:</span>
                      <select
                        value={massDimensiId}
                        onChange={(e) => setMassDimensiId(e.target.value)}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                      >
                        {activeDimensiList.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nomor}. {d.shortLabel}
                          </option>
                        ))}
                      </select>
                      <select
                        value={massRating}
                        onChange={(e) =>
                          setMassRating(e.target.value as Exclude<ProyekRatingCode, ''>)
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-semibold"
                      >
                        {PREDIKAT_PROYEK_OPTIONS.map((opt) => (
                          <option key={opt.kode} value={opt.kode}>
                            {opt.kode}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleMassFillDimension}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                      >
                        Terapkan ke Semua
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Student Matrix Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-700">
                      <th className="w-10 px-3 py-3 text-center font-semibold">No</th>
                      <th className="min-w-[190px] px-3 py-3 text-left font-semibold">
                        Nama Siswa / NISN
                      </th>
                      {activeDimensiList.map((dim) => (
                        <th
                          key={dim.id}
                          className="min-w-[165px] border-l border-slate-200 px-3 py-3 text-center font-semibold"
                        >
                          <div className="text-[11px] text-blue-700">Dimensi {dim.nomor}</div>
                          <div className="text-slate-900">{dim.shortLabel}</div>
                        </th>
                      ))}
                      <th className="min-w-[280px] border-l border-slate-200 px-3 py-3 text-left font-semibold">
                        Catatan Proses (Tampil di Rapor Kokurikuler)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {studentsInClass.map((s, idx) => {
                      const row = draftRows[s.id] || { nilai_dimensi: {}, catatan_proses: '' };
                      return (
                        <tr key={s.id} className="hover:bg-slate-50/70">
                          <td className="px-3 py-3 text-center font-mono text-slate-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-semibold text-slate-900">{s.nama_lengkap}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {s.nisn || s.nis || '-'}
                            </div>
                          </td>
                          {activeDimensiList.map((dim) => {
                            const val = row.nilai_dimensi[dim.id] || '';
                            return (
                              <td
                                key={dim.id}
                                className="border-l border-slate-100 px-2.5 py-2.5 text-center"
                              >
                                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                                  {PREDIKAT_PROYEK_OPTIONS.map((opt) => {
                                    const active = val === opt.kode;
                                    return (
                                      <button
                                        key={opt.kode}
                                        type="button"
                                        title={opt.label}
                                        onClick={() =>
                                          setStudentDimensiRating(s.id, dim.id, opt.kode)
                                        }
                                        className={`rounded-md px-2 py-1 font-mono text-[11px] transition-colors ${
                                          active
                                            ? RATING_ACTIVE_STYLES[opt.kode]
                                            : 'text-slate-600 hover:bg-white hover:text-slate-900'
                                        }`}
                                      >
                                        {opt.kode}
                                      </button>
                                    );
                                  })}
                                </div>
                              </td>
                            );
                          })}
                          <td className="border-l border-slate-100 px-3 py-2.5">
                            <div className="flex items-start gap-1.5">
                              <textarea
                                rows={2}
                                value={row.catatan_proses}
                                onChange={(e) => setStudentCatatan(s.id, e.target.value)}
                                placeholder="Tuliskan catatan proses perkembangan peserta didik..."
                                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
                              />
                              <button
                                type="button"
                                title="Susun catatan otomatis untuk siswa ini"
                                onClick={() => handleAutoGenerateCatatanRow(s.id, s.nama_lengkap)}
                                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                              >
                                <Wand2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {studentsInClass.length === 0 && (
                      <tr>
                        <td
                          colSpan={3 + activeDimensiList.length}
                          className="px-4 py-10 text-center text-slate-500"
                        >
                          Belum ada siswa terdaftar di kelas {activeKelasName}. Tambahkan siswa pada menu <strong>Data Siswa</strong> atau <strong>Kelas &amp; Rombel</strong>.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal Tambah / Edit Proyek */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingProyekId ? 'Edit Proyek Kokurikuler' : 'Tambah Proyek Kokurikuler Baru'}
                </h3>
                <p className="text-xs text-slate-500">
                  Kelas {activeKelasName} · Pilih beberapa dimensi dari 8 Dimensi Profil Lulusan sebagai fokus penilaian.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProyek} className="space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Tema Proyek</label>
                  <input
                    type="text"
                    list="tema-proyek-options"
                    value={temaInput}
                    onChange={(e) => setTemaInput(e.target.value)}
                    placeholder="Contoh: Gaya Hidup Berkelanjutan"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                  <datalist id="tema-proyek-options">
                    {TEMA_PROYEK_SUGGESTIONS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Judul Proyek <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={judulInput}
                    onChange={(e) => setJudulInput(e.target.value)}
                    placeholder="Contoh: Bank Sampah & Kompos Sekolah"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Deskripsi Proyek <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={deskripsiInput}
                  onChange={(e) => setDeskripsiInput(e.target.value)}
                  placeholder="Jelaskan tujuan, aktivitas utama, dan hasil karya proyek yang dilaksanakan peserta didik..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Pilih Dimensi Profil Lulusan yang Dinilai ({selectedDimensiIds.length} / 8)
                  </label>
                  <span className="text-[11px] text-slate-500">
                    Pilih beberapa dimensi sesuai proyek
                  </span>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {DIMENSI_PROFIL_LULUSAN.map((dim) => {
                    const checked = selectedDimensiIds.includes(dim.id);
                    return (
                      <label
                        key={dim.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                          checked
                            ? 'border-blue-600 bg-blue-50 text-blue-950'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDimensiInForm(dim.id)}
                          className="mt-0.5 rounded border-slate-300 text-blue-700"
                        />
                        <div>
                          <span className="font-mono font-bold text-blue-700">
                            {dim.nomor}.
                          </span>{' '}
                          <span className="font-semibold">{dim.label}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingProyek}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Save className="h-4 w-4" />
                  {savingProyek ? 'Menyimpan...' : 'Simpan Proyek'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
