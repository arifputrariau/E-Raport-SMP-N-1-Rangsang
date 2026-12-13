import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  ListChecks,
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

interface CpInputPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.PENGATURAN | typeof SHEET_NAMES.DESKRIPSI_RAPOR,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const CP_FIELDS = [
  { key: 'cp1' as const, label: 'CP 1', mappedTo: 'N1' },
  { key: 'cp2' as const, label: 'CP 2', mappedTo: 'N2' },
  { key: 'cp3' as const, label: 'CP 3', mappedTo: 'N3' },
  { key: 'cp4' as const, label: 'CP 4', mappedTo: 'N4' },
  { key: 'cp5' as const, label: 'CP 5', mappedTo: 'N5' },
  { key: 'cp6' as const, label: 'CP 6', mappedTo: 'N6' },
];

export const CpInputPage: React.FC<CpInputPageProps> = ({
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

  const [cpValues, setCpValues] = useState({
    cp1: '',
    cp2: '',
    cp3: '',
    cp4: '',
    cp5: '',
    cp6: '',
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

  const allCpList = useMemo(
    () => parseCpMapelList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  const lmData = useMemo(() => {
    const lmList = parseLingkupMateriList(snapshot.data.PENGATURAN);
    return findLingkupMateriForContext(lmList, {
      mapelId,
      kelasId,
      tahunId,
      semesterId,
    });
  }, [snapshot.data.PENGATURAN, mapelId, kelasId, tahunId, semesterId]);

  useEffect(() => {
    if (!mapelId) {
      setCpValues({ cp1: '', cp2: '', cp3: '', cp4: '', cp5: '', cp6: '' });
      setDirty(false);
      return;
    }
    const exact = allCpList.find(
      (c) =>
        c.mapel_id === mapelId &&
        c.kelas_id === kelasId &&
        c.tahun_ajaran_id === tahunId &&
        c.semester_id === semesterId
    );
    if (exact) {
      setCpValues({
        cp1: exact.cp1 || '',
        cp2: exact.cp2 || '',
        cp3: exact.cp3 || '',
        cp4: exact.cp4 || '',
        cp5: exact.cp5 || '',
        cp6: exact.cp6 || '',
      });
    } else {
      setCpValues({ cp1: '', cp2: '', cp3: '', cp4: '', cp5: '', cp6: '' });
    }
    setDirty(false);
  }, [allCpList, mapelId, kelasId, tahunId, semesterId]);

  const otherClassesWithCp = useMemo(() => {
    const classIds = new Set(
      allCpList
        .filter(
          (c) =>
            c.mapel_id === mapelId &&
            c.kelas_id !== kelasId &&
            [c.cp1, c.cp2, c.cp3, c.cp4, c.cp5, c.cp6].some((v) => v.trim() !== '')
        )
        .map((c) => c.kelas_id)
    );
    return snapshot.data.DATA_KELAS.filter((k) => classIds.has(k.id));
  }, [allCpList, mapelId, kelasId, snapshot.data.DATA_KELAS]);

  const selectedMapelObj = snapshot.data.DATA_MAPEL.find((m) => m.id === mapelId);
  const selectedKelasObj = snapshot.data.DATA_KELAS.find((k) => k.id === kelasId);

  const filledCpCount = Object.values(cpValues).filter((v) => v.trim() !== '').length;

  const buildCpPayloadRecord = () => {
    const recordId = `CP_${mapelId}_${kelasId || 'ALL'}_${tahunId || 'ALL'}_${semesterId || 'ALL'}`;
    const payload = {
      id: recordId,
      mapel_id: mapelId,
      kelas_id: kelasId,
      tahun_ajaran_id: tahunId,
      semester_id: semesterId,
      cp1: cpValues.cp1.trim(),
      cp2: cpValues.cp2.trim(),
      cp3: cpValues.cp3.trim(),
      cp4: cpValues.cp4.trim(),
      cp5: cpValues.cp5.trim(),
      cp6: cpValues.cp6.trim(),
    };
    return {
      id: recordId,
      kunci: `${mapelId}|${kelasId}|${tahunId}|${semesterId}`,
      nilai: JSON.stringify(payload),
      kategori: 'CP_MAPEL',
      keterangan: `CP ${selectedMapelObj?.nama_mapel || mapelId} - ${selectedKelasObj?.nama_kelas || 'Semua Kelas'}`,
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
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [buildCpPayloadRecord()]);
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
        await onSaveRecords(SHEET_NAMES.PENGATURAN, [buildCpPayloadRecord()]);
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
      const descMap = new Map(
        snapshot.data.DESKRIPSI_RAPOR.filter(
          (d) =>
            d.mapel_id === mapelId &&
            (!tahunId || d.tahun_ajaran_id === tahunId) &&
            (!semesterId || d.semester_id === semesterId)
        ).map((d) => [d.siswa_id, d])
      );

      const recordsToUpdate: Array<Record<string, unknown>> = [];
      for (const s of students) {
        const existingDesc = descMap.get(s.id);
        if (existingDesc?.mode_deskripsi === 'manual') continue;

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
          cp: cpValues,
          lingkupMateri: lmData,
          fallbackCapaian: selectedMapelObj?.capaian_kompetensi,
          kkm: snapshot.gradingConfig.kkm,
        });

        recordsToUpdate.push({
          id: existingDesc?.id || `DSK_${s.id}_${mapelId}_${tahunId}_${semesterId}`,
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
    const found = findCpForContext(allCpList, {
      mapelId,
      kelasId: copySourceKelasId,
      tahunId,
      semesterId,
    });
    if (!found) {
      onNotify('warning', 'CP Tidak Ditemukan', 'Kelas sumber belum memiliki data CP.');
      return;
    }
    setCpValues({
      cp1: found.cp1 || '',
      cp2: found.cp2 || '',
      cp3: found.cp3 || '',
      cp4: found.cp4 || '',
      cp5: found.cp5 || '',
      cp6: found.cp6 || '',
    });
    setDirty(true);
    onNotify('info', 'CP Disalin', 'Jangan lupa klik Simpan CP untuk menyimpan ke Google Spreadsheet.');
  };

  const applyPasteCp = () => {
    const rawLines = pasteText
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return;

    // Support either 6 rows (1 column) or 1 row with tabs (6 columns)
    const items =
      rawLines.length === 1 && rawLines[0].includes('\t')
        ? rawLines[0].split('\t').map((c) => c.trim())
        : rawLines.map((line) => {
            const parts = line.split('\t').map((c) => c.trim());
            // If user copied 2 columns like "CP1 \t teks CP", take the longer/second column
            if (parts.length >= 2 && /^(cp\s*\d|n\s*\d|\d+\.?)$/i.test(parts[0])) {
              return parts.slice(1).join(' ').trim();
            }
            return parts[0];
          });

    setCpValues((prev) => ({
      cp1: items[0] !== undefined ? items[0] : prev.cp1,
      cp2: items[1] !== undefined ? items[1] : prev.cp2,
      cp3: items[2] !== undefined ? items[2] : prev.cp3,
      cp4: items[3] !== undefined ? items[3] : prev.cp4,
      cp5: items[4] !== undefined ? items[4] : prev.cp5,
      cp6: items[5] !== undefined ? items[5] : prev.cp6,
    }));
    setDirty(true);
    setPasteModalOpen(false);
    setPasteText('');
    onNotify('info', 'CP Ditempel', `${Math.min(items.length, 6)} deskripsi CP berhasil diisikan.`);
  };

  // Live simulation preview using sample 4-score example (N1..N4) or filled CPs
  const simulationPreview = useMemo(() => {
    const activeEntries = CP_FIELDS.filter((f) => cpValues[f.key].trim() !== '');
    if (activeEntries.length === 0) return null;
    const sampleScores: Record<string, number> = {};
    // Assign contrasting scores so user can immediately verify top vs lowest logic
    activeEntries.forEach((f, i) => {
      const scorePool = [94, 88, 72, 68, 91, 76];
      sampleScores[f.mappedTo.toLowerCase()] = scorePool[i % scorePool.length];
    });
    return {
      sampleScores,
      result: generateCpBasedDescription({
        namaSiswa: 'Contoh Siswa',
        namaMapel: selectedMapelObj?.nama_mapel || 'Mata Pelajaran',
        nilaiAkhir: 83,
        scores: sampleScores,
        cp: cpValues,
        lingkupMateri: lmData,
        kkm: snapshot.gradingConfig.kkm,
      }),
    };
  }, [cpValues, lmData, selectedMapelObj, snapshot.gradingConfig.kkm]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <ListChecks className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Input Capaian Pembelajaran (CP 1 – CP 6)
            </h2>
            <p className="text-xs text-slate-600">
              Petakan materi <span className="font-semibold">CP1 = N1, CP2 = N2, ..., CP6 = N6</span>{' '}
              untuk membentuk deskripsi rapor otomatis.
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
              disabled={regenerating || filledCpCount === 0}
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
              {saving ? 'Menyimpan...' : 'Simpan CP'}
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

      {/* Rule Notice & Copy Helper */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-blue-50/60 px-5 py-3.5 text-xs text-slate-700">
        <div className="space-y-1">
          <div className="font-semibold text-blue-900">
            Aturan Pemetaan CP ke Deskripsi Rapor Otomatis:
          </div>
          <p>
            <strong>CP1 = N1</strong>, <strong>CP2 = N2</strong>, ..., <strong>CP6 = N6</strong>.
            Capaian dengan nilai tertinggi masuk ke deskripsi penguasaan materi, dan nilai terendah
            masuk ke deskripsi butuh pendampingan. Jika terisi 4 nilai (N1–N4), sistem mengambil{' '}
            <strong>2 nilai tertinggi</strong> dan <strong>2 nilai terendah</strong>.
          </p>
        </div>

        {!isReadOnlyRole && otherClassesWithCp.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={copySourceKelasId}
              onChange={(e) => setCopySourceKelasId(e.target.value)}
              className="rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="">Salin CP dari kelas lain...</option>
              {otherClassesWithCp.map((k) => (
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

      {/* CP 1 - CP 6 Form Grid */}
      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-2">
        {CP_FIELDS.map((field) => (
          <div
            key={field.key}
            className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 transition-colors focus-within:border-blue-500 focus-within:bg-white"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={field.key}
                className="text-sm font-bold text-slate-900"
              >
                {field.label}
              </label>
              <span className="font-mono text-xs font-semibold text-blue-700">
                Terhubung ke Nilai {field.mappedTo}
              </span>
            </div>
            <textarea
              id={field.key}
              rows={3}
              disabled={isReadOnlyRole}
              value={cpValues[field.key]}
              onChange={(e) => {
                const val = e.target.value;
                setCpValues((prev) => ({ ...prev, [field.key]: val }));
                setDirty(true);
              }}
              placeholder={`Contoh: memahami konsep dan menyelesaikan soal materi ${field.label} (untuk ${field.mappedTo})`}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm leading-relaxed text-slate-800 focus:border-blue-600 focus:outline-none disabled:bg-slate-100"
            />
          </div>
        ))}
      </div>

      {/* Live Preview */}
      {simulationPreview && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Sparkles className="h-4 w-4 text-blue-700" />
            Simulasi Hasil Deskripsi Rapor ({filledCpCount} CP Terisi)
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Simulasi menggunakan contoh skor:{' '}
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

      {/* Paste CP Modal */}
      {pasteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Tempel Daftar CP 1 – CP 6 dari Excel / Dokumen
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
              Tempel hingga 6 baris teks CP secara berurutan (baris 1 untuk CP1/N1, baris 2 untuk
              CP2/N2, dst.).
            </p>
            <textarea
              rows={7}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={
                'memahami operasi hitung bilangan bulat\nmenyelesaikan masalah pecahan dan desimal\nmenganalisis bangun datar dan keliling\nmenghitung luas dan volume bangun ruang'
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
                onClick={applyPasteCp}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Terapkan ke CP 1–6
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
