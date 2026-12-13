import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ClipboardPaste,
  Copy,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react';
import {
  SHEET_NAMES,
  findCpForContext,
  findLingkupMateriForContext,
  generateCpBasedDescription,
  parseCpMapelList,
  parseLingkupMateriList,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';

interface LingkupMateriPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.PENGATURAN | typeof SHEET_NAMES.DESKRIPSI_RAPOR,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const LM_FIELDS = [
  { key: 'lm1' as const, cpKey: 'cp1' as const, babLabel: 'Bab 1', cpLabel: 'CP 1', nilaiLabel: 'N1' },
  { key: 'lm2' as const, cpKey: 'cp2' as const, babLabel: 'Bab 2', cpLabel: 'CP 2', nilaiLabel: 'N2' },
  { key: 'lm3' as const, cpKey: 'cp3' as const, babLabel: 'Bab 3', cpLabel: 'CP 3', nilaiLabel: 'N3' },
  { key: 'lm4' as const, cpKey: 'cp4' as const, babLabel: 'Bab 4', cpLabel: 'CP 4', nilaiLabel: 'N4' },
  { key: 'lm5' as const, cpKey: 'cp5' as const, babLabel: 'Bab 5', cpLabel: 'CP 5', nilaiLabel: 'N5' },
  { key: 'lm6' as const, cpKey: 'cp6' as const, babLabel: 'Bab 6', cpLabel: 'CP 6', nilaiLabel: 'N6' },
];

export const LingkupMateriPage: React.FC<LingkupMateriPageProps> = ({
  snapshot,
  onSaveRecords,
  onNotify,
}) => {
  const isReadOnlyRole = snapshot.currentUser.role === 'Kepala Sekolah';

  const allowedMapels = useMemo(() => {
    if (
      snapshot.currentUser.role === 'Administrator' ||
      snapshot.currentUser.role === 'Operator' ||
      snapshot.currentUser.role === 'Kepala Sekolah'
    ) {
      return snapshot.data.DATA_MAPEL;
    }
    return snapshot.data.DATA_MAPEL.filter((m) =>
      snapshot.currentUser.assignedMapelIds.includes(m.id)
    );
  }, [snapshot.data.DATA_MAPEL, snapshot.currentUser]);

  const [tahunId, setTahunId] = useState(
    snapshot.activeTahunAjaranId || snapshot.data.DATA_TAHUN_AJARAN[0]?.id || ''
  );
  const [semesterId, setSemesterId] = useState(
    snapshot.activeSemesterId || snapshot.data.DATA_SEMESTER[0]?.id || ''
  );
  const [kelasId, setKelasId] = useState(snapshot.data.DATA_KELAS[0]?.id || '');
  const [mapelId, setMapelId] = useState(allowedMapels[0]?.id || '');

  const [lmValues, setLmValues] = useState({
    lm1: '',
    lm2: '',
    lm3: '',
    lm4: '',
    lm5: '',
    lm6: '',
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [copySourceKelasId, setCopySourceKelasId] = useState('');

  useEffect(() => {
    if (!mapelId && allowedMapels.length > 0) {
      setMapelId(allowedMapels[0].id);
    }
  }, [allowedMapels, mapelId]);

  const filteredSemesters = useMemo(
    () => snapshot.data.DATA_SEMESTER.filter((s) => !tahunId || s.tahun_ajaran_id === tahunId),
    [snapshot.data.DATA_SEMESTER, tahunId]
  );

  const allLmList = useMemo(
    () => parseLingkupMateriList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  const cpData = useMemo(() => {
    const cpList = parseCpMapelList(snapshot.data.PENGATURAN);
    return findCpForContext(cpList, {
      mapelId,
      kelasId,
      tahunId,
      semesterId,
    });
  }, [snapshot.data.PENGATURAN, mapelId, kelasId, tahunId, semesterId]);

  useEffect(() => {
    if (!mapelId) {
      setLmValues({ lm1: '', lm2: '', lm3: '', lm4: '', lm5: '', lm6: '' });
      setDirty(false);
      return;
    }
    const exact = allLmList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.kelas_id === kelasId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    );
    if (exact) {
      setLmValues({
        lm1: exact.lm1 || '',
        lm2: exact.lm2 || '',
        lm3: exact.lm3 || '',
        lm4: exact.lm4 || '',
        lm5: exact.lm5 || '',
        lm6: exact.lm6 || '',
      });
    } else {
      setLmValues({ lm1: '', lm2: '', lm3: '', lm4: '', lm5: '', lm6: '' });
    }
    setDirty(false);
  }, [allLmList, mapelId, kelasId, tahunId, semesterId]);

  const otherClassesWithLm = useMemo(() => {
    const classIds = new Set(
      allLmList
        .filter(
          (c) =>
            c.mapel_id === mapelId &&
            c.kelas_id !== kelasId &&
            [c.lm1, c.lm2, c.lm3, c.lm4, c.lm5, c.lm6].some((v) => v.trim() !== '')
        )
        .map((c) => c.kelas_id)
    );
    return snapshot.data.DATA_KELAS.filter((k) => classIds.has(k.id));
  }, [allLmList, mapelId, kelasId, snapshot.data.DATA_KELAS]);

  const selectedMapelObj = snapshot.data.DATA_MAPEL.find((m) => m.id === mapelId);
  const selectedKelasObj = snapshot.data.DATA_KELAS.find((k) => k.id === kelasId);

  const filledLmCount = Object.values(lmValues).filter((v) => v.trim() !== '').length;

  const buildLmPayloadRecord = () => {
    const recordId = `LM_${mapelId}_${kelasId || 'ALL'}_${tahunId || 'ALL'}_${semesterId || 'ALL'}`;
    const payload = {
      id: recordId,
      mapel_id: mapelId,
      kelas_id: kelasId,
      tahun_ajaran_id: tahunId,
      semester_id: semesterId,
      lm1: lmValues.lm1.trim(),
      lm2: lmValues.lm2.trim(),
      lm3: lmValues.lm3.trim(),
      lm4: lmValues.lm4.trim(),
      lm5: lmValues.lm5.trim(),
      lm6: lmValues.lm6.trim(),
    };
    return {
      id: recordId,
      kunci: `${mapelId}|${kelasId}|${tahunId}|${semesterId}`,
      nilai: JSON.stringify(payload),
      kategori: 'LINGKUP_MATERI',
      keterangan: `Lingkup Materi ${selectedMapelObj?.nama_mapel || mapelId} - ${selectedKelasObj?.nama_kelas || 'Semua Kelas'}`,
    };
  };

  const handleSave = async () => {
    if (!mapelId || !kelasId || !tahunId || !semesterId) {
      onNotify(
        'warning',
        'Filter Belum Lengkap',
        'Pilih Tahun Ajaran, Semester, Kelas, dan Mata Pelajaran terlebih dahulu.'
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [buildLmPayloadRecord()]);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateClassDescriptions = async () => {
    if (!mapelId || !kelasId || !tahunId || !semesterId) return;

    const students = snapshot.data.DATA_SISWA.filter(
      (s) => s.kelas_id === kelasId && s.status_siswa !== 'Keluar'
    );
    if (students.length === 0) {
      onNotify('warning', 'Tidak Ada Siswa', 'Belum ada siswa di kelas yang dipilih.');
      return;
    }

    setRegenerating(true);
    try {
      if (dirty) {
        await onSaveRecords(SHEET_NAMES.PENGATURAN, [buildLmPayloadRecord()]);
        setDirty(false);
      }

      const formatifMap = new Map(
        snapshot.data.NILAI_FORMATIF.filter(
          (n) =>
            n.mapel_id === mapelId &&
            (!tahunId || n.tahun_ajaran_id === tahunId) &&
            (!semesterId || n.semester_id === semesterId)
        ).map((n) => [n.siswa_id, n])
      );
      const nilaiMap = new Map(
        snapshot.data.DATA_NILAI.filter(
          (n) =>
            n.mapel_id === mapelId &&
            (!tahunId || n.tahun_ajaran_id === tahunId) &&
            (!semesterId || n.semester_id === semesterId)
        ).map((n) => [n.siswa_id, n])
      );

      const recordsToUpdate: Array<Record<string, unknown>> = [];
      for (const s of students) {
        const nf = formatifMap.get(s.id);
        const nl = nilaiMap.get(s.id);
        if (!nf && !nl) continue;

        const nilaiAkhir = Number(nl?.nilai_akhir || snapshot.gradingConfig.kkm);
        const gen = generateCpBasedDescription({
          namaSiswa: s.nama_lengkap,
          namaMapel: selectedMapelObj?.nama_mapel || 'Mata Pelajaran',
          nilaiAkhir: Number.isNaN(nilaiAkhir) ? snapshot.gradingConfig.kkm : nilaiAkhir,
          scores: {
            n1: nf?.tp1,
            n2: nf?.tp2,
            n3: nf?.tp3,
            n4: nf?.tp4,
            n5: nf?.n5,
            n6: nf?.n6,
          },
          cp: cpData,
          lingkupMateri: lmValues,
          fallbackCapaian: selectedMapelObj?.capaian_kompetensi,
          kkm: snapshot.gradingConfig.kkm,
        });

        recordsToUpdate.push({
          id: `DSK_${s.id}_${mapelId}_${tahunId}_${semesterId}`,
          siswa_id: s.id,
          mapel_id: mapelId,
          kelas_id: kelasId,
          tahun_ajaran_id: tahunId,
          semester_id: semesterId,
          mode_deskripsi: 'otomatis',
          kompetensi_dikuasai: gen.dikuasai,
          kompetensi_perlu_ditingkatkan: gen.perluDitingkatkan,
          deskripsi_lengkap: gen.lengkap,
          diedit_oleh: snapshot.currentUser.email,
        });
      }

      if (recordsToUpdate.length === 0) {
        onNotify(
          'info',
          'Belum Ada Nilai Tersimpan',
          'Isi dan simpan nilai siswa di menu Pengolahan Nilai terlebih dahulu.'
        );
        return;
      }

      await onSaveRecords(SHEET_NAMES.DESKRIPSI_RAPOR, recordsToUpdate);
    } finally {
      setRegenerating(false);
    }
  };

  const handleCopyFromOtherClass = () => {
    if (!copySourceKelasId) return;
    const found = findLingkupMateriForContext(allLmList, {
      mapelId,
      kelasId: copySourceKelasId,
      tahunId,
      semesterId,
    });
    if (!found) {
      onNotify('warning', 'Data Tidak Ditemukan', 'Kelas sumber belum memiliki Lingkup Materi.');
      return;
    }
    setLmValues({
      lm1: found.lm1 || '',
      lm2: found.lm2 || '',
      lm3: found.lm3 || '',
      lm4: found.lm4 || '',
      lm5: found.lm5 || '',
      lm6: found.lm6 || '',
    });
    setDirty(true);
    onNotify(
      'info',
      'Lingkup Materi Disalin',
      'Klik Simpan Lingkup Materi untuk menyimpan ke Google Spreadsheet.'
    );
  };

  const applyPasteLm = () => {
    const rawLines = pasteText
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return;

    const items =
      rawLines.length === 1 && rawLines[0].includes('\t')
        ? rawLines[0].split('\t').map((c) => c.trim())
        : rawLines.map((line) => {
            const parts = line.split('\t').map((c) => c.trim());
            if (parts.length >= 2 && /^(bab\s*\d|lm\s*\d|cp\s*\d|\d+\.?)$/i.test(parts[0])) {
              return parts.slice(1).join(' ').trim();
            }
            return parts[0];
          });

    setLmValues((prev) => ({
      lm1: items[0] !== undefined ? items[0] : prev.lm1,
      lm2: items[1] !== undefined ? items[1] : prev.lm2,
      lm3: items[2] !== undefined ? items[2] : prev.lm3,
      lm4: items[3] !== undefined ? items[3] : prev.lm4,
      lm5: items[4] !== undefined ? items[4] : prev.lm5,
      lm6: items[5] !== undefined ? items[5] : prev.lm6,
    }));
    setDirty(true);
    setPasteModalOpen(false);
    setPasteText('');
    onNotify(
      'info',
      'Lingkup Materi Ditempel',
      `${Math.min(items.length, 6)} bab/materi berhasil diisikan.`
    );
  };

  const simulationPreview = useMemo(() => {
    const activeEntries = LM_FIELDS.filter(
      (f) => lmValues[f.key].trim() !== '' || (cpData?.[f.cpKey] || '').trim() !== ''
    );
    if (activeEntries.length === 0) return null;
    const sampleScores: Record<string, number> = {};
    activeEntries.forEach((f, i) => {
      const scorePool = [94, 88, 72, 68, 91, 76];
      sampleScores[f.nilaiLabel.toLowerCase()] = scorePool[i % scorePool.length];
    });
    return {
      sampleScores,
      result: generateCpBasedDescription({
        namaSiswa: 'Contoh Siswa',
        namaMapel: selectedMapelObj?.nama_mapel || 'Mata Pelajaran',
        nilaiAkhir: 83,
        scores: sampleScores,
        cp: cpData,
        lingkupMateri: lmValues,
        kkm: snapshot.gradingConfig.kkm,
      }),
    };
  }, [lmValues, cpData, selectedMapelObj, snapshot.gradingConfig.kkm]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Input Lingkup Materi (Bab 1 – Bab 6)
            </h2>
            <p className="text-xs text-slate-600">
              Hubungkan setiap <span className="font-semibold">Bab / Lingkup Materi</span> dengan{' '}
              <span className="font-semibold">CP1 = Bab 1 (N1), CP2 = Bab 2 (N2), dst.</span> untuk
              membentuk deskripsi otomatis di Pengolahan Nilai dan Rapor.
            </p>
          </div>
        </div>

        {!isReadOnlyRole && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <ClipboardPaste className="h-4 w-4" />
              Tempel dari Excel
            </button>
            <button
              type="button"
              disabled={regenerating || (filledLmCount === 0 && !cpData)}
              onClick={handleRegenerateClassDescriptions}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${regenerating ? 'animate-spin' : ''}`} />
              Perbarui Deskripsi Rapor Kelas
            </button>
            <button
              type="button"
              disabled={saving || !mapelId || !kelasId}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Lingkup Materi'}
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Tahun Ajaran</label>
          <select
            value={tahunId}
            onChange={(e) => setTahunId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {snapshot.data.DATA_TAHUN_AJARAN.map((t) => (
              <option key={t.id} value={t.id}>
                {t.tahun_ajaran} {t.status_aktif === 'Ya' ? '(Aktif)' : ''}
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
            {filteredSemesters.map((s) => (
              <option key={s.id} value={s.id}>
                Semester {s.nama_semester}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Kelas</label>
          <select
            value={kelasId}
            onChange={(e) => setKelasId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {snapshot.data.DATA_KELAS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500">Mata Pelajaran</label>
          <select
            value={mapelId}
            onChange={(e) => setMapelId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {allowedMapels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nama_mapel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Linkage Info + Copy Helper */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/60 px-5 py-3.5 text-xs text-slate-700">
        <div className="space-y-1">
          <div className="font-semibold text-blue-900">
            Keterhubungan Lingkup Materi dengan CP &amp; Nilai:
          </div>
          <p>
            <strong>Bab 1 ↔ CP 1 (Nilai N1)</strong>, <strong>Bab 2 ↔ CP 2 (Nilai N2)</strong>,
            hingga <strong>Bab 6 ↔ CP 6 (Nilai N6)</strong>. Deskripsi pada Rapor PDF langsung
            diambil dari deskripsi otomatis pada menu <strong>Pengolahan Nilai</strong>.
          </p>
        </div>

        {!isReadOnlyRole && otherClassesWithLm.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={copySourceKelasId}
              onChange={(e) => setCopySourceKelasId(e.target.value)}
              className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">Salin materi dari kelas lain...</option>
              {otherClassesWithLm.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!copySourceKelasId}
              onClick={handleCopyFromOtherClass}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin
            </button>
          </div>
        )}
      </div>

      {/* Bab 1 - Bab 6 Grid linked to CP 1 - CP 6 */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2">
        {LM_FIELDS.map((field) => {
          const linkedCpText = cpData?.[field.cpKey]?.trim() || '';
          return (
            <div
              key={field.key}
              className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 transition-colors focus-within:border-blue-500 focus-within:bg-white"
            >
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={field.key} className="text-sm font-bold text-slate-900">
                  Lingkup Materi {field.babLabel}
                </label>
                <span className="font-mono text-xs font-semibold text-blue-700">
                  {field.cpLabel} · Nilai {field.nilaiLabel}
                </span>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-slate-700">Terhubung ke {field.cpLabel}:</span>{' '}
                {linkedCpText || (
                  <span className="italic text-slate-400">
                    Belum diisi di menu Input CP
                  </span>
                )}
              </p>

              <textarea
                id={field.key}
                rows={2}
                disabled={isReadOnlyRole}
                value={lmValues[field.key]}
                onChange={(e) => {
                  const val = e.target.value;
                  setLmValues((prev) => ({ ...prev, [field.key]: val }));
                  setDirty(true);
                }}
                placeholder={`Contoh: ${field.babLabel}: Judul / Pokok Bahasan Materi`}
                className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
              />
            </div>
          );
        })}
      </div>

      {/* Live Preview */}
      {simulationPreview && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Sparkles className="h-4 w-4 text-blue-700" />
            Simulasi Gabungan Lingkup Materi &amp; CP pada Deskripsi Rapor
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Contoh skor:{' '}
            <span className="font-mono">
              {Object.entries(simulationPreview.sampleScores)
                .map(([k, v]) => `${k.toUpperCase()}=${v}`)
                .join(', ')}
            </span>
          </p>
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-800">
            {simulationPreview.result.lengkap}
          </div>
        </div>
      )}

      {/* Paste Modal */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Tempel Lingkup Materi (Bab 1 – Bab 6)
              </h3>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-600">
              Tempel hingga 6 baris materi (baris 1 untuk Bab 1/CP1, baris 2 untuk Bab 2/CP2, dst.).
            </p>
            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={
                'Bab 1: Bilangan Bulat\nBab 2: Operasi Pecahan\nBab 3: Bangun Datar\nBab 4: Bangun Ruang'
              }
              className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-xs leading-relaxed focus:border-blue-600 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={applyPasteLm}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Terapkan ke Bab 1–6
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
