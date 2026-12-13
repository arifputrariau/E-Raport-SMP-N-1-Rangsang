import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  DIMENSI_PROFIL_LULUSAN,
  PREDIKAT_PROYEK_OPTIONS,
  type AbsensiRecord,
  type CatatanWaliKelasRecord,
  type DeskripsiRaporRecord,
  type EkstrakurikulerRecord,
  type GuruRecord,
  type IdentitasSekolahRecord,
  type KelasRecord,
  type MapelRecord,
  type NilaiProyekSiswa,
  type NilaiRecord,
  type ProyekKokurikuler,
  type SemesterRecord,
  type SiswaRecord,
  type TahunAjaranRecord,
} from '../shared/sheetsSchema';
import type {
  LegerBundle,
  MutasiRecord,
  PrestasiRecord,
} from '../components/print/PrintDocTypes';

export interface StudentReportBundle {
  sekolah?: IdentitasSekolahRecord;
  siswa: SiswaRecord;
  kelas?: KelasRecord;
  waliKelas?: GuruRecord;
  tahunAjaran?: TahunAjaranRecord;
  semester?: SemesterRecord;
  mapelList: MapelRecord[];
  nilaiList: NilaiRecord[];
  deskripsiList: DeskripsiRaporRecord[];
  absensi?: AbsensiRecord;
  ekskulList: EkstrakurikulerRecord[];
  catatan?: CatatanWaliKelasRecord;
}

export interface BukuIndukStudentBundle {
  sekolah?: IdentitasSekolahRecord;
  siswa: SiswaRecord;
  kelas?: KelasRecord;
  tahunAjaranList: TahunAjaranRecord[];
  semesterList: SemesterRecord[];
  mapelList: MapelRecord[];
  nilaiList: NilaiRecord[];
  absensiList: AbsensiRecord[];
  ekskulList: EkstrakurikulerRecord[];
  catatanList: CatatanWaliKelasRecord[];
  mutasi?: MutasiRecord;
}

export interface KokurikulerReportBundle {
  sekolah?: IdentitasSekolahRecord;
  siswa: SiswaRecord;
  kelas?: KelasRecord;
  waliKelas?: GuruRecord;
  tahunAjaran?: TahunAjaranRecord;
  semester?: SemesterRecord;
  proyekList: ProyekKokurikuler[];
  nilaiProyekList: NilaiProyekSiswa[];
}

function tryAddLogo(
  doc: jsPDF,
  logoUrl: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number
): boolean {
  if (!logoUrl || !logoUrl.startsWith('data:image/')) return false;
  try {
    const fmt = logoUrl.includes('image/png') ? 'PNG' : 'JPEG';
    doc.addImage(logoUrl, fmt, x, y, w, h);
    return true;
  } catch {
    return false;
  }
}

function formatTanggalIndo(raw?: string): string {
  if (raw && raw.trim()) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
    return raw;
  }
  return new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function buildAlamatSekolah(sek?: IdentitasSekolahRecord): string {
  if (!sek) return '-';
  return (
    [sek.alamat, sek.desa_kelurahan, sek.kecamatan, sek.kabupaten_kota, sek.provinsi, sek.kode_pos]
      .filter(Boolean)
      .join(', ') || '-'
  );
}

/* -------------------------------------------------------------------------- */
/* 1. CETAK SAMPUL RAPOR PDF                                                  */
/* -------------------------------------------------------------------------- */
export function generateSampulRaporPdf(
  bundles: StudentReportBundle[],
  fileName: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const centerX = pageW / 2;

  bundles.forEach((b, idx) => {
    if (idx > 0) doc.addPage();
    const sek = b.sekolah;

    // Bingkai ganda resmi sampul rapor
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(1.0);
    doc.rect(12, 12, pageW - 24, pageH - 24);
    doc.setLineWidth(0.3);
    doc.rect(14.5, 14.5, pageW - 29, pageH - 29);

    let y = 36;

    // Logo sekolah / emblem
    const hasLogo = tryAddLogo(doc, sek?.logo_url, centerX - 18, y, 36, 36);
    if (!hasLogo) {
      doc.setDrawColor(30, 58, 138);
      doc.setLineWidth(0.6);
      doc.circle(centerX, y + 18, 17);
      doc.setLineWidth(0.25);
      doc.circle(centerX, y + 18, 14.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 58, 138);
      doc.text('TUT WURI', centerX, y + 16.5, { align: 'center' });
      doc.text('HANDAYANI', centerX, y + 21.5, { align: 'center' });
    }

    y += 50;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('RAPOR PESERTA DIDIK', centerX, y, { align: 'center' });
    y += 8;
    doc.setFontSize(12);
    doc.text(
      (sek?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(),
      centerX,
      y,
      { align: 'center', maxWidth: pageW - 44 }
    );
    y += 7;
    if (sek?.npsn) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`NPSN: ${sek.npsn}`, centerX, y, { align: 'center' });
    }

    // Kotak Nama Peserta Didik
    y = 148;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('Nama Peserta Didik:', centerX, y, { align: 'center' });
    y += 4;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.roundedRect(32, y, pageW - 64, 15, 2, 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.text((b.siswa.nama_lengkap || '-').toUpperCase(), centerX, y + 10, {
      align: 'center',
      maxWidth: pageW - 72,
    });

    y += 27;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text('NIS / NISN:', centerX, y, { align: 'center' });
    y += 4;
    doc.roundedRect(46, y, pageW - 92, 13, 2, 2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(`${b.siswa.nis || '-'} / ${b.siswa.nisn || '-'}`, centerX, y + 8.5, {
      align: 'center',
    });

    // Footer Kementrian & Alamat Sekolah
    let fy = pageH - 54;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(buildAlamatSekolah(sek), centerX, fy, {
      align: 'center',
      maxWidth: pageW - 50,
    });
    fy += 11;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(
      `TAHUN PELAJARAN ${b.tahunAjaran?.tahun_ajaran || '-'}`,
      centerX,
      fy,
      { align: 'center' }
    );
    fy += 8;
    doc.setFontSize(10);
    doc.text(
      'KEMENTERIAN PENDIDIKAN, KEBUDAYAAN, RISET, DAN TEKNOLOGI',
      centerX,
      fy,
      { align: 'center' }
    );
    fy += 5;
    doc.text('REPUBLIK INDONESIA', centerX, fy, { align: 'center' });
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 2. CETAK BIODATA SISWA PDF                                                 */
/* -------------------------------------------------------------------------- */
export function generateBiodataSiswaPdf(
  bundles: StudentReportBundle[],
  fileName: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;

  bundles.forEach((b, idx) => {
    if (idx > 0) doc.addPage();
    const sek = b.sekolah;
    const s = b.siswa;
    let y = 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('IDENTITAS SEKOLAH & BIODATA PESERTA DIDIK', pageW / 2, y, { align: 'center' });
    y += 5.5;
    doc.setFontSize(10.5);
    doc.text((sek?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), pageW / 2, y, {
      align: 'center',
    });
    y += 5;
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageW - margin, y);
    y += 6;

    // A. Identitas Sekolah
    doc.setFontSize(10);
    doc.text('A. IDENTITAS SEKOLAH', margin, y);
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      body: [
        ['1. Nama Sekolah', ':', sek?.nama_sekolah || '-'],
        ['2. NPSN', ':', sek?.npsn || '-'],
        ['3. Alamat Sekolah', ':', sek?.alamat || '-'],
        ['4. Desa / Kelurahan', ':', sek?.desa_kelurahan || '-'],
        ['5. Kecamatan', ':', sek?.kecamatan || '-'],
        ['6. Kabupaten / Kota', ':', sek?.kabupaten_kota || '-'],
        ['7. Provinsi / Kode Pos', ':', `${sek?.provinsi || '-'} / ${sek?.kode_pos || '-'}`],
        ['8. Telepon / Email', ':', `${sek?.telepon || '-'} / ${sek?.email_sekolah || '-'}`],
        ['9. Kepala Sekolah', ':', sek?.nama_kepala_sekolah || '-'],
      ],
      theme: 'plain',
      styles: { fontSize: 8.8, cellPadding: 1.4, textColor: [15, 23, 42] },
      columnStyles: {
        0: { cellWidth: 46 },
        1: { cellWidth: 5, halign: 'center' },
        2: { cellWidth: 'auto', fontStyle: 'bold' },
      },
    });

    y = (doc as any).lastAutoTable.finalY + 7;

    // B. Keterangan Tentang Diri Peserta Didik
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('B. KETERANGAN TENTANG DIRI PESERTA DIDIK', margin, y);
    y += 2;

    const jkLabel = s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki';
    const ttlLabel = `${s.tempat_lahir || '-'}, ${formatTanggalIndo(s.tanggal_lahir)}`;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      body: [
        ['1. Nama Peserta Didik (Lengkap)', ':', s.nama_lengkap || '-'],
        ['2. Nomor Induk Siswa (NIS)', ':', s.nis || '-'],
        ['3. Nomor Induk Siswa Nasional (NISN)', ':', s.nisn || '-'],
        ['4. Tempat, Tanggal Lahir', ':', ttlLabel],
        ['5. Jenis Kelamin', ':', jkLabel],
        ['6. Agama', ':', s.agama || '-'],
        ['7. Alamat Peserta Didik', ':', s.alamat || '-'],
        ['8. Diterima di Sekolah Ini', ':', ''],
        ['    a. Di Kelas / Rombel', ':', b.kelas?.nama_kelas || '-'],
        ['    b. Tahun Masuk', ':', s.tahun_masuk || '-'],
        ['9. Status Peserta Didik', ':', s.status_siswa || 'Aktif'],
        ['10. Nama Orang Tua', ':', ''],
        ['    a. Nama Ayah', ':', s.nama_ayah || s.nama_orang_tua || '-'],
        ['    b. Nama Ibu', ':', s.nama_ibu || '-'],
        ['11. Pekerjaan Orang Tua', ':', ''],
        ['    a. Pekerjaan Ayah', ':', s.pekerjaan_ayah || '-'],
        ['    b. Pekerjaan Ibu', ':', s.pekerjaan_ibu || '-'],
        ['12. Nomor HP / Telepon Orang Tua', ':', s.no_telepon_orang_tua || '-'],
      ],
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 1.8, textColor: [15, 23, 42] },
      columnStyles: {
        0: { cellWidth: 66 },
        1: { cellWidth: 5, halign: 'center' },
        2: { cellWidth: 'auto', fontStyle: 'bold' },
      },
    });

    y = (doc as any).lastAutoTable.finalY + 14;
    if (y > 235) {
      doc.addPage();
      y = 24;
    }

    // Kotak Pas Foto 3x4 + TTD Kepala Sekolah
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.35);
    doc.rect(margin + 12, y, 30, 40);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Pas Foto', margin + 27, y + 18, { align: 'center' });
    doc.text('3 x 4 cm', margin + 27, y + 23, { align: 'center' });

    const signX = pageW - margin - 68;
    const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Tempat';
    const tanggal = formatTanggalIndo(sek?.tanggal_terbit_rapor);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9.5);
    doc.text(`${tempat}, ${tanggal}`, signX, y + 2);
    doc.text('Kepala Sekolah,', signX, y + 7.5);
    doc.setFont('helvetica', 'bold');
    doc.text(sek?.nama_kepala_sekolah || '( ........................................ )', signX, y + 32);
    doc.setFont('helvetica', 'normal');
    if (sek?.nip_kepala_sekolah) {
      doc.text(`NIP. ${sek.nip_kepala_sekolah}`, signX, y + 37);
    }
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 3. CETAK RAPOR PDF (EXISTING)                                              */
/* -------------------------------------------------------------------------- */
function appendStudentReportToDoc(doc: jsPDF, bundle: StudentReportBundle, isFirstPage: boolean) {
  if (!isFirstPage) {
    doc.addPage();
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 14;

  const sek = bundle.sekolah;
  const namaSekolah = sek?.nama_sekolah || 'SEKOLAH BELUM DIATUR';
  const alamatLine = [
    sek?.alamat,
    sek?.desa_kelurahan,
    sek?.kecamatan,
    sek?.kabupaten_kota,
    sek?.provinsi,
  ]
    .filter(Boolean)
    .join(', ');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('LAPORAN HASIL BELAJAR (RAPOR)', pageWidth / 2, y, { align: 'center' });
  y += 6;
  doc.setFontSize(11);
  doc.text(namaSekolah.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  if (alamatLine) {
    doc.text(alamatLine, pageWidth / 2, y, { align: 'center', maxWidth: pageWidth - margin * 2 });
    y += 4;
  }
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.2);
  doc.line(margin, y + 1, pageWidth - margin, y + 1);
  y += 7;

  doc.setFontSize(9);
  const leftLabels = [
    ['Nama Peserta Didik', bundle.siswa.nama_lengkap || '-'],
    ['NIS / NISN', `${bundle.siswa.nis || '-'} / ${bundle.siswa.nisn || '-'}`],
    ['Nama Sekolah', namaSekolah],
    ['Alamat Sekolah', sek?.alamat || '-'],
  ];
  const rightLabels = [
    ['Kelas', bundle.kelas?.nama_kelas || '-'],
    ['Fase / Tingkat', bundle.kelas?.tingkat || '-'],
    ['Semester', bundle.semester?.nama_semester || '-'],
    ['Tahun Pelajaran', bundle.tahunAjaran?.tahun_ajaran || '-'],
  ];

  const col2X = pageWidth / 2 + 5;
  for (let i = 0; i < leftLabels.length; i++) {
    doc.setFont('helvetica', 'normal');
    doc.text(leftLabels[i][0], margin, y);
    doc.text(':', margin + 35, y);
    doc.setFont('helvetica', 'bold');
    doc.text(leftLabels[i][1], margin + 38, y, { maxWidth: 55 });

    doc.setFont('helvetica', 'normal');
    doc.text(rightLabels[i][0], col2X, y);
    doc.text(':', col2X + 30, y);
    doc.setFont('helvetica', 'bold');
    doc.text(rightLabels[i][1], col2X + 33, y, { maxWidth: 50 });
    y += 5;
  }
  y += 3;

  const nilaiByMapel = new Map(bundle.nilaiList.map((n) => [n.mapel_id, n]));
  const descByMapel = new Map(bundle.deskripsiList.map((d) => [d.mapel_id, d]));

  const rows = bundle.mapelList.map((m, idx) => {
    const n = nilaiByMapel.get(m.id);
    const d = descByMapel.get(m.id);
    return [
      String(idx + 1),
      m.nama_mapel,
      n?.nilai_akhir || '-',
      n?.predikat || '-',
      d?.deskripsi_lengkap || '-',
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Predikat', 'Capaian Kompetensi']],
    body: rows.length > 0 ? rows : [['-', 'Belum ada mata pelajaran', '-', '-', '-']],
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      valign: 'top',
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 42 },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 18, halign: 'center' },
      4: { cellWidth: 'auto' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  if (y > 235) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('A. Kegiatan Ekstrakurikuler', margin, y);
  y += 2;

  const ekskulRows =
    bundle.ekskulList.length > 0
      ? bundle.ekskulList.map((e, idx) => [
          String(idx + 1),
          e.nama_kegiatan,
          e.predikat || '-',
          e.deskripsi_kegiatan || e.catatan_perkembangan || '-',
        ])
      : [['1', '-', '-', 'Tidak ada data ekstrakurikuler']];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Kegiatan Ekstrakurikuler', 'Predikat', 'Keterangan']],
    body: ekskulRows,
    styles: {
      fontSize: 8.5,
      cellPadding: 2.2,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 48 },
      2: { cellWidth: 25, halign: 'center' },
      3: { cellWidth: 'auto' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  if (y > 225) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('B. Ketidakhadiran & Catatan Wali Kelas', margin, y);
  y += 2;

  const abs = bundle.absensi;
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: [
      ['Sakit', `${abs?.sakit || '0'} hari`, 'Catatan Wali Kelas:', bundle.catatan?.catatan || '-'],
      ['Izin', `${abs?.izin || '0'} hari`, 'Keputusan:', bundle.catatan?.keputusan_naik_kelas || '-'],
      ['Tanpa Keterangan', `${abs?.tanpa_keterangan || '0'} hari`, 'Total Tidak Hadir:', `${abs?.total_tidak_hadir || '0'} hari`],
    ],
    styles: {
      fontSize: 8.5,
      cellPadding: 2.3,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 34, fontStyle: 'bold' },
      1: { cellWidth: 24 },
      2: { cellWidth: 36, fontStyle: 'bold' },
      3: { cellWidth: 'auto' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 10;

  if (y > 240) {
    doc.addPage();
    y = 20;
  }

  const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Tempat';
  const tanggal = formatTanggalIndo(sek?.tanggal_terbit_rapor);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  const rightColX = pageWidth - margin - 60;
  doc.text(`${tempat}, ${tanggal}`, rightColX, y);
  y += 5;

  doc.text('Mengetahui,', margin, y);
  doc.text('Wali Kelas,', rightColX, y);
  y += 4.5;
  doc.text('Orang Tua / Wali,', margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.text('( ........................................ )', margin, y);
  doc.text(bundle.waliKelas?.nama_lengkap || '( ........................................ )', rightColX, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  if (bundle.waliKelas?.nip) {
    doc.text(`NIP. ${bundle.waliKelas.nip}`, rightColX, y);
  }

  y += 10;
  if (y > 265) {
    doc.addPage();
    y = 20;
  }
  const centerX = pageWidth / 2;
  doc.text('Mengetahui,', centerX, y, { align: 'center' });
  y += 4.5;
  doc.text('Kepala Sekolah,', centerX, y, { align: 'center' });
  y += 18;
  doc.setFont('helvetica', 'bold');
  doc.text(sek?.nama_kepala_sekolah || '( ........................................ )', centerX, y, {
    align: 'center',
  });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  if (sek?.nip_kepala_sekolah) {
    doc.text(`NIP. ${sek.nip_kepala_sekolah}`, centerX, y, { align: 'center' });
  }
}

export function generateReportPdf(bundles: StudentReportBundle[], fileName: string): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  bundles.forEach((bundle, idx) => {
    appendStudentReportToDoc(doc, bundle, idx === 0);
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 4. CETAK LEGER NILAI KELAS PDF (LANDSCAPE A4)                              */
/* -------------------------------------------------------------------------- */
export function generateLegerPdf(bundle: LegerBundle, fileName: string): void {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 12;
  let y = 13;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('LEGER NILAI PESERTA DIDIK', pageW / 2, y, { align: 'center' });
  y += 5.5;
  doc.setFontSize(10.5);
  doc.text((bundle.sekolah?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), pageW / 2, y, {
    align: 'center',
  });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(
    `Kelas: ${bundle.kelas?.nama_kelas || '-'}   ·   Tahun Pelajaran: ${bundle.tahunAjaran?.tahun_ajaran || '-'}   ·   Semester: ${bundle.semester?.nama_semester || '-'}   ·   Wali Kelas: ${bundle.waliKelas?.nama_lengkap || '-'}`,
    pageW / 2,
    y,
    { align: 'center' }
  );
  y += 5;

  const mapelCols = bundle.mapelList.map(
    (m) => m.kode_mapel || m.nama_mapel.slice(0, 7).toUpperCase()
  );

  const head = [
    ['No', 'NIS/NISN', 'Nama Peserta Didik', 'L/P', ...mapelCols, 'Jml', 'Rata2', 'Rank', 'S', 'I', 'A'],
  ];

  const body: string[][] = bundle.rows.map((r, i) => [
    String(i + 1),
    r.siswa.nis || r.siswa.nisn || '-',
    r.siswa.nama_lengkap,
    r.siswa.jenis_kelamin || 'L',
    ...bundle.mapelList.map((m) => r.scoresByMapel[m.id] || '-'),
    r.totalNilai > 0 ? String(r.totalNilai) : '-',
    r.rataRata > 0 ? r.rataRata.toFixed(1) : '-',
    r.peringkat > 0 ? String(r.peringkat) : '-',
    String(r.sakit),
    String(r.izin),
    String(r.tanpaKeterangan),
  ]);

  if (bundle.rows.length > 0) {
    body.push([
      '',
      '',
      'Rata-Rata Kelas',
      '',
      ...bundle.mapelList.map((m) =>
        bundle.mapelStats[m.id]?.count ? bundle.mapelStats[m.id].avg.toFixed(1) : '-'
      ),
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
    body.push([
      '',
      '',
      'Nilai Tertinggi',
      '',
      ...bundle.mapelList.map((m) =>
        bundle.mapelStats[m.id]?.count ? String(bundle.mapelStats[m.id].max) : '-'
      ),
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
    body.push([
      '',
      '',
      'Nilai Terendah',
      '',
      ...bundle.mapelList.map((m) =>
        bundle.mapelStats[m.id]?.count ? String(bundle.mapelStats[m.id].min) : '-'
      ),
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
  }

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head,
    body: body.length > 0 ? body : [['-', '-', 'Belum ada data siswa di kelas ini', '', ...mapelCols.map(() => '-'), '-', '-', '-', '-', '-', '-']],
    styles: {
      fontSize: bundle.mapelList.length > 10 ? 7 : 8,
      cellPadding: 1.7,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
      halign: 'center',
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 22 },
      2: { cellWidth: 44, halign: 'left' },
      3: { cellWidth: 9 },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 10;
  if (y > 175) {
    doc.addPage();
    y = 20;
  }

  const sek = bundle.sekolah;
  const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Tempat';
  const tanggal = formatTanggalIndo(sek?.tanggal_terbit_rapor);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Mengetahui,', margin + 12, y);
  doc.text('Kepala Sekolah,', margin + 12, y + 4.5);
  doc.text(`${tempat}, ${tanggal}`, pageW - margin - 65, y);
  doc.text('Wali Kelas,', pageW - margin - 65, y + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.text(sek?.nama_kepala_sekolah || '( ........................................ )', margin + 12, y + 22);
  doc.text(bundle.waliKelas?.nama_lengkap || '( ........................................ )', pageW - margin - 65, y + 22);

  doc.setFont('helvetica', 'normal');
  if (sek?.nip_kepala_sekolah) {
    doc.text(`NIP. ${sek.nip_kepala_sekolah}`, margin + 12, y + 26.5);
  }
  if (bundle.waliKelas?.nip) {
    doc.text(`NIP. ${bundle.waliKelas.nip}`, pageW - margin - 65, y + 26.5);
  }

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 5. CETAK DATA MUTASI SISWA PDF                                             */
/* -------------------------------------------------------------------------- */
export function generateMutasiPdf(params: {
  sekolah?: IdentitasSekolahRecord;
  siswa?: SiswaRecord;
  kelas?: KelasRecord;
  mutasiForm: MutasiRecord;
  allMutasiList: Array<{ siswa?: SiswaRecord; kelasName: string; mutasi?: MutasiRecord }>;
  includeRekap: boolean;
  fileName: string;
}): void {
  const { sekolah, siswa, kelas, mutasiForm, allMutasiList, includeRekap, fileName } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 16;
  let y = 16;

  // Kop Surat Sekolah
  tryAddLogo(doc, sekolah?.logo_url, margin, y - 2, 16, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text((sekolah?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), pageW / 2, y + 2, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(buildAlamatSekolah(sekolah), pageW / 2, y + 7, {
    align: 'center',
    maxWidth: pageW - 50,
  });
  y += 14;
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageW - margin, y);
  doc.setLineWidth(0.2);
  doc.line(margin, y + 1.2, pageW - margin, y + 1.2);
  y += 9;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const title =
    mutasiForm.jenis_mutasi === 'Mutasi Masuk'
      ? 'KETERANGAN PINDAH SEKOLAH (MUTASI MASUK)'
      : 'KETERANGAN PINDAH SEKOLAH (MUTASI KELUAR)';
  doc.text(title, pageW / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Nomor Surat: ${mutasiForm.nomor_surat || '..... / ..... / .....'}`, pageW / 2, y, {
    align: 'center',
  });
  y += 10;

  doc.text(
    `Yang bertanda tangan di bawah ini, Kepala ${sekolah?.nama_sekolah || 'Sekolah'}, menerangkan bahwa peserta didik:`,
    margin,
    y,
    { maxWidth: pageW - margin * 2 }
  );
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: [
      ['Nama Peserta Didik', ':', siswa?.nama_lengkap || '-'],
      ['NIS / NISN', ':', `${siswa?.nis || '-'} / ${siswa?.nisn || '-'}`],
      [
        'Tempat, Tanggal Lahir',
        ':',
        `${siswa?.tempat_lahir || '-'}, ${formatTanggalIndo(siswa?.tanggal_lahir)}`,
      ],
      ['Jenis Kelamin', ':', siswa?.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'],
      ['Nama Orang Tua / Wali', ':', siswa?.nama_orang_tua || '-'],
      ['Jenis Mutasi', ':', mutasiForm.jenis_mutasi],
      ['Tanggal Mutasi', ':', formatTanggalIndo(mutasiForm.tanggal_mutasi)],
      [
        mutasiForm.jenis_mutasi === 'Mutasi Masuk'
          ? 'Diterima di Kelas'
          : 'Kelas yang Ditinggalkan',
        ':',
        mutasiForm.kelas_ditinggalkan_diterima || kelas?.nama_kelas || '-',
      ],
      [
        mutasiForm.jenis_mutasi === 'Mutasi Masuk' ? 'Sekolah Asal' : 'Sekolah Tujuan',
        ':',
        mutasiForm.sekolah_asal_tujuan || '-',
      ],
      ['Alasan Pindah', ':', mutasiForm.alasan_pindah || '-'],
      ['Catatan Tambahan', ':', mutasiForm.catatan || '-'],
    ],
    styles: {
      fontSize: 9,
      cellPadding: 2.2,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 54 },
      1: { cellWidth: 6, halign: 'center' },
      2: { cellWidth: 'auto', fontStyle: 'bold' },
    },
  });

  y = (doc as any).lastAutoTable.finalY + 12;

  const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Tempat';
  const tanggal = formatTanggalIndo(mutasiForm.tanggal_mutasi || sekolah?.tanggal_terbit_rapor);

  doc.setFontSize(9.5);
  doc.text('Mengetahui,', margin, y);
  doc.text('Orang Tua / Wali,', margin, y + 5);
  doc.text(`${tempat}, ${tanggal}`, pageW - margin - 62, y);
  doc.text('Kepala Sekolah,', pageW - margin - 62, y + 5);

  doc.setFont('helvetica', 'bold');
  doc.text(siswa?.nama_orang_tua || '( ........................................ )', margin, y + 25);
  doc.text(
    sekolah?.nama_kepala_sekolah || '( ........................................ )',
    pageW - margin - 62,
    y + 25
  );
  doc.setFont('helvetica', 'normal');
  if (sekolah?.nip_kepala_sekolah) {
    doc.text(`NIP. ${sekolah.nip_kepala_sekolah}`, pageW - margin - 62, y + 29.5);
  }

  if (includeRekap && allMutasiList.length > 0) {
    doc.addPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('DAFTAR REKAPITULASI MUTASI PESERTA DIDIK', pageW / 2, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(sekolah?.nama_sekolah || '-', pageW / 2, 21.5, { align: 'center' });

    autoTable(doc, {
      startY: 27,
      margin: { left: margin, right: margin },
      head: [['No', 'NIS/NISN', 'Nama Siswa', 'Kelas', 'Jenis', 'Tanggal', 'Sekolah Asal/Tujuan', 'Alasan']],
      body: allMutasiList.map((item, i) => [
        String(i + 1),
        `${item.siswa?.nis || '-'} / ${item.siswa?.nisn || '-'}`,
        item.siswa?.nama_lengkap || '-',
        item.kelasName || '-',
        item.mutasi?.jenis_mutasi || item.siswa?.status_siswa || 'Mutasi',
        item.mutasi?.tanggal_mutasi ? formatTanggalIndo(item.mutasi.tanggal_mutasi) : '-',
        item.mutasi?.sekolah_asal_tujuan || '-',
        item.mutasi?.alasan_pindah || '-',
      ]),
      styles: { fontSize: 8, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold' },
    });
  }

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 6. CETAK SERTIFIKAT PRESTASI PDF (LANDSCAPE A4)                            */
/* -------------------------------------------------------------------------- */
export function generateSertifikatPdf(params: {
  sekolah?: IdentitasSekolahRecord;
  siswa?: SiswaRecord;
  kelas?: KelasRecord;
  prestasi: PrestasiRecord;
  fileName: string;
}): void {
  const { sekolah, siswa, kelas, prestasi, fileName } = params;
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const centerX = pageW / 2;

  // Ornamen bingkai sertifikat ganda navy & emas
  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(2.0);
  doc.rect(10, 10, pageW - 20, pageH - 20);

  doc.setDrawColor(180, 132, 36);
  doc.setLineWidth(0.7);
  doc.rect(14, 14, pageW - 28, pageH - 28);

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(0.25);
  doc.rect(16, 16, pageW - 32, pageH - 32);

  let y = 27;
  const hasLogo = tryAddLogo(doc, sekolah?.logo_url, centerX - 10, y - 3, 20, 20);
  if (hasLogo) {
    y += 22;
  }

  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text((sekolah?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), centerX, y, {
    align: 'center',
  });
  y += 11;

  doc.setFontSize(26);
  doc.setTextColor(15, 23, 42);
  doc.text('PIAGAM PENGHARGAAN', centerX, y, { align: 'center' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Nomor: ${prestasi.nomor_sertifikat || '....../PRESTASI/......'}`,
    centerX,
    y,
    { align: 'center' }
  );

  y += 12;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Diberikan dengan penuh apresiasi kepada:', centerX, y, { align: 'center' });

  y += 11;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(21);
  doc.setTextColor(30, 58, 138);
  doc.text((siswa?.nama_lengkap || '-').toUpperCase(), centerX, y, { align: 'center' });

  y += 6.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `NIS / NISN: ${siswa?.nis || '-'} / ${siswa?.nisn || '-'}   ·   Kelas: ${kelas?.nama_kelas || '-'}`,
    centerX,
    y,
    { align: 'center' }
  );

  y += 11;
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Atas prestasi yang diraih sebagai:', centerX, y, { align: 'center' });

  y += 9;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(180, 105, 14);
  doc.text(prestasi.peringkat || 'Siswa Berprestasi', centerX, y, { align: 'center' });

  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `${prestasi.judul_prestasi || 'Prestasi Akademik / Non-Akademik'} (Tingkat ${prestasi.tingkat})`,
    centerX,
    y,
    { align: 'center', maxWidth: pageW - 60 }
  );

  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  if (prestasi.penyelenggara) {
    doc.text(`Penyelenggara: ${prestasi.penyelenggara}`, centerX, y, { align: 'center' });
    y += 5.5;
  }
  if (prestasi.keterangan) {
    doc.text(prestasi.keterangan, centerX, y, { align: 'center', maxWidth: pageW - 70 });
  }

  // Tanda tangan
  const signY = pageH - 46;
  const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Tempat';
  const tanggal = formatTanggalIndo(prestasi.tanggal_sertifikat || sekolah?.tanggal_terbit_rapor);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Pembina / Wali Kelas,', 45, signY + 5);
  doc.text(`${tempat}, ${tanggal}`, pageW - 102, signY);
  doc.text('Kepala Sekolah,', pageW - 102, signY + 5);

  doc.setFont('helvetica', 'bold');
  doc.text(
    prestasi.nama_pembina || '( ........................................ )',
    45,
    signY + 23
  );
  doc.text(
    sekolah?.nama_kepala_sekolah || '( ........................................ )',
    pageW - 102,
    signY + 23
  );

  doc.setFont('helvetica', 'normal');
  if (sekolah?.nip_kepala_sekolah) {
    doc.text(`NIP. ${sekolah.nip_kepala_sekolah}`, pageW - 102, signY + 28);
  }

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 7. CETAK BUKU INDUK SISWA PDF                                              */
/* -------------------------------------------------------------------------- */
export function generateBukuIndukPdf(params: {
  mode: 'individu' | 'daftar';
  sekolah?: IdentitasSekolahRecord;
  studentBundles: BukuIndukStudentBundle[];
  allStudents?: Array<{ siswa: SiswaRecord; kelasName: string }>;
  filterLabel?: string;
  fileName: string;
}): void {
  const { mode, sekolah, studentBundles, allStudents = [], filterLabel, fileName } = params;

  if (mode === 'daftar') {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 12;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text('BUKU INDUK PESERTA DIDIK (DAFTAR REGISTER)', pageW / 2, 14, { align: 'center' });
    doc.setFontSize(10.5);
    doc.text((sekolah?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), pageW / 2, 19.5, {
      align: 'center',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Cakupan: ${filterLabel || 'Semua Siswa'}   ·   Total Tercatat: ${allStudents.length} Siswa`,
      pageW / 2,
      24.5,
      { align: 'center' }
    );

    autoTable(doc, {
      startY: 29,
      margin: { left: margin, right: margin },
      head: [
        [
          'No',
          'NIS',
          'NISN',
          'Nama Peserta Didik',
          'L/P',
          'Tempat, Tgl Lahir',
          'Agama',
          'Nama Orang Tua',
          'Alamat',
          'Kelas',
          'Thn Masuk',
          'Status',
        ],
      ],
      body:
        allStudents.length > 0
          ? allStudents.map(({ siswa, kelasName }, i) => [
              String(i + 1),
              siswa.nis || '-',
              siswa.nisn || '-',
              siswa.nama_lengkap,
              siswa.jenis_kelamin || 'L',
              `${siswa.tempat_lahir || '-'}, ${siswa.tanggal_lahir || '-'}`,
              siswa.agama || '-',
              siswa.nama_orang_tua || '-',
              siswa.alamat || '-',
              kelasName || '-',
              siswa.tahun_masuk || '-',
              siswa.status_siswa || 'Aktif',
            ])
          : [['-', '-', '-', 'Belum ada data siswa', '', '', '', '', '', '', '', '']],
      styles: {
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: [203, 213, 225],
        lineWidth: 0.2,
      },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        4: { cellWidth: 8, halign: 'center' },
      },
    });

    const y = (doc as any).lastAutoTable.finalY + 10;
    const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Tempat';
    const tanggal = formatTanggalIndo(sekolah?.tanggal_terbit_rapor);
    if (y < 175) {
      doc.setFontSize(8.5);
      doc.text(`${tempat}, ${tanggal}`, pageW - margin - 62, y);
      doc.text('Kepala Sekolah,', pageW - margin - 62, y + 4.5);
      doc.setFont('helvetica', 'bold');
      doc.text(
        sekolah?.nama_kepala_sekolah || '( ........................................ )',
        pageW - margin - 62,
        y + 21
      );
      doc.setFont('helvetica', 'normal');
      if (sekolah?.nip_kepala_sekolah) {
        doc.text(`NIP. ${sekolah.nip_kepala_sekolah}`, pageW - margin - 62, y + 25.5);
      }
    }

    doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
    return;
  }

  // Mode Individu (Per Siswa Longitudinal Portrait)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;

  studentBundles.forEach((b, idx) => {
    if (idx > 0) doc.addPage();
    const s = b.siswa;
    const sek = b.sekolah;
    let y = 15;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.text('LEMBAR BUKU INDUK PESERTA DIDIK', pageW / 2, y, { align: 'center' });
    y += 5.5;
    doc.setFontSize(10.5);
    doc.text((sek?.nama_sekolah || 'SEKOLAH BELUM DIATUR').toUpperCase(), pageW / 2, y, {
      align: 'center',
    });
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Nomor Induk Siswa (NIS): ${s.nis || '-'}   ·   NISN: ${s.nisn || '-'}`, pageW / 2, y, {
      align: 'center',
    });
    y += 4;
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageW - margin, y);
    y += 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('I. DATA PRIBADI & ORANG TUA PESERTA DIDIK', margin, y);
    y += 2;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      body: [
        ['Nama Lengkap', s.nama_lengkap || '-', 'Kelas Saat Ini', b.kelas?.nama_kelas || '-'],
        ['NIS / NISN', `${s.nis || '-'} / ${s.nisn || '-'}`, 'Tahun Masuk', s.tahun_masuk || '-'],
        ['Jenis Kelamin', s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki', 'Status Siswa', s.status_siswa || 'Aktif'],
        ['Tempat, Tgl Lahir', `${s.tempat_lahir || '-'}, ${formatTanggalIndo(s.tanggal_lahir)}`, 'Agama', s.agama || '-'],
        ['Nama Orang Tua/Wali', s.nama_orang_tua || '-', 'No. Telp Ortu', s.no_telepon_orang_tua || '-'],
        ['Alamat Lengkap', s.alamat || '-', 'Catatan Mutasi', b.mutasi ? `${b.mutasi.jenis_mutasi} (${b.mutasi.tanggal_mutasi || '-'})` : '-'],
      ],
      styles: { fontSize: 8.2, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 34, fontStyle: 'bold' },
        1: { cellWidth: 56 },
        2: { cellWidth: 30, fontStyle: 'bold' },
        3: { cellWidth: 'auto' },
      },
    });

    y = (doc as any).lastAutoTable.finalY + 7;

    // II. Riwayat Nilai Lintas Tahun Ajaran & Semester
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('II. REKAPITULASI NILAI HASIL BELAJAR LINTAS SEMESTER', margin, y);
    y += 2;

    const tahunMap = new Map(b.tahunAjaranList.map((t) => [t.id, t.tahun_ajaran]));
    const semMap = new Map(b.semesterList.map((sem) => [sem.id, sem.nama_semester]));
    const mapelMap = new Map(b.mapelList.map((m) => [m.id, m.nama_mapel]));

    const groupedPeriods = new Map<string, NilaiRecord[]>();
    for (const n of b.nilaiList) {
      const key = `${n.tahun_ajaran_id}|${n.semester_id}`;
      if (!groupedPeriods.has(key)) groupedPeriods.set(key, []);
      groupedPeriods.get(key)!.push(n);
    }

    const nilaiRows: string[][] = [];
    for (const [periodKey, items] of groupedPeriods.entries()) {
      const [tId, sId] = periodKey.split('|');
      const periodLabel = `${tahunMap.get(tId) || tId || '-'} / Sem ${semMap.get(sId) || sId || '-'}`;
      items.forEach((item) => {
        nilaiRows.push([
          periodLabel,
          mapelMap.get(item.mapel_id) || item.mapel_id,
          item.nilai_formatif || '-',
          item.nilai_sumatif || '-',
          item.nilai_akhir || '-',
          item.predikat || '-',
        ]);
      });
    }

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Tahun / Semester', 'Mata Pelajaran', 'Formatif', 'Sumatif', 'Nilai Akhir', 'Predikat']],
      body:
        nilaiRows.length > 0
          ? nilaiRows
          : [['-', 'Belum ada riwayat nilai tercatat di Spreadsheet', '-', '-', '-', '-']],
      styles: { fontSize: 8, cellPadding: 1.9, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        2: { halign: 'center' },
        3: { halign: 'center' },
        4: { halign: 'center', fontStyle: 'bold' },
        5: { halign: 'center', fontStyle: 'bold' },
      },
    });

    y = (doc as any).lastAutoTable.finalY + 7;
    if (y > 235) {
      doc.addPage();
      y = 18;
    }

    // III. Riwayat Kehadiran & Catatan
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('III. RIWAYAT KEHADIRAN, EKSTRAKURIKULER & KEPUTUSAN', margin, y);
    y += 2;

    const absRows = b.absensiList.map((a) => {
      const period = `${tahunMap.get(a.tahun_ajaran_id) || '-'} / Sem ${semMap.get(a.semester_id) || '-'}`;
      const cat = b.catatanList.find(
        (c) => c.tahun_ajaran_id === a.tahun_ajaran_id && c.semester_id === a.semester_id
      );
      return [
        period,
        `${a.sakit || '0'} hr`,
        `${a.izin || '0'} hr`,
        `${a.tanpa_keterangan || '0'} hr`,
        cat?.keputusan_naik_kelas || '-',
      ];
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Periode', 'Sakit', 'Izin', 'Alpa', 'Keputusan Wali Kelas']],
      body: absRows.length > 0 ? absRows : [['-', '0 hr', '0 hr', '0 hr', '-']],
      styles: { fontSize: 8, cellPadding: 1.9, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
    });

    y = (doc as any).lastAutoTable.finalY + 10;
    if (y > 250) {
      doc.addPage();
      y = 20;
    }

    const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Tempat';
    const tanggal = formatTanggalIndo(sek?.tanggal_terbit_rapor);

    doc.setDrawColor(100, 116, 139);
    doc.rect(margin + 6, y, 26, 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text('Pas Foto 3x4', margin + 19, y + 18, { align: 'center' });

    const rightX = pageW - margin - 62;
    doc.setFontSize(9);
    doc.text(`${tempat}, ${tanggal}`, rightX, y + 2);
    doc.text('Kepala Sekolah,', rightX, y + 7);
    doc.setFont('helvetica', 'bold');
    doc.text(sek?.nama_kepala_sekolah || '( ........................................ )', rightX, y + 27);
    doc.setFont('helvetica', 'normal');
    if (sek?.nip_kepala_sekolah) {
      doc.text(`NIP. ${sek.nip_kepala_sekolah}`, rightX, y + 31.5);
    }
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}

/* -------------------------------------------------------------------------- */
/* 8. CETAK RAPOR KOKURIKULER (PROYEK 8 DIMENSI PROFIL LULUSAN)               */
/* -------------------------------------------------------------------------- */
export function generateKokurikulerPdf(
  bundles: KokurikulerReportBundle[],
  fileName: string
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 15;
  const dimMap = new Map<string, (typeof DIMENSI_PROFIL_LULUSAN)[number]>(
    DIMENSI_PROFIL_LULUSAN.map((d) => [d.id, d])
  );
  const predikatLabelMap = new Map<string, string>(
    PREDIKAT_PROYEK_OPTIONS.map((p) => [p.kode, p.label])
  );

  bundles.forEach((bundle, idx) => {
    if (idx > 0) doc.addPage();

    const sek = bundle.sekolah;
    const namaSekolah = sek?.nama_sekolah || 'SEKOLAH BELUM DIATUR';
    const alamatLine = buildAlamatSekolah(sek);
    let y = 14;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('RAPOR KOKURIKULER', pageW / 2, y, { align: 'center' });
    y += 5.5;
    doc.setFontSize(11);
    doc.text(namaSekolah.toUpperCase(), pageW / 2, y, { align: 'center' });
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    if (alamatLine && alamatLine !== '-') {
      doc.text(alamatLine, pageW / 2, y, {
        align: 'center',
        maxWidth: pageW - margin * 2,
      });
      y += 4.5;
    }
    doc.setLineWidth(0.6);
    doc.line(margin, y, pageW - margin, y);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 1, pageW - margin, y + 1);
    y += 7;

    doc.setFontSize(9);
    const leftLabels = [
      ['Nama Peserta Didik', bundle.siswa.nama_lengkap || '-'],
      ['NIS / NISN', `${bundle.siswa.nis || '-'} / ${bundle.siswa.nisn || '-'}`],
      ['Nama Sekolah', namaSekolah],
    ];
    const rightLabels = [
      ['Kelas', bundle.kelas?.nama_kelas || '-'],
      ['Semester', bundle.semester?.nama_semester || '-'],
      ['Tahun Pelajaran', bundle.tahunAjaran?.tahun_ajaran || '-'],
    ];

    const col2X = pageW / 2 + 6;
    for (let i = 0; i < leftLabels.length; i++) {
      doc.setFont('helvetica', 'normal');
      doc.text(leftLabels[i][0], margin, y);
      doc.text(':', margin + 35, y);
      doc.setFont('helvetica', 'bold');
      doc.text(leftLabels[i][1], margin + 38, y, { maxWidth: 55 });

      doc.setFont('helvetica', 'normal');
      doc.text(rightLabels[i][0], col2X, y);
      doc.text(':', col2X + 30, y);
      doc.setFont('helvetica', 'bold');
      doc.text(rightLabels[i][1], col2X + 33, y, { maxWidth: 48 });
      y += 5;
    }
    y += 4;

    if (bundle.proyekList.length === 0) {
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        body: [['Belum ada proyek kokurikuler yang terdaftar untuk kelas/periode ini.']],
        styles: { fontSize: 9, cellPadding: 4, halign: 'center' },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    } else {
      const nilaiByProyek = new Map(bundle.nilaiProyekList.map((n) => [n.proyek_id, n]));

      bundle.proyekList.forEach((proyek, pIdx) => {
        if (y > 235) {
          doc.addPage();
          y = 16;
        }

        const nilaiObj = nilaiByProyek.get(proyek.id);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(30, 58, 138);
        doc.text(
          `PROYEK ${pIdx + 1}: ${proyek.judul_proyek.toUpperCase()}`,
          margin,
          y
        );
        y += 4.5;

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(51, 65, 85);
        doc.text(`Tema: ${proyek.tema || '-'}`, margin, y);
        y += 4;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
        const descLines = doc.splitTextToSize(
          proyek.deskripsi_proyek || '-',
          pageW - margin * 2
        ) as string[];
        doc.text(descLines, margin, y);
        y += descLines.length * 4 + 2;

        const dimRows =
          proyek.dimensi_ids.length > 0
            ? proyek.dimensi_ids.map((dimId, dIdx) => {
                const dim = dimMap.get(dimId);
                const code = nilaiObj?.nilai_dimensi?.[dimId] || '';
                return [
                  String(dIdx + 1),
                  dim ? `${dim.nomor}. ${dim.label}` : dimId,
                  code === 'BB' ? 'V' : '',
                  code === 'MB' ? 'V' : '',
                  code === 'BSH' ? 'V' : '',
                  code === 'SB' ? 'V' : '',
                  code ? predikatLabelMap.get(code) || code : '-',
                ];
              })
            : [['-', 'Belum ada dimensi dipilih', '', '', '', '', '-']];

        autoTable(doc, {
          startY: y,
          margin: { left: margin, right: margin },
          head: [['No', 'Dimensi Profil Lulusan', 'BB', 'MB', 'BSH', 'SB', 'Capaian']],
          body: dimRows,
          styles: {
            fontSize: 8.2,
            cellPadding: 2,
            lineColor: [203, 213, 225],
            lineWidth: 0.2,
            textColor: [15, 23, 42],
            valign: 'middle',
          },
          headStyles: {
            fillColor: [30, 58, 138],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: {
            0: { cellWidth: 9, halign: 'center' },
            1: { cellWidth: 'auto', halign: 'left' },
            2: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
            3: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
            4: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
            5: { cellWidth: 11, halign: 'center', fontStyle: 'bold' },
            6: { cellWidth: 42, halign: 'left' },
          },
        });

        y = (doc as any).lastAutoTable.finalY + 2;

        autoTable(doc, {
          startY: y,
          margin: { left: margin, right: margin },
          body: [
            ['Catatan Proses', nilaiObj?.catatan_proses || '-'],
          ],
          styles: {
            fontSize: 8.3,
            cellPadding: 2.3,
            lineColor: [203, 213, 225],
            lineWidth: 0.2,
            textColor: [15, 23, 42],
          },
          columnStyles: {
            0: { cellWidth: 32, fontStyle: 'bold', fillColor: [248, 250, 252] },
            1: { cellWidth: 'auto' },
          },
        });

        y = (doc as any).lastAutoTable.finalY + 7;
      });
    }

    if (y > 230) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(
      'Keterangan Predikat: BB = Butuh Bimbingan · MB = Mulai Berkembang · BSH = Berkembang Sesuai Harapan · SB = Sangat Berkembang',
      margin,
      y,
      { maxWidth: pageW - margin * 2 }
    );
    y += 8;

    const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Tempat';
    const tanggal = formatTanggalIndo(sek?.tanggal_terbit_rapor);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);

    const rightColX = pageW - margin - 60;
    doc.text(`${tempat}, ${tanggal}`, rightColX, y);
    y += 5;

    doc.text('Mengetahui,', margin, y);
    doc.text('Wali Kelas,', rightColX, y);
    y += 4.5;
    doc.text('Orang Tua / Wali,', margin, y);
    y += 18;

    doc.setFont('helvetica', 'bold');
    doc.text('( ........................................ )', margin, y);
    doc.text(
      bundle.waliKelas?.nama_lengkap || '( ........................................ )',
      rightColX,
      y
    );
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    if (bundle.waliKelas?.nip) {
      doc.text(`NIP. ${bundle.waliKelas.nip}`, rightColX, y);
    }

    y += 9;
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    const centerX = pageW / 2;
    doc.text('Mengetahui,', centerX, y, { align: 'center' });
    y += 4.5;
    doc.text('Kepala Sekolah,', centerX, y, { align: 'center' });
    y += 17;
    doc.setFont('helvetica', 'bold');
    doc.text(sek?.nama_kepala_sekolah || '( ........................................ )', centerX, y, {
      align: 'center',
    });
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    if (sek?.nip_kepala_sekolah) {
      doc.text(`NIP. ${sek.nip_kepala_sekolah}`, centerX, y, { align: 'center' });
    }
  });

  doc.save(fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`);
}
