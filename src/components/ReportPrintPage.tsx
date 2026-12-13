import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Printer,
  Save,
  Table2,
  Trash2,
  UserCheck,
  UserMinus,
} from 'lucide-react';
import {
  SHEET_NAMES,
  findCpForContext,
  findLingkupMateriForContext,
  generateCpBasedDescription,
  parseCpMapelList,
  parseLingkupMateriList,
  parseNilaiProyekList,
  parseProyekList,
  type DeskripsiRaporRecord,
  type SheetName,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import { exportRowsToExcel } from '../lib/excelUtils';
import {
  generateBiodataSiswaPdf,
  generateBukuIndukPdf,
  generateKokurikulerPdf,
  generateLegerPdf,
  generateMutasiPdf,
  generateReportPdf,
  generateSampulRaporPdf,
  generateSertifikatPdf,
  type BukuIndukStudentBundle,
  type KokurikulerReportBundle,
  type StudentReportBundle,
} from '../lib/pdfGenerator';
import {
  PRINT_DOC_OPTIONS,
  buildLegerBundle,
  parseMutasiRecords,
  parsePrestasiRecords,
  type MutasiRecord,
  type PrestasiRecord,
  type PrintDocType,
} from './print/PrintDocTypes';
import {
  BiodataSiswaPreview,
  BukuIndukPreview,
  KokurikulerPreview,
  LegerPreview,
  MutasiPreview,
  SampulRaporPreview,
  SertifikatPrestasiPreview,
} from './print/PrintAdditionalPreviews';
import type { ConfirmDialogState } from './ConfirmModal';

interface ReportPrintPageProps {
  snapshot: WorkspaceSnapshot;
  activeDoc: PrintDocType;
  onChangeDoc: (doc: PrintDocType) => void;
  onSaveRecords: (
    sheetName: SheetName,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords?: (sheetName: SheetName, ids: string[]) => Promise<void>;
  onOpenConfirm?: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const DOC_ICONS: Record<PrintDocType, React.FC<{ className?: string }>> = {
  sampul: BookOpen,
  biodata: UserCheck,
  rapor: FileText,
  kokurikuler: FolderKanban,
  leger: Table2,
  mutasi: UserMinus,
  sertifikat: Award,
  'buku-induk': BookMarked,
};

export const ReportPrintPage: React.FC<ReportPrintPageProps> = ({
  snapshot,
  activeDoc,
  onChangeDoc,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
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

  const [tahunId, setTahunId] = useState(
    snapshot.activeTahunAjaranId || snapshot.data.DATA_TAHUN_AJARAN[0]?.id || ''
  );
  const [semesterId, setSemesterId] = useState(
    snapshot.activeSemesterId || snapshot.data.DATA_SEMESTER[0]?.id || ''
  );
  const [kelasId, setKelasId] = useState(allowedClasses[0]?.id || 'ALL_CLASSES');
  const [selectedSiswaId, setSelectedSiswaId] = useState('ALL');

  // Buku Induk Mode
  const [bukuIndukMode, setBukuIndukMode] = useState<'individu' | 'daftar'>('individu');

  // Saved Mutasi & Prestasi from PENGATURAN
  const savedMutasiList = useMemo(
    () => parseMutasiRecords(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );
  const savedPrestasiList = useMemo(
    () => parsePrestasiRecords(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  // Mutasi Form State
  const mutasiStudents = useMemo(() => {
    if (kelasId === 'ALL_CLASSES') return snapshot.data.DATA_SISWA;
    return snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === kelasId);
  }, [snapshot.data.DATA_SISWA, kelasId]);

  const [mutasiSiswaId, setMutasiSiswaId] = useState<string>('');
  const [includeMutasiRekap, setIncludeMutasiRekap] = useState(true);
  const [savingMutasi, setSavingMutasi] = useState(false);
  const [mutasiForm, setMutasiForm] = useState<MutasiRecord>({
    id: '',
    siswa_id: '',
    jenis_mutasi: 'Mutasi Keluar',
    nomor_surat: '',
    tanggal_mutasi: new Date().toISOString().slice(0, 10),
    sekolah_asal_tujuan: '',
    kelas_ditinggalkan_diterima: '',
    alasan_pindah: 'Mengikuti kepindahan orang tua / wali',
    catatan: '',
  });

  // Sertifikat Prestasi Form State
  const [prestasiSiswaId, setPrestasiSiswaId] = useState<string>('');
  const [savingPrestasi, setSavingPrestasi] = useState(false);
  const [prestasiForm, setPrestasiForm] = useState<PrestasiRecord>({
    id: '',
    siswa_id: '',
    nomor_sertifikat: '',
    judul_prestasi: 'Olimpiade Sains / Akademik',
    peringkat: 'Juara 1',
    tingkat: 'Sekolah',
    penyelenggara: snapshot.data.IDENTITAS_SEKOLAH[0]?.nama_sekolah || '',
    tanggal_sertifikat: new Date().toISOString().slice(0, 10),
    nama_pembina: '',
    keterangan: 'Diberikan atas dedikasi, disiplin, dan prestasi gemilang yang diraih.',
  });

  // Ensure default student selection for single-student forms (Mutasi & Sertifikat)
  useEffect(() => {
    const preferred =
      mutasiStudents.find((s) => /mutasi|pindah|keluar/i.test(s.status_siswa || '')) ||
      mutasiStudents[0];
    if (!mutasiSiswaId && preferred) {
      setMutasiSiswaId(preferred.id);
    }
    if (!prestasiSiswaId && mutasiStudents[0]) {
      setPrestasiSiswaId(mutasiStudents[0].id);
    }
  }, [mutasiStudents, mutasiSiswaId, prestasiSiswaId]);

  // Sync Mutasi form when selected student changes
  useEffect(() => {
    if (!mutasiSiswaId) return;
    const existing = savedMutasiList.find((m) => m.siswa_id === mutasiSiswaId);
    const siswaObj = snapshot.data.DATA_SISWA.find((s) => s.id === mutasiSiswaId);
    const kelasObjLocal = snapshot.data.DATA_KELAS.find((k) => k.id === siswaObj?.kelas_id);
    if (existing) {
      setMutasiForm(existing);
    } else {
      setMutasiForm((prev) => ({
        ...prev,
        id: `MTS_${mutasiSiswaId}`,
        siswa_id: mutasiSiswaId,
        kelas_ditinggalkan_diterima: kelasObjLocal?.nama_kelas || '',
      }));
    }
  }, [mutasiSiswaId, savedMutasiList, snapshot.data.DATA_SISWA, snapshot.data.DATA_KELAS]);

  // Sync Prestasi siswa_id
  useEffect(() => {
    if (!prestasiSiswaId) return;
    const siswaObj = snapshot.data.DATA_SISWA.find((s) => s.id === prestasiSiswaId);
    const kelasObjLocal = snapshot.data.DATA_KELAS.find((k) => k.id === siswaObj?.kelas_id);
    const wali = snapshot.data.DATA_GURU.find((g) => g.id === kelasObjLocal?.wali_kelas_id);
    setPrestasiForm((prev) => ({
      ...prev,
      siswa_id: prestasiSiswaId,
      nama_pembina: prev.nama_pembina || wali?.nama_lengkap || '',
    }));
  }, [prestasiSiswaId, snapshot.data.DATA_SISWA, snapshot.data.DATA_KELAS, snapshot.data.DATA_GURU]);

  const sekolah = snapshot.data.IDENTITAS_SEKOLAH[0];
  const activeKelasId =
    kelasId === 'ALL_CLASSES' ? allowedClasses[0]?.id || '' : kelasId;
  const kelasObj = snapshot.data.DATA_KELAS.find((k) => k.id === activeKelasId);
  const waliObj = snapshot.data.DATA_GURU.find((g) => g.id === kelasObj?.wali_kelas_id);
  const tahunObj = snapshot.data.DATA_TAHUN_AJARAN.find((t) => t.id === tahunId);
  const semObj = snapshot.data.DATA_SEMESTER.find((s) => s.id === semesterId);

  const kelasMap = useMemo(
    () => new Map(snapshot.data.DATA_KELAS.map((k) => [k.id, k.nama_kelas])),
    [snapshot.data.DATA_KELAS]
  );

  const studentsInScope = useMemo(() => {
    if (kelasId === 'ALL_CLASSES' && (activeDoc === 'buku-induk' || activeDoc === 'mutasi')) {
      return snapshot.data.DATA_SISWA;
    }
    return snapshot.data.DATA_SISWA.filter((s) => s.kelas_id === activeKelasId);
  }, [snapshot.data.DATA_SISWA, kelasId, activeKelasId, activeDoc]);

  const cpMapelList = useMemo(
    () => parseCpMapelList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );
  const lingkupMateriList = useMemo(
    () => parseLingkupMateriList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );
  const allProyekList = useMemo(
    () => parseProyekList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );
  const allNilaiProyekList = useMemo(
    () => parseNilaiProyekList(snapshot.data.PENGATURAN),
    [snapshot.data.PENGATURAN]
  );

  const bundles = useMemo<StudentReportBundle[]>(() => {
    const targets =
      selectedSiswaId === 'ALL'
        ? studentsInScope
        : studentsInScope.filter((s) => s.id === selectedSiswaId);

    return targets.map((siswa) => {
      const kObj = snapshot.data.DATA_KELAS.find((k) => k.id === siswa.kelas_id) || kelasObj;
      const wObj = snapshot.data.DATA_GURU.find((g) => g.id === kObj?.wali_kelas_id) || waliObj;
      const nilaiList = snapshot.data.DATA_NILAI.filter(
        (n) =>
          n.siswa_id === siswa.id &&
          (!tahunId || n.tahun_ajaran_id === tahunId) &&
          (!semesterId || n.semester_id === semesterId)
      );
      const rawDeskripsiList = snapshot.data.DESKRIPSI_RAPOR.filter(
        (d) =>
          d.siswa_id === siswa.id &&
          (!tahunId || d.tahun_ajaran_id === tahunId) &&
          (!semesterId || d.semester_id === semesterId)
      );

      // Enrich automatic descriptions from Lingkup Materi + CP + NILAI_FORMATIF when empty/missing
      const deskripsiByMapel = new Map<string, DeskripsiRaporRecord>(
        rawDeskripsiList.map((d) => [d.mapel_id, d])
      );
      for (const n of nilaiList) {
        const existing = deskripsiByMapel.get(n.mapel_id);
        const mObj = snapshot.data.DATA_MAPEL.find((m) => m.id === n.mapel_id);
        const nf = snapshot.data.NILAI_FORMATIF.find(
          (f) =>
            f.siswa_id === siswa.id &&
            f.mapel_id === n.mapel_id &&
            (!tahunId || f.tahun_ajaran_id === tahunId) &&
            (!semesterId || f.semester_id === semesterId)
        );
        const hasFormatifScores = Boolean(
          nf && (nf.tp1 || nf.tp2 || nf.tp3 || nf.tp4 || nf.n5 || nf.n6)
        );
        if (existing && existing.deskripsi_lengkap?.trim() && !hasFormatifScores) continue;

        const cpData = findCpForContext(cpMapelList, {
          mapelId: n.mapel_id,
          kelasId: kObj?.id || siswa.kelas_id,
          tahunId,
          semesterId,
        });
        const lmData = findLingkupMateriForContext(lingkupMateriList, {
          mapelId: n.mapel_id,
          kelasId: kObj?.id || siswa.kelas_id,
          tahunId,
          semesterId,
        });
        const autoDesc = generateCpBasedDescription({
          namaSiswa: siswa.nama_lengkap,
          namaMapel: mObj?.nama_mapel || n.mapel_id,
          nilaiAkhir: Number(n.nilai_akhir || 0),
          scores: {
            n1: nf?.tp1,
            n2: nf?.tp2,
            n3: nf?.tp3,
            n4: nf?.tp4,
            n5: nf?.n5,
            n6: nf?.n6,
          },
          cp: cpData,
          lingkupMateri: lmData,
          fallbackCapaian: mObj?.capaian_kompetensi,
          kkm: snapshot.gradingConfig.kkm,
        });
        deskripsiByMapel.set(n.mapel_id, {
          id: existing?.id || `AUTO_${siswa.id}_${n.mapel_id}`,
          version: existing?.version || '1',
          updated_at: existing?.updated_at || '',
          siswa_id: siswa.id,
          mapel_id: n.mapel_id,
          kelas_id: kObj?.id || siswa.kelas_id,
          tahun_ajaran_id: tahunId,
          semester_id: semesterId,
          mode_deskripsi: 'otomatis',
          kompetensi_dikuasai: autoDesc.dikuasai,
          kompetensi_perlu_ditingkatkan: autoDesc.perluDitingkatkan,
          deskripsi_lengkap: autoDesc.lengkap,
          diedit_oleh: 'Sistem Otomatis',
        });
      }

      const absensi = snapshot.data.DATA_ABSENSI.find(
        (a) =>
          a.siswa_id === siswa.id &&
          (!tahunId || a.tahun_ajaran_id === tahunId) &&
          (!semesterId || a.semester_id === semesterId)
      );
      const ekskulList = snapshot.data.DATA_EKSTRAKURIKULER.filter(
        (e) =>
          e.siswa_id === siswa.id &&
          (!tahunId || e.tahun_ajaran_id === tahunId) &&
          (!semesterId || e.semester_id === semesterId)
      );
      const catatan = snapshot.data.CATATAN_WALI_KELAS.find(
        (c) =>
          c.siswa_id === siswa.id &&
          (!tahunId || c.tahun_ajaran_id === tahunId) &&
          (!semesterId || c.semester_id === semesterId)
      );

      return {
        sekolah,
        siswa,
        kelas: kObj,
        waliKelas: wObj,
        tahunAjaran: tahunObj,
        semester: semObj,
        mapelList: snapshot.data.DATA_MAPEL,
        nilaiList,
        deskripsiList: Array.from(deskripsiByMapel.values()),
        absensi,
        ekskulList,
        catatan,
      };
    });
  }, [
    studentsInScope,
    selectedSiswaId,
    snapshot.data,
    snapshot.gradingConfig.kkm,
    cpMapelList,
    lingkupMateriList,
    sekolah,
    kelasObj,
    waliObj,
    tahunObj,
    semObj,
    tahunId,
    semesterId,
  ]);

  const kokurikulerBundles = useMemo<KokurikulerReportBundle[]>(() => {
    const targets =
      selectedSiswaId === 'ALL'
        ? studentsInScope
        : studentsInScope.filter((s) => s.id === selectedSiswaId);

    return targets.map((siswa) => {
      const kObj = snapshot.data.DATA_KELAS.find((k) => k.id === siswa.kelas_id) || kelasObj;
      const wObj = snapshot.data.DATA_GURU.find((g) => g.id === kObj?.wali_kelas_id) || waliObj;
      const targetKelasId = kObj?.id || siswa.kelas_id || activeKelasId;
      const proyekList = allProyekList.filter(
        (p) =>
          p.kelas_id === targetKelasId &&
          (!tahunId || p.tahun_ajaran_id === tahunId) &&
          (!semesterId || p.semester_id === semesterId)
      );
      const nilaiProyekList = allNilaiProyekList.filter((n) => n.siswa_id === siswa.id);

      return {
        sekolah,
        siswa,
        kelas: kObj,
        waliKelas: wObj,
        tahunAjaran: tahunObj,
        semester: semObj,
        proyekList,
        nilaiProyekList,
      };
    });
  }, [
    studentsInScope,
    selectedSiswaId,
    snapshot.data.DATA_KELAS,
    snapshot.data.DATA_GURU,
    allProyekList,
    allNilaiProyekList,
    sekolah,
    kelasObj,
    waliObj,
    tahunObj,
    semObj,
    activeKelasId,
    tahunId,
    semesterId,
  ]);

  const legerBundle = useMemo(
    () =>
      buildLegerBundle({
        snapshot,
        kelasId: activeKelasId,
        tahunId,
        semesterId,
      }),
    [snapshot, activeKelasId, tahunId, semesterId]
  );

  const bukuIndukBundles = useMemo<BukuIndukStudentBundle[]>(() => {
    const targets =
      selectedSiswaId === 'ALL'
        ? studentsInScope
        : studentsInScope.filter((s) => s.id === selectedSiswaId);

    const mutasiMap = new Map(savedMutasiList.map((m) => [m.siswa_id, m]));
    return targets.map((siswa) => ({
      sekolah,
      siswa,
      kelas: snapshot.data.DATA_KELAS.find((k) => k.id === siswa.kelas_id),
      tahunAjaranList: snapshot.data.DATA_TAHUN_AJARAN,
      semesterList: snapshot.data.DATA_SEMESTER,
      mapelList: snapshot.data.DATA_MAPEL,
      nilaiList: snapshot.data.DATA_NILAI.filter((n) => n.siswa_id === siswa.id),
      absensiList: snapshot.data.DATA_ABSENSI.filter((a) => a.siswa_id === siswa.id),
      ekskulList: snapshot.data.DATA_EKSTRAKURIKULER.filter((e) => e.siswa_id === siswa.id),
      catatanList: snapshot.data.CATATAN_WALI_KELAS.filter((c) => c.siswa_id === siswa.id),
      mutasi: mutasiMap.get(siswa.id),
    }));
  }, [studentsInScope, selectedSiswaId, savedMutasiList, sekolah, snapshot.data]);

  const allMutasiRekap = useMemo(() => {
    const mutasiBySiswa = new Map(savedMutasiList.map((m) => [m.siswa_id, m]));
    const rows: Array<{ siswa?: typeof snapshot.data.DATA_SISWA[number]; kelasName: string; mutasi?: MutasiRecord }> = [];
    const seen = new Set<string>();

    for (const m of savedMutasiList) {
      const s = snapshot.data.DATA_SISWA.find((x) => x.id === m.siswa_id);
      seen.add(m.siswa_id);
      rows.push({
        siswa: s,
        kelasName: s ? kelasMap.get(s.kelas_id) || '-' : '-',
        mutasi: m,
      });
    }
    for (const s of snapshot.data.DATA_SISWA) {
      if (!seen.has(s.id) && /mutasi|pindah|keluar/i.test(s.status_siswa || '')) {
        rows.push({
          siswa: s,
          kelasName: kelasMap.get(s.kelas_id) || '-',
          mutasi: mutasiBySiswa.get(s.id),
        });
      }
    }
    return rows;
  }, [savedMutasiList, snapshot.data.DATA_SISWA, kelasMap]);

  const recordPrintCompletion = async (targetBundles: StudentReportBundle[]) => {
    const now = new Date().toISOString();
    const records = targetBundles.map((b) => {
      const scores = b.nilaiList.map((n) => Number(n.nilai_akhir)).filter((v) => !Number.isNaN(v));
      const avg =
        scores.length > 0
          ? (scores.reduce((a, c) => a + c, 0) / scores.length).toFixed(2)
          : '0';
      return {
        id: `RPR_${b.siswa.id}_${tahunId}_${semesterId}`,
        siswa_id: b.siswa.id,
        kelas_id: b.kelas?.id || activeKelasId,
        tahun_ajaran_id: tahunId,
        semester_id: semesterId,
        status_rapor: 'Selesai',
        jumlah_mapel_dinilai: String(b.nilaiList.length),
        rata_rata_nilai: avg,
        tanggal_cetak: now,
        dicetak_oleh: snapshot.currentUser.email,
      };
    });

    if (records.length > 0) {
      await onSaveRecords(SHEET_NAMES.DATA_RAPOR, records);
    }
  };

  const handleSaveMutasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mutasiSiswaId) {
      onNotify('warning', 'Pilih Siswa', 'Pilih siswa terlebih dahulu sebelum menyimpan mutasi.');
      return;
    }
    setSavingMutasi(true);
    try {
      const recId = mutasiForm.id || `MTS_${mutasiSiswaId}`;
      const payload: MutasiRecord = { ...mutasiForm, id: recId, siswa_id: mutasiSiswaId };
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [
        {
          id: recId,
          kunci: mutasiSiswaId,
          nilai: JSON.stringify(payload),
          kategori: 'MUTASI_SISWA',
          keterangan: `Data ${payload.jenis_mutasi} - ${payload.sekolah_asal_tujuan || '-'}`,
        },
      ]);
    } catch {
      // handled by App.tsx toast
    } finally {
      setSavingMutasi(false);
    }
  };

  const handleSavePrestasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prestasiSiswaId || !prestasiForm.judul_prestasi.trim()) {
      onNotify('warning', 'Validasi', 'Pilih siswa dan isi judul prestasi terlebih dahulu.');
      return;
    }
    setSavingPrestasi(true);
    try {
      const recId =
        prestasiForm.id || `PRS_${prestasiSiswaId}_${Date.now().toString(36).toUpperCase()}`;
      const payload: PrestasiRecord = { ...prestasiForm, id: recId, siswa_id: prestasiSiswaId };
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [
        {
          id: recId,
          kunci: prestasiSiswaId,
          nilai: JSON.stringify(payload),
          kategori: 'PRESTASI_SISWA',
          keterangan: `${payload.peringkat} - ${payload.judul_prestasi}`,
        },
      ]);
      setPrestasiForm(payload);
    } catch {
      // handled by App.tsx toast
    } finally {
      setSavingPrestasi(false);
    }
  };

  const handleDeletePrestasi = (rec: PrestasiRecord) => {
    if (!onDeleteRecords || !onOpenConfirm) return;
    onOpenConfirm({
      open: true,
      title: 'Hapus Data Prestasi?',
      description: `Sertifikat "${rec.judul_prestasi}" akan dihapus dari Google Spreadsheet.`,
      confirmLabel: 'Hapus Prestasi',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await onDeleteRecords(SHEET_NAMES.PENGATURAN, [rec.id]);
          if (prestasiForm.id === rec.id) {
            setPrestasiForm((p) => ({ ...p, id: '' }));
          }
        } catch {
          // handled by App.tsx
        }
      },
    });
  };

  const handleApplyEkskulToPrestasi = (ekskulId: string) => {
    const ex = snapshot.data.DATA_EKSTRAKURIKULER.find((item) => item.id === ekskulId);
    if (!ex) return;
    setPrestasiSiswaId(ex.siswa_id);
    setPrestasiForm((prev) => ({
      ...prev,
      id: '',
      siswa_id: ex.siswa_id,
      judul_prestasi: `Kegiatan Ekstrakurikuler ${ex.nama_kegiatan}`,
      peringkat: `Predikat ${ex.predikat || 'Baik'}`,
      nama_pembina: ex.nama_pembina || prev.nama_pembina,
      keterangan: ex.deskripsi_kegiatan || ex.catatan_perkembangan || prev.keterangan,
    }));
  };

  const handleDownloadPdf = async () => {
    if (activeDoc === 'sampul') {
      if (bundles.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Pilih kelas yang memiliki siswa terlebih dahulu.');
        return;
      }
      const file =
        bundles.length === 1
          ? `Sampul-Rapor-${bundles[0].siswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`
          : `Sampul-Rapor-Kelas-${(kelasObj?.nama_kelas || 'Semua').replace(/\s+/g, '_')}.pdf`;
      generateSampulRaporPdf(bundles, file);
      onNotify('success', 'PDF Sampul Rapor Dihasilkan', `Berhasil mengunduh ${file}`);
      return;
    }

    if (activeDoc === 'biodata') {
      if (bundles.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Pilih kelas yang memiliki siswa terlebih dahulu.');
        return;
      }
      const file =
        bundles.length === 1
          ? `Biodata-${bundles[0].siswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`
          : `Biodata-Kelas-${(kelasObj?.nama_kelas || 'Semua').replace(/\s+/g, '_')}.pdf`;
      generateBiodataSiswaPdf(bundles, file);
      onNotify('success', 'PDF Biodata Siswa Dihasilkan', `Berhasil mengunduh ${file}`);
      return;
    }

    if (activeDoc === 'rapor') {
      if (bundles.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Pilih kelas yang memiliki siswa terlebih dahulu.');
        return;
      }
      const label =
        bundles.length === 1
          ? `Rapor-${bundles[0].siswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`
          : `Rapor-Kelas-${(kelasObj?.nama_kelas || 'All').replace(/\s+/g, '_')}.pdf`;
      generateReportPdf(bundles, label);
      await recordPrintCompletion(bundles);
      onNotify('success', 'PDF Rapor Dihasilkan', `Berhasil mengunduh ${label}`);
      return;
    }

    if (activeDoc === 'kokurikuler') {
      if (kokurikulerBundles.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Pilih kelas yang memiliki siswa terlebih dahulu.');
        return;
      }
      const label =
        kokurikulerBundles.length === 1
          ? `Rapor-Kokurikuler-${kokurikulerBundles[0].siswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`
          : `Rapor-Kokurikuler-Kelas-${(kelasObj?.nama_kelas || 'All').replace(/\s+/g, '_')}.pdf`;
      generateKokurikulerPdf(kokurikulerBundles, label);
      onNotify('success', 'PDF Rapor Kokurikuler Dihasilkan', `Berhasil mengunduh ${label}`);
      return;
    }

    if (activeDoc === 'leger') {
      if (legerBundle.rows.length === 0) {
        onNotify('warning', 'Kelas Kosong', 'Belum ada siswa di kelas ini untuk dicetak legernya.');
        return;
      }
      const file = `Leger-Nilai-${(kelasObj?.nama_kelas || 'Kelas').replace(/\s+/g, '_')}.pdf`;
      generateLegerPdf(legerBundle, file);
      onNotify('success', 'PDF Leger Nilai Dihasilkan', `Berhasil mengunduh ${file}`);
      return;
    }

    if (activeDoc === 'mutasi') {
      const targetSiswa = snapshot.data.DATA_SISWA.find((s) => s.id === mutasiSiswaId);
      const targetKelas = snapshot.data.DATA_KELAS.find((k) => k.id === targetSiswa?.kelas_id);
      const file = `Mutasi-${(targetSiswa?.nama_lengkap || 'Siswa').replace(/\s+/g, '_')}.pdf`;
      generateMutasiPdf({
        sekolah,
        siswa: targetSiswa,
        kelas: targetKelas,
        mutasiForm,
        allMutasiList: allMutasiRekap,
        includeRekap: includeMutasiRekap,
        fileName: file,
      });
      onNotify('success', 'PDF Data Mutasi Dihasilkan', `Berhasil mengunduh ${file}`);
      return;
    }

    if (activeDoc === 'sertifikat') {
      const targetSiswa = snapshot.data.DATA_SISWA.find((s) => s.id === prestasiSiswaId);
      const targetKelas = snapshot.data.DATA_KELAS.find((k) => k.id === targetSiswa?.kelas_id);
      if (!targetSiswa) {
        onNotify('warning', 'Pilih Siswa', 'Pilih siswa penerima sertifikat prestasi terlebih dahulu.');
        return;
      }
      const file = `Sertifikat-Prestasi-${targetSiswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`;
      generateSertifikatPdf({
        sekolah,
        siswa: targetSiswa,
        kelas: targetKelas,
        prestasi: prestasiForm,
        fileName: file,
      });
      onNotify('success', 'PDF Sertifikat Prestasi Dihasilkan', `Berhasil mengunduh ${file}`);
      return;
    }

    if (activeDoc === 'buku-induk') {
      const allStudentsForRegister = studentsInScope
        .slice()
        .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'))
        .map((s) => ({
          siswa: s,
          kelasName: kelasMap.get(s.kelas_id) || '-',
        }));

      if (bukuIndukMode === 'individu' && bukuIndukBundles.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Pilih siswa atau kelas terlebih dahulu.');
        return;
      }
      if (bukuIndukMode === 'daftar' && allStudentsForRegister.length === 0) {
        onNotify('warning', 'Tidak Ada Siswa', 'Belum ada siswa pada cakupan yang dipilih.');
        return;
      }

      const filterLabel =
        kelasId === 'ALL_CLASSES' ? 'Semua Kelas' : `Kelas ${kelasObj?.nama_kelas || '-'}`;
      const file =
        bukuIndukMode === 'daftar'
          ? `Buku-Induk-Daftar-${filterLabel.replace(/\s+/g, '_')}.pdf`
          : bukuIndukBundles.length === 1
          ? `Buku-Induk-${bukuIndukBundles[0].siswa.nama_lengkap.replace(/\s+/g, '_')}.pdf`
          : `Buku-Induk-Kelas-${(kelasObj?.nama_kelas || 'Semua').replace(/\s+/g, '_')}.pdf`;

      generateBukuIndukPdf({
        mode: bukuIndukMode,
        sekolah,
        studentBundles: bukuIndukBundles,
        allStudents: allStudentsForRegister,
        filterLabel,
        fileName: file,
      });
      onNotify('success', 'PDF Buku Induk Dihasilkan', `Berhasil mengunduh ${file}`);
    }
  };

  const handleBrowserPrint = async () => {
    if (activeDoc === 'rapor' && bundles.length > 0) {
      await recordPrintCompletion(bundles);
    }
    window.print();
  };

  const handleExportLegerExcel = () => {
    if (legerBundle.rows.length === 0) {
      onNotify('warning', 'Kelas Kosong', 'Belum ada data siswa di kelas ini.');
      return;
    }
    const rows = legerBundle.rows.map((r, i) => {
      const obj: Record<string, unknown> = {
        No: i + 1,
        NIS: r.siswa.nis,
        NISN: r.siswa.nisn,
        Nama_Siswa: r.siswa.nama_lengkap,
        JK: r.siswa.jenis_kelamin,
      };
      for (const m of legerBundle.mapelList) {
        obj[m.kode_mapel || m.nama_mapel] = r.scoresByMapel[m.id] || '';
      }
      obj.Jumlah_Nilai = r.totalNilai;
      obj.Rata_Rata = r.rataRata;
      obj.Peringkat = r.peringkat || '';
      obj.Sakit = r.sakit;
      obj.Izin = r.izin;
      obj.Alpa = r.tanpaKeterangan;
      obj.Keputusan = r.keputusan;
      return obj;
    });
    exportRowsToExcel(
      rows,
      `Leger ${kelasObj?.nama_kelas || ''}`,
      `Leger-Nilai-${(kelasObj?.nama_kelas || 'Kelas').replace(/\s+/g, '_')}.xlsx`
    );
    onNotify('success', 'Leger Diekspor', 'File Excel Leger Nilai berhasil diunduh.');
  };

  const handleExportBukuIndukExcel = () => {
    if (studentsInScope.length === 0) {
      onNotify('warning', 'Tidak Ada Siswa', 'Belum ada data siswa untuk diekspor.');
      return;
    }
    const rows = studentsInScope.map((s, i) => ({
      No: i + 1,
      NIS: s.nis,
      NISN: s.nisn,
      Nama_Lengkap: s.nama_lengkap,
      JK: s.jenis_kelamin,
      Tempat_Lahir: s.tempat_lahir,
      Tanggal_Lahir: s.tanggal_lahir,
      Agama: s.agama,
      Nama_Orang_Tua: s.nama_orang_tua,
      No_Telp_Ortu: s.no_telepon_orang_tua,
      Alamat: s.alamat,
      Kelas: kelasMap.get(s.kelas_id) || '-',
      Tahun_Masuk: s.tahun_masuk,
      Status: s.status_siswa,
    }));
    exportRowsToExcel(rows, 'Buku Induk Siswa', 'Buku-Induk-Siswa.xlsx');
    onNotify('success', 'Buku Induk Diekspor', 'File Excel Buku Induk Siswa berhasil diunduh.');
  };

  const activeMeta = PRINT_DOC_OPTIONS.find((d) => d.id === activeDoc) || PRINT_DOC_OPTIONS[0];
  const isLandscapePrint =
    activeDoc === 'leger' ||
    activeDoc === 'sertifikat' ||
    (activeDoc === 'buku-induk' && bukuIndukMode === 'daftar');

  const mutasiSiswaObj = snapshot.data.DATA_SISWA.find((s) => s.id === mutasiSiswaId);
  const mutasiKelasObj = snapshot.data.DATA_KELAS.find((k) => k.id === mutasiSiswaObj?.kelas_id);
  const prestasiSiswaObj = snapshot.data.DATA_SISWA.find((s) => s.id === prestasiSiswaId);
  const prestasiKelasObj = snapshot.data.DATA_KELAS.find((k) => k.id === prestasiSiswaObj?.kelas_id);

  const studentEkskulOptions = useMemo(
    () =>
      snapshot.data.DATA_EKSTRAKURIKULER.filter(
        (e) => !prestasiSiswaId || e.siswa_id === prestasiSiswaId
      ),
    [snapshot.data.DATA_EKSTRAKURIKULER, prestasiSiswaId]
  );

  return (
    <div className="space-y-6">
      {isLandscapePrint && (
        <style media="print">{`@page { size: A4 landscape; margin: 10mm; }`}</style>
      )}

      {/* Controls Header (Hidden on Print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{activeMeta.label}</h2>
              <p className="text-xs text-slate-600">{activeMeta.description}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeDoc === 'leger' && (
              <button
                type="button"
                disabled={legerBundle.rows.length === 0}
                onClick={handleExportLegerExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                Ekspor Excel
              </button>
            )}
            {activeDoc === 'buku-induk' && (
              <button
                type="button"
                disabled={studentsInScope.length === 0}
                onClick={handleExportBukuIndukExcel}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                Ekspor Excel
              </button>
            )}
            <button
              type="button"
              onClick={handleBrowserPrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-4 w-4" />
              Cetak / Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <FileDown className="h-4 w-4" />
              Unduh PDF
            </button>
          </div>
        </div>

        {/* 7-Document Navigation Switcher */}
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <div className="flex flex-wrap gap-1">
            {PRINT_DOC_OPTIONS.map((opt) => {
              const Icon = DOC_ICONS[opt.id];
              const isActive = activeDoc === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDoc(opt.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Context Filters */}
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
            <label className="block text-[11px] font-semibold text-slate-500">Kelas</label>
            <select
              value={kelasId}
              onChange={(e) => {
                setKelasId(e.target.value);
                setSelectedSiswaId('ALL');
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {(activeDoc === 'buku-induk' || activeDoc === 'mutasi') && (
                <option value="ALL_CLASSES">Semua Kelas</option>
              )}
              {allowedClasses.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.nama_kelas}
                </option>
              ))}
            </select>
          </div>

          {(activeDoc === 'sampul' ||
            activeDoc === 'biodata' ||
            activeDoc === 'rapor' ||
            activeDoc === 'kokurikuler' ||
            (activeDoc === 'buku-induk' && bukuIndukMode === 'individu')) && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">Pilih Siswa</label>
              <select
                value={selectedSiswaId}
                onChange={(e) => setSelectedSiswaId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="ALL">Seluruh Siswa ({studentsInScope.length})</option>
                {studentsInScope.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_lengkap} ({s.nisn || s.nis})
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeDoc === 'buku-induk' && (
            <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setBukuIndukMode('individu')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    bukuIndukMode === 'individu'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Lembar Buku Induk Per Siswa
                </button>
                <button
                  type="button"
                  onClick={() => setBukuIndukMode('daftar')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    bukuIndukMode === 'daftar'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Daftar Induk Sekolah / Kelas (Tabel)
                </button>
              </div>
              <span className="text-xs text-slate-500">
                Menampilkan {studentsInScope.length} peserta didik dengan riwayat nilai &amp; absensi lintas semester.
              </span>
            </div>
          )}
        </div>

        {/* Mutasi Editor Panel */}
        {activeDoc === 'mutasi' && (
          <form
            onSubmit={handleSaveMutasi}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Formulir Keterangan Pindah Sekolah (Mutasi)
                </h3>
                <p className="text-xs text-slate-500">
                  Pilih siswa untuk mencetak surat keterangan pindah dan simpan riwayat mutasi ke Google Spreadsheet.
                </p>
              </div>
              <button
                type="submit"
                disabled={savingMutasi || !mutasiSiswaId}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingMutasi ? 'Menyimpan...' : 'Simpan Riwayat Mutasi'}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Siswa</label>
                <select
                  value={mutasiSiswaId}
                  onChange={(e) => setMutasiSiswaId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {mutasiStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_lengkap} · {s.status_siswa || 'Aktif'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Jenis Mutasi</label>
                <select
                  value={mutasiForm.jenis_mutasi}
                  onChange={(e) =>
                    setMutasiForm((p) => ({
                      ...p,
                      jenis_mutasi: e.target.value as MutasiRecord['jenis_mutasi'],
                    }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="Mutasi Keluar">Mutasi Keluar</option>
                  <option value="Mutasi Masuk">Mutasi Masuk</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Nomor Surat</label>
                <input
                  type="text"
                  placeholder="421.2/102/SKP/2026"
                  value={mutasiForm.nomor_surat}
                  onChange={(e) => setMutasiForm((p) => ({ ...p, nomor_surat: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">Tanggal Mutasi</label>
                <input
                  type="date"
                  value={mutasiForm.tanggal_mutasi}
                  onChange={(e) => setMutasiForm((p) => ({ ...p, tanggal_mutasi: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  {mutasiForm.jenis_mutasi === 'Mutasi Masuk' ? 'Sekolah Asal' : 'Sekolah Tujuan'}
                </label>
                <input
                  type="text"
                  placeholder="Nama sekolah tujuan / asal"
                  value={mutasiForm.sekolah_asal_tujuan}
                  onChange={(e) =>
                    setMutasiForm((p) => ({ ...p, sekolah_asal_tujuan: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500">
                  {mutasiForm.jenis_mutasi === 'Mutasi Masuk'
                    ? 'Diterima di Kelas'
                    : 'Kelas Ditinggalkan'}
                </label>
                <input
                  type="text"
                  value={mutasiForm.kelas_ditinggalkan_diterima}
                  onChange={(e) =>
                    setMutasiForm((p) => ({ ...p, kelas_ditinggalkan_diterima: e.target.value }))
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-500">Alasan Pindah</label>
                <input
                  type="text"
                  value={mutasiForm.alasan_pindah}
                  onChange={(e) => setMutasiForm((p) => ({ ...p, alasan_pindah: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={includeMutasiRekap}
                  onChange={(e) => setIncludeMutasiRekap(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Sertakan halaman Daftar Rekapitulasi Mutasi Siswa ({allMutasiRekap.length} tercatat)
              </label>
            </div>
          </form>
        )}

        {/* Sertifikat Prestasi Editor Panel */}
        {activeDoc === 'sertifikat' && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <form onSubmit={handleSavePrestasi} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Data Sertifikat / Piagam Prestasi Siswa
                  </h3>
                  <p className="text-xs text-slate-500">
                    Isi rincian prestasi secara langsung atau tarik dari catatan ekstrakurikuler, lalu simpan atau cetak PDF.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPrestasiForm((p) => ({
                        ...p,
                        id: '',
                        nomor_sertifikat: '',
                      }))
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Buat Baru
                  </button>
                  <button
                    type="submit"
                    disabled={savingPrestasi || !prestasiSiswaId}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingPrestasi ? 'Menyimpan...' : 'Simpan Prestasi'}
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Siswa Penerima
                  </label>
                  <select
                    value={prestasiSiswaId}
                    onChange={(e) => setPrestasiSiswaId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {mutasiStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama_lengkap} ({s.nisn || s.nis})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Tarik dari Ekstrakurikuler (Opsional)
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) handleApplyEkskulToPrestasi(e.target.value);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="">-- Pilih dari Ekskul Siswa --</option>
                    {studentEkskulOptions.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.nama_kegiatan} ({ex.predikat})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Nomor Sertifikat
                  </label>
                  <input
                    type="text"
                    placeholder="422/015/PIAGAM/2026"
                    value={prestasiForm.nomor_sertifikat}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({ ...p, nomor_sertifikat: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Tanggal Sertifikat
                  </label>
                  <input
                    type="date"
                    value={prestasiForm.tanggal_sertifikat}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({ ...p, tanggal_sertifikat: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Peringkat / Capaian
                  </label>
                  <input
                    type="text"
                    placeholder="Juara 1 / Peringkat Terbaik"
                    value={prestasiForm.peringkat}
                    onChange={(e) => setPrestasiForm((p) => ({ ...p, peringkat: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Nama Prestasi / Lomba
                  </label>
                  <input
                    type="text"
                    value={prestasiForm.judul_prestasi}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({ ...p, judul_prestasi: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">Tingkat</label>
                  <select
                    value={prestasiForm.tingkat}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({
                        ...p,
                        tingkat: e.target.value as PrestasiRecord['tingkat'],
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Sekolah">Sekolah</option>
                    <option value="Kecamatan">Kecamatan</option>
                    <option value="Kabupaten/Kota">Kabupaten/Kota</option>
                    <option value="Provinsi">Provinsi</option>
                    <option value="Nasional">Nasional</option>
                    <option value="Internasional">Internasional</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Penyelenggara
                  </label>
                  <input
                    type="text"
                    value={prestasiForm.penyelenggara}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({ ...p, penyelenggara: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Pembina / Wali Kelas
                  </label>
                  <input
                    type="text"
                    value={prestasiForm.nama_pembina}
                    onChange={(e) =>
                      setPrestasiForm((p) => ({ ...p, nama_pembina: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-500">
                    Keterangan Penghargaan
                  </label>
                  <input
                    type="text"
                    value={prestasiForm.keterangan}
                    onChange={(e) => setPrestasiForm((p) => ({ ...p, keterangan: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </form>

            {savedPrestasiList.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 text-xs font-semibold text-slate-600">
                  Arsip Prestasi Tersimpan ({savedPrestasiList.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedPrestasiList.map((pr) => {
                    const sName =
                      snapshot.data.DATA_SISWA.find((s) => s.id === pr.siswa_id)?.nama_lengkap ||
                      pr.siswa_id;
                    const active = prestasiForm.id === pr.id;
                    return (
                      <div
                        key={pr.id}
                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setPrestasiSiswaId(pr.siswa_id);
                            setPrestasiForm(pr);
                          }}
                          className="text-left font-medium hover:underline"
                        >
                          {sName} · {pr.peringkat} ({pr.judul_prestasi})
                        </button>
                        {onDeleteRecords && onOpenConfirm && (
                          <button
                            type="button"
                            onClick={() => handleDeletePrestasi(pr)}
                            className="text-slate-400 hover:text-red-600"
                            title="Hapus prestasi"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live Preview Workspace */}
      {activeDoc === 'sampul' &&
        (bundles.length > 0 ? (
          <SampulRaporPreview bundles={bundles} />
        ) : (
          <EmptyPrintState message="Pilih kelas yang sudah memiliki daftar siswa untuk melihat pratinjau Sampul Rapor." />
        ))}

      {activeDoc === 'biodata' &&
        (bundles.length > 0 ? (
          <BiodataSiswaPreview bundles={bundles} />
        ) : (
          <EmptyPrintState message="Pilih kelas yang sudah memiliki daftar siswa untuk melihat pratinjau Biodata Siswa." />
        ))}

      {activeDoc === 'rapor' && (
        <div className="space-y-8">
          {bundles.map((b, bIdx) => {
            const nilaiByMapel = new Map(b.nilaiList.map((n) => [n.mapel_id, n]));
            const descByMapel = new Map(b.deskripsiList.map((d) => [d.mapel_id, d]));
            const tempat = b.sekolah?.tempat_terbit_rapor || b.sekolah?.kabupaten_kota || 'Kota';
            const tanggal =
              b.sekolah?.tanggal_terbit_rapor ||
              new Date().toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              });

            return (
              <div
                key={b.siswa.id}
                className={`print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-8 shadow-sm ${
                  bIdx < bundles.length - 1 ? 'print-page-break' : ''
                }`}
              >
                {/* School Header */}
                <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
                  {b.sekolah?.logo_url && (
                    <img
                      src={b.sekolah.logo_url}
                      alt="Logo Sekolah"
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 object-contain"
                    />
                  )}
                  <div className="flex-1 text-center">
                    <h3 className="text-base font-bold tracking-wide text-slate-900 uppercase">
                      Laporan Hasil Belajar Peserta Didik (Rapor)
                    </h3>
                    <p className="text-sm font-bold text-slate-800 uppercase">
                      {b.sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {[
                        b.sekolah?.alamat,
                        b.sekolah?.desa_kelurahan,
                        b.sekolah?.kecamatan,
                        b.sekolah?.kabupaten_kota,
                        b.sekolah?.provinsi,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      {b.sekolah?.npsn ? ` · NPSN: ${b.sekolah.npsn}` : ''}
                    </p>
                  </div>
                </div>

                {/* Student Identity */}
                <div className="mt-5 grid gap-x-8 gap-y-1.5 text-xs sm:grid-cols-2">
                  <div className="flex">
                    <span className="w-32 text-slate-600">Nama Siswa</span>
                    <span className="mr-2">:</span>
                    <span className="font-bold text-slate-900">{b.siswa.nama_lengkap}</span>
                  </div>
                  <div className="flex">
                    <span className="w-32 text-slate-600">Kelas</span>
                    <span className="mr-2">:</span>
                    <span className="font-bold text-slate-900">{b.kelas?.nama_kelas || '-'}</span>
                  </div>
                  <div className="flex">
                    <span className="w-32 text-slate-600">NIS / NISN</span>
                    <span className="mr-2">:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {b.siswa.nis || '-'} / {b.siswa.nisn || '-'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-32 text-slate-600">Semester</span>
                    <span className="mr-2">:</span>
                    <span className="font-semibold text-slate-900">
                      {b.semester?.nama_semester || '-'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-32 text-slate-600">Nama Sekolah</span>
                    <span className="mr-2">:</span>
                    <span className="font-semibold text-slate-900">
                      {b.sekolah?.nama_sekolah || '-'}
                    </span>
                  </div>
                  <div className="flex">
                    <span className="w-32 text-slate-600">Tahun Pelajaran</span>
                    <span className="mr-2">:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {b.tahunAjaran?.tahun_ajaran || '-'}
                    </span>
                  </div>
                </div>

                {/* Grades Table */}
                <div className="mt-5">
                  <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                    A. Nilai &amp; Capaian Kompetensi
                  </h4>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-900">
                        <th className="w-8 border border-slate-400 px-2 py-2 text-center">No</th>
                        <th className="w-44 border border-slate-400 px-2.5 py-2 text-left">
                          Mata Pelajaran
                        </th>
                        <th className="w-20 border border-slate-400 px-2 py-2 text-center">
                          Nilai Akhir
                        </th>
                        <th className="w-16 border border-slate-400 px-2 py-2 text-center">
                          Predikat
                        </th>
                        <th className="border border-slate-400 px-2.5 py-2 text-left">
                          Capaian Kompetensi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {b.mapelList.map((m, idx) => {
                        const n = nilaiByMapel.get(m.id);
                        const d = descByMapel.get(m.id);
                        return (
                          <tr key={m.id}>
                            <td className="border border-slate-400 px-2 py-2 text-center font-mono">
                              {idx + 1}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-2 font-medium text-slate-900">
                              {m.nama_mapel}
                            </td>
                            <td className="border border-slate-400 px-2 py-2 text-center font-mono font-bold tabular-nums">
                              {n?.nilai_akhir || '-'}
                            </td>
                            <td className="border border-slate-400 px-2 py-2 text-center font-bold">
                              {n?.predikat || '-'}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-2 leading-relaxed text-slate-700">
                              {d?.deskripsi_lengkap || '-'}
                            </td>
                          </tr>
                        );
                      })}
                      {b.mapelList.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="border border-slate-400 px-3 py-4 text-center text-slate-500"
                          >
                            Belum ada data mata pelajaran.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Ekstrakurikuler */}
                <div className="mt-5">
                  <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                    B. Kegiatan Ekstrakurikuler
                  </h4>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="w-8 border border-slate-400 px-2 py-1.5 text-center">No</th>
                        <th className="w-44 border border-slate-400 px-2.5 py-1.5 text-left">
                          Kegiatan Ekstrakurikuler
                        </th>
                        <th className="w-24 border border-slate-400 px-2 py-1.5 text-center">
                          Predikat
                        </th>
                        <th className="border border-slate-400 px-2.5 py-1.5 text-left">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {b.ekskulList.length > 0 ? (
                        b.ekskulList.map((e, i) => (
                          <tr key={e.id}>
                            <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                              {i + 1}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5 font-medium">
                              {e.nama_kegiatan}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-center font-semibold">
                              {e.predikat}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5">
                              {e.deskripsi_kegiatan || e.catatan_perkembangan || '-'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-slate-400 px-2.5 py-2 text-center text-slate-500"
                          >
                            Tidak ada kegiatan ekstrakurikuler yang tercatat.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Absensi & Catatan Wali Kelas */}
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                      C. Ketidakhadiran
                    </h4>
                    <table className="w-full border-collapse border border-slate-400 text-xs">
                      <tbody>
                        <tr>
                          <td className="border border-slate-400 px-2.5 py-1.5">Sakit</td>
                          <td className="w-24 border border-slate-400 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {b.absensi?.sakit || '0'} hari
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-400 px-2.5 py-1.5">Izin</td>
                          <td className="border border-slate-400 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {b.absensi?.izin || '0'} hari
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-400 px-2.5 py-1.5">
                            Tanpa Keterangan
                          </td>
                          <td className="border border-slate-400 px-2.5 py-1.5 text-right font-mono tabular-nums">
                            {b.absensi?.tanpa_keterangan || '0'} hari
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                      D. Catatan Wali Kelas
                    </h4>
                    <div className="min-h-[82px] border border-slate-400 p-2.5 text-xs leading-relaxed text-slate-800">
                      <p>{b.catatan?.catatan || '-'}</p>
                      {b.catatan?.keputusan_naik_kelas && (
                        <p className="mt-2 font-semibold text-slate-900">
                          Keputusan: {b.catatan.keputusan_naik_kelas}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Signatures */}
                <div className="mt-8 grid grid-cols-2 gap-8 text-xs">
                  <div>
                    <p>&nbsp;</p>
                    <p>Mengetahui,</p>
                    <p>Orang Tua / Wali,</p>
                    <div className="h-16" />
                    <p className="font-bold">( ........................................ )</p>
                  </div>
                  <div className="pl-8">
                    <p>
                      {tempat}, {tanggal}
                    </p>
                    <p>Wali Kelas,</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {b.waliKelas?.nama_lengkap || '( ........................................ )'}
                    </p>
                    {b.waliKelas?.nip && (
                      <p className="font-mono text-[11px]">NIP. {b.waliKelas.nip}</p>
                    )}
                  </div>
                </div>

                <div className="mt-6 text-center text-xs">
                  <p>Mengetahui,</p>
                  <p>Kepala Sekolah,</p>
                  <div className="h-16" />
                  <p className="font-bold underline">
                    {b.sekolah?.nama_kepala_sekolah || '( ........................................ )'}
                  </p>
                  {b.sekolah?.nip_kepala_sekolah && (
                    <p className="font-mono text-[11px]">NIP. {b.sekolah.nip_kepala_sekolah}</p>
                  )}
                </div>
              </div>
            );
          })}

          {bundles.length === 0 && (
            <EmptyPrintState message="Pilih kelas yang sudah memiliki daftar siswa untuk melihat pratinjau rapor A4." />
          )}
        </div>
      )}

      {activeDoc === 'kokurikuler' &&
        (kokurikulerBundles.length > 0 ? (
          <KokurikulerPreview bundles={kokurikulerBundles} />
        ) : (
          <EmptyPrintState message="Pilih kelas yang sudah memiliki daftar siswa untuk melihat pratinjau Rapor Kokurikuler." />
        ))}

      {activeDoc === 'leger' && <LegerPreview bundle={legerBundle} />}

      {activeDoc === 'mutasi' && (
        <MutasiPreview
          sekolah={sekolah}
          siswa={mutasiSiswaObj}
          kelas={mutasiKelasObj}
          mutasiForm={mutasiForm}
          allMutasiList={allMutasiRekap}
          showRekap={includeMutasiRekap}
        />
      )}

      {activeDoc === 'sertifikat' && (
        <SertifikatPrestasiPreview
          sekolah={sekolah}
          siswa={prestasiSiswaObj}
          kelas={prestasiKelasObj}
          prestasi={prestasiForm}
        />
      )}

      {activeDoc === 'buku-induk' &&
        (studentsInScope.length > 0 ? (
          <BukuIndukPreview
            mode={bukuIndukMode}
            sekolah={sekolah}
            studentBundles={bukuIndukBundles}
            allStudents={studentsInScope
              .slice()
              .sort((a, b) => a.nama_lengkap.localeCompare(b.nama_lengkap, 'id'))
              .map((s) => ({ siswa: s, kelasName: kelasMap.get(s.kelas_id) || '-' }))}
            filterLabel={
              kelasId === 'ALL_CLASSES' ? 'Semua Kelas' : `Kelas ${kelasObj?.nama_kelas || '-'}`
            }
          />
        ) : (
          <EmptyPrintState message="Belum ada data siswa pada kelas/filter yang dipilih untuk Buku Induk Siswa." />
        ))}
    </div>
  );
};

const EmptyPrintState: React.FC<{ message: string }> = ({ message }) => (
  <div className="no-print rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
    <CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" />
    <p className="mt-2">{message}</p>
  </div>
);
