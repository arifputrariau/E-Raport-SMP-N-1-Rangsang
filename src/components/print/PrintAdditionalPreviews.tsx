import React from 'react';
import { Award } from 'lucide-react';
import {
  DIMENSI_PROFIL_LULUSAN,
  PREDIKAT_PROYEK_OPTIONS,
  type IdentitasSekolahRecord,
  type KelasRecord,
  type SiswaRecord,
} from '../../shared/sheetsSchema';
import type {
  BukuIndukStudentBundle,
  KokurikulerReportBundle,
  StudentReportBundle,
} from '../../lib/pdfGenerator';
import type { LegerBundle, MutasiRecord, PrestasiRecord } from './PrintDocTypes';

function formatIndoDate(raw?: string): string {
  if (raw && raw.trim()) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString('id-ID', {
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

function getAlamatSekolah(sek?: IdentitasSekolahRecord): string {
  if (!sek) return '-';
  return (
    [sek.alamat, sek.desa_kelurahan, sek.kecamatan, sek.kabupaten_kota, sek.provinsi, sek.kode_pos]
      .filter(Boolean)
      .join(', ') || '-'
  );
}

/* -------------------------------------------------------------------------- */
/* 1. SAMPUL RAPOR PREVIEW                                                    */
/* -------------------------------------------------------------------------- */
export const SampulRaporPreview: React.FC<{ bundles: StudentReportBundle[] }> = ({ bundles }) => {
  return (
    <div className="space-y-8">
      {bundles.map((b, idx) => (
        <div
          key={b.siswa.id}
          className={`print-only-container mx-auto flex min-h-[1040px] max-w-[820px] flex-col justify-between rounded-xl border border-slate-300 bg-white p-10 shadow-sm ${
            idx < bundles.length - 1 ? 'print-page-break' : ''
          }`}
        >
          <div className="flex flex-1 flex-col justify-between border-4 border-double border-slate-900 p-10 text-center">
            <div className="mt-6 flex flex-col items-center">
              {b.sekolah?.logo_url ? (
                <img
                  src={b.sekolah.logo_url}
                  alt="Logo Sekolah"
                  referrerPolicy="no-referrer"
                  className="h-28 w-28 object-contain"
                />
              ) : (
                <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-slate-800 text-xs font-bold tracking-wider text-slate-800 uppercase">
                  Tut Wuri
                  <br />
                  Handayani
                </div>
              )}

              <h3 className="mt-10 font-display text-2xl font-bold tracking-wide text-slate-900 uppercase">
                Rapor Peserta Didik
              </h3>
              <p className="mt-2 text-base font-bold text-slate-800 uppercase">
                {b.sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
              </p>
              {b.sekolah?.npsn && (
                <p className="mt-1 font-mono text-xs text-slate-600">NPSN: {b.sekolah.npsn}</p>
              )}
            </div>

            <div className="mx-auto my-12 w-full max-w-md space-y-6">
              <div>
                <p className="text-sm font-medium text-slate-700">Nama Peserta Didik:</p>
                <div className="mt-2 rounded-lg border-2 border-slate-900 px-6 py-4 font-display text-lg font-bold text-slate-900 uppercase">
                  {b.siswa.nama_lengkap}
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-slate-700">NIS / NISN:</p>
                <div className="mx-auto mt-2 max-w-xs rounded-lg border-2 border-slate-900 px-6 py-3 font-mono text-base font-bold text-slate-900">
                  {b.siswa.nis || '-'} / {b.siswa.nisn || '-'}
                </div>
              </div>
            </div>

            <div className="mb-4 space-y-2 text-slate-800">
              <p className="text-xs text-slate-600">{getAlamatSekolah(b.sekolah)}</p>
              <p className="pt-2 text-sm font-bold tracking-wide uppercase">
                Tahun Pelajaran {b.tahunAjaran?.tahun_ajaran || '-'}
              </p>
              <div className="pt-3 text-xs font-bold tracking-wider text-slate-900 uppercase">
                <p>Kementerian Pendidikan, Kebudayaan, Riset, dan Teknologi</p>
                <p>Republik Indonesia</p>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. BIODATA SISWA PREVIEW                                                   */
/* -------------------------------------------------------------------------- */
export const BiodataSiswaPreview: React.FC<{ bundles: StudentReportBundle[] }> = ({ bundles }) => {
  return (
    <div className="space-y-8">
      {bundles.map((b, idx) => {
        const sek = b.sekolah;
        const s = b.siswa;
        const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Kota';
        const tanggal = formatIndoDate(sek?.tanggal_terbit_rapor);

        return (
          <div
            key={s.id}
            className={`print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-10 shadow-sm ${
              idx < bundles.length - 1 ? 'print-page-break' : ''
            }`}
          >
            <div className="border-b-2 border-slate-900 pb-4 text-center">
              <h3 className="font-display text-base font-bold tracking-wide text-slate-900 uppercase">
                Identitas Sekolah &amp; Biodata Peserta Didik
              </h3>
              <p className="mt-1 text-sm font-bold text-slate-800 uppercase">
                {sek?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
              </p>
            </div>

            <div className="mt-6">
              <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                A. Identitas Sekolah
              </h4>
              <table className="w-full text-xs">
                <tbody>
                  {[
                    ['1. Nama Sekolah', sek?.nama_sekolah || '-'],
                    ['2. NPSN', sek?.npsn || '-'],
                    ['3. Alamat Sekolah', sek?.alamat || '-'],
                    ['4. Desa / Kelurahan', sek?.desa_kelurahan || '-'],
                    ['5. Kecamatan', sek?.kecamatan || '-'],
                    ['6. Kabupaten / Kota', sek?.kabupaten_kota || '-'],
                    ['7. Provinsi / Kode Pos', `${sek?.provinsi || '-'} / ${sek?.kode_pos || '-'}`],
                    ['8. Telepon / Email', `${sek?.telepon || '-'} / ${sek?.email_sekolah || '-'}`],
                    ['9. Kepala Sekolah', sek?.nama_kepala_sekolah || '-'],
                  ].map(([label, val]) => (
                    <tr key={label}>
                      <td className="w-48 py-1 text-slate-700">{label}</td>
                      <td className="w-4 py-1 text-center">:</td>
                      <td className="py-1 font-semibold text-slate-900">{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-7">
              <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                B. Keterangan Tentang Diri Peserta Didik
              </h4>
              <table className="w-full text-xs">
                <tbody>
                  {[
                    ['1. Nama Peserta Didik (Lengkap)', s.nama_lengkap || '-'],
                    ['2. Nomor Induk Siswa (NIS)', s.nis || '-'],
                    ['3. Nomor Induk Siswa Nasional (NISN)', s.nisn || '-'],
                    [
                      '4. Tempat, Tanggal Lahir',
                      `${s.tempat_lahir || '-'}, ${formatIndoDate(s.tanggal_lahir)}`,
                    ],
                    ['5. Jenis Kelamin', s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'],
                    ['6. Agama', s.agama || '-'],
                    ['7. Alamat Peserta Didik', s.alamat || '-'],
                    ['8. Diterima di Kelas / Tahun Masuk', `${b.kelas?.nama_kelas || '-'} / ${s.tahun_masuk || '-'}`],
                    ['9. Status Peserta Didik', s.status_siswa || 'Aktif'],
                    ['10. Nama Ayah / Pekerjaan', `${s.nama_ayah || s.nama_orang_tua || '-'}${s.pekerjaan_ayah ? ` (${s.pekerjaan_ayah})` : ''}`],
                    ['11. Nama Ibu / Pekerjaan', `${s.nama_ibu || '-'}${s.pekerjaan_ibu ? ` (${s.pekerjaan_ibu})` : ''}`],
                    ['12. Nomor HP / Telepon Orang Tua', s.no_telepon_orang_tua || '-'],
                  ].map(([label, val]) => (
                    <tr key={label}>
                      <td className="w-56 py-1.5 text-slate-700">{label}</td>
                      <td className="w-4 py-1.5 text-center">:</td>
                      <td className="py-1.5 font-semibold text-slate-900">{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 flex items-end justify-between px-4">
              <div className="flex h-36 w-28 flex-col items-center justify-center border border-slate-400 text-[11px] text-slate-500">
                <span>Pas Foto</span>
                <span>3 x 4 cm</span>
              </div>

              <div className="w-64 text-xs">
                <p>
                  {tempat}, {tanggal}
                </p>
                <p>Kepala Sekolah,</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {sek?.nama_kepala_sekolah || '( ........................................ )'}
                </p>
                {sek?.nip_kepala_sekolah && (
                  <p className="font-mono text-[11px]">NIP. {sek.nip_kepala_sekolah}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. LEGER NILAI PREVIEW                                                     */
/* -------------------------------------------------------------------------- */
export const LegerPreview: React.FC<{ bundle: LegerBundle }> = ({ bundle }) => {
  const sek = bundle.sekolah;
  const tempat = sek?.tempat_terbit_rapor || sek?.kabupaten_kota || 'Kota';
  const tanggal = formatIndoDate(sek?.tanggal_terbit_rapor);

  return (
    <div className="print-only-container mx-auto max-w-[1180px] rounded-xl border border-slate-300 bg-white p-6 shadow-sm">
      <div className="border-b-2 border-slate-900 pb-3 text-center">
        <h3 className="font-display text-base font-bold text-slate-900 uppercase">
          Leger Nilai Peserta Didik
        </h3>
        <p className="text-sm font-bold text-slate-800 uppercase">
          {sek?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Kelas: <span className="font-semibold text-slate-900">{bundle.kelas?.nama_kelas || '-'}</span>
          {' · '}Tahun Pelajaran:{' '}
          <span className="font-mono font-semibold text-slate-900">
            {bundle.tahunAjaran?.tahun_ajaran || '-'}
          </span>
          {' · '}Semester:{' '}
          <span className="font-semibold text-slate-900">
            {bundle.semester?.nama_semester || '-'}
          </span>
          {' · '}Wali Kelas:{' '}
          <span className="font-semibold text-slate-900">
            {bundle.waliKelas?.nama_lengkap || '-'}
          </span>
        </p>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse border border-slate-400 text-[11px]">
          <thead>
            <tr className="bg-slate-100 text-slate-900">
              <th className="border border-slate-400 px-1.5 py-2 text-center">No</th>
              <th className="border border-slate-400 px-2 py-2 text-left">NIS/NISN</th>
              <th className="min-w-[150px] border border-slate-400 px-2 py-2 text-left">
                Nama Peserta Didik
              </th>
              <th className="border border-slate-400 px-1.5 py-2 text-center">L/P</th>
              {bundle.mapelList.map((m) => (
                <th
                  key={m.id}
                  title={m.nama_mapel}
                  className="border border-slate-400 px-1.5 py-2 text-center"
                >
                  {m.kode_mapel || m.nama_mapel.slice(0, 6).toUpperCase()}
                </th>
              ))}
              <th className="border border-slate-400 px-2 py-2 text-center">Jml</th>
              <th className="border border-slate-400 px-2 py-2 text-center">Rata2</th>
              <th className="border border-slate-400 px-1.5 py-2 text-center">Rank</th>
              <th className="border border-slate-400 px-1.5 py-2 text-center">S</th>
              <th className="border border-slate-400 px-1.5 py-2 text-center">I</th>
              <th className="border border-slate-400 px-1.5 py-2 text-center">A</th>
            </tr>
          </thead>
          <tbody>
            {bundle.rows.map((r, i) => (
              <tr key={r.siswa.id} className="hover:bg-slate-50">
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                  {i + 1}
                </td>
                <td className="border border-slate-400 px-2 py-1.5 font-mono text-[10px]">
                  {r.siswa.nis || r.siswa.nisn || '-'}
                </td>
                <td className="border border-slate-400 px-2 py-1.5 font-medium text-slate-900">
                  {r.siswa.nama_lengkap}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5 text-center">
                  {r.siswa.jenis_kelamin || 'L'}
                </td>
                {bundle.mapelList.map((m) => (
                  <td
                    key={m.id}
                    className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums"
                  >
                    {r.scoresByMapel[m.id] || '-'}
                  </td>
                ))}
                <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-semibold tabular-nums">
                  {r.totalNilai > 0 ? r.totalNilai : '-'}
                </td>
                <td className="border border-slate-400 px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                  {r.rataRata > 0 ? r.rataRata.toFixed(1) : '-'}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono font-bold tabular-nums">
                  {r.peringkat > 0 ? r.peringkat : '-'}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                  {r.sakit}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                  {r.izin}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                  {r.tanpaKeterangan}
                </td>
              </tr>
            ))}

            {bundle.rows.length > 0 && (
              <>
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={4} className="border border-slate-400 px-2 py-1.5 text-right">
                    Rata-Rata Kelas
                  </td>
                  {bundle.mapelList.map((m) => (
                    <td
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums"
                    >
                      {bundle.mapelStats[m.id]?.count ? bundle.mapelStats[m.id].avg.toFixed(1) : '-'}
                    </td>
                  ))}
                  <td colSpan={6} className="border border-slate-400 bg-slate-100" />
                </tr>
                <tr className="bg-slate-50 font-semibold">
                  <td colSpan={4} className="border border-slate-400 px-2 py-1.5 text-right">
                    Nilai Tertinggi / Terendah
                  </td>
                  {bundle.mapelList.map((m) => (
                    <td
                      key={m.id}
                      className="border border-slate-400 px-1.5 py-1.5 text-center font-mono text-[10px] tabular-nums"
                    >
                      {bundle.mapelStats[m.id]?.count
                        ? `${bundle.mapelStats[m.id].max}/${bundle.mapelStats[m.id].min}`
                        : '-'}
                    </td>
                  ))}
                  <td colSpan={6} className="border border-slate-400 bg-slate-100" />
                </tr>
              </>
            )}

            {bundle.rows.length === 0 && (
              <tr>
                <td
                  colSpan={10 + bundle.mapelList.length}
                  className="border border-slate-400 px-4 py-8 text-center text-slate-500"
                >
                  Belum ada siswa terdaftar di kelas ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-8 px-6 text-xs">
        <div>
          <p>Mengetahui,</p>
          <p>Kepala Sekolah,</p>
          <div className="h-14" />
          <p className="font-bold underline">
            {sek?.nama_kepala_sekolah || '( ........................................ )'}
          </p>
          {sek?.nip_kepala_sekolah && (
            <p className="font-mono text-[11px]">NIP. {sek.nip_kepala_sekolah}</p>
          )}
        </div>
        <div className="pl-24">
          <p>
            {tempat}, {tanggal}
          </p>
          <p>Wali Kelas,</p>
          <div className="h-14" />
          <p className="font-bold underline">
            {bundle.waliKelas?.nama_lengkap || '( ........................................ )'}
          </p>
          {bundle.waliKelas?.nip && (
            <p className="font-mono text-[11px]">NIP. {bundle.waliKelas.nip}</p>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. DATA MUTASI SISWA PREVIEW                                               */
/* -------------------------------------------------------------------------- */
export const MutasiPreview: React.FC<{
  sekolah?: IdentitasSekolahRecord;
  siswa?: SiswaRecord;
  kelas?: KelasRecord;
  mutasiForm: MutasiRecord;
  allMutasiList: Array<{ siswa?: SiswaRecord; kelasName: string; mutasi?: MutasiRecord }>;
  showRekap: boolean;
}> = ({ sekolah, siswa, kelas, mutasiForm, allMutasiList, showRekap }) => {
  const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Kota';
  const tanggal = formatIndoDate(mutasiForm.tanggal_mutasi || sekolah?.tanggal_terbit_rapor);

  return (
    <div className="space-y-8">
      <div
        className={`print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-10 shadow-sm ${
          showRekap && allMutasiList.length > 0 ? 'print-page-break' : ''
        }`}
      >
        {/* Kop Surat */}
        <div className="flex items-center gap-4 border-b-2 border-slate-900 pb-4">
          {sekolah?.logo_url && (
            <img
              src={sekolah.logo_url}
              alt="Logo Sekolah"
              referrerPolicy="no-referrer"
              className="h-16 w-16 shrink-0 object-contain"
            />
          )}
          <div className="flex-1 text-center">
            <h3 className="font-display text-base font-bold text-slate-900 uppercase">
              {sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
            </h3>
            <p className="mt-1 text-xs text-slate-600">{getAlamatSekolah(sekolah)}</p>
            {(sekolah?.telepon || sekolah?.email_sekolah) && (
              <p className="text-[11px] text-slate-500">
                {[sekolah.telepon ? `Telp. ${sekolah.telepon}` : '', sekolah.email_sekolah]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 text-center">
          <h4 className="font-display text-sm font-bold tracking-wide text-slate-900 uppercase underline">
            {mutasiForm.jenis_mutasi === 'Mutasi Masuk'
              ? 'Keterangan Pindah Sekolah (Mutasi Masuk)'
              : 'Keterangan Pindah Sekolah (Mutasi Keluar)'}
          </h4>
          <p className="mt-1 font-mono text-xs text-slate-600">
            Nomor: {mutasiForm.nomor_surat || '..... / ..... / .....'}
          </p>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-slate-800">
          Yang bertanda tangan di bawah ini, Kepala{' '}
          <span className="font-semibold">{sekolah?.nama_sekolah || 'Sekolah'}</span>, menerangkan
          bahwa peserta didik di bawah ini:
        </p>

        <table className="mt-4 w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            {[
              ['Nama Peserta Didik', siswa?.nama_lengkap || '-'],
              ['NIS / NISN', `${siswa?.nis || '-'} / ${siswa?.nisn || '-'}`],
              [
                'Tempat, Tanggal Lahir',
                `${siswa?.tempat_lahir || '-'}, ${formatIndoDate(siswa?.tanggal_lahir)}`,
              ],
              ['Jenis Kelamin', siswa?.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'],
              ['Nama Orang Tua / Wali', siswa?.nama_orang_tua || '-'],
              ['Jenis Mutasi', mutasiForm.jenis_mutasi],
              ['Tanggal Mutasi', formatIndoDate(mutasiForm.tanggal_mutasi)],
              [
                mutasiForm.jenis_mutasi === 'Mutasi Masuk'
                  ? 'Diterima di Kelas'
                  : 'Kelas yang Ditinggalkan',
                mutasiForm.kelas_ditinggalkan_diterima || kelas?.nama_kelas || '-',
              ],
              [
                mutasiForm.jenis_mutasi === 'Mutasi Masuk' ? 'Sekolah Asal' : 'Sekolah Tujuan',
                mutasiForm.sekolah_asal_tujuan || '-',
              ],
              ['Alasan Pindah', mutasiForm.alasan_pindah || '-'],
              ['Catatan', mutasiForm.catatan || '-'],
            ].map(([label, val]) => (
              <tr key={label}>
                <td className="w-52 border border-slate-300 bg-slate-50 px-3 py-2 font-medium text-slate-700">
                  {label}
                </td>
                <td className="border border-slate-300 px-3 py-2 font-semibold text-slate-900">
                  {val}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-10 grid grid-cols-2 gap-8 text-xs">
          <div>
            <p>&nbsp;</p>
            <p>Orang Tua / Wali Peserta Didik,</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {siswa?.nama_orang_tua || '( ........................................ )'}
            </p>
          </div>
          <div className="pl-12">
            <p>
              {tempat}, {tanggal}
            </p>
            <p>Kepala Sekolah,</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {sekolah?.nama_kepala_sekolah || '( ........................................ )'}
            </p>
            {sekolah?.nip_kepala_sekolah && (
              <p className="font-mono text-[11px]">NIP. {sekolah.nip_kepala_sekolah}</p>
            )}
          </div>
        </div>
      </div>

      {showRekap && (
        <div className="print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-8 shadow-sm">
          <h4 className="text-center font-display text-sm font-bold text-slate-900 uppercase">
            Daftar Rekapitulasi Data Mutasi Siswa
          </h4>
          <p className="mt-1 text-center text-xs text-slate-600">{sekolah?.nama_sekolah || '-'}</p>

          <table className="mt-4 w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th className="border border-slate-300 px-2 py-2 text-center">No</th>
                <th className="border border-slate-300 px-2 py-2 text-left">NIS/NISN</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Nama Siswa</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Kelas</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Jenis</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Tanggal</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Sekolah Asal/Tujuan</th>
                <th className="border border-slate-300 px-2 py-2 text-left">Alasan</th>
              </tr>
            </thead>
            <tbody>
              {allMutasiList.map((item, i) => (
                <tr key={item.siswa?.id || i}>
                  <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                    {i + 1}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-mono text-[11px]">
                    {item.siswa?.nis || '-'} / {item.siswa?.nisn || '-'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5 font-medium">
                    {item.siswa?.nama_lengkap || '-'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">{item.kelasName || '-'}</td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.mutasi?.jenis_mutasi || item.siswa?.status_siswa || 'Mutasi'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.mutasi?.tanggal_mutasi ? formatIndoDate(item.mutasi.tanggal_mutasi) : '-'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.mutasi?.sekolah_asal_tujuan || '-'}
                  </td>
                  <td className="border border-slate-300 px-2 py-1.5">
                    {item.mutasi?.alasan_pindah || '-'}
                  </td>
                </tr>
              ))}
              {allMutasiList.length === 0 && (
                <tr>
                  <td colSpan={8} className="border border-slate-300 px-4 py-6 text-center text-slate-500">
                    Belum ada siswa berstatus Mutasi/Pindah atau catatan mutasi tersimpan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. SERTIFIKAT PRESTASI PREVIEW (LANDSCAPE A4)                              */
/* -------------------------------------------------------------------------- */
export const SertifikatPrestasiPreview: React.FC<{
  sekolah?: IdentitasSekolahRecord;
  siswa?: SiswaRecord;
  kelas?: KelasRecord;
  prestasi: PrestasiRecord;
}> = ({ sekolah, siswa, kelas, prestasi }) => {
  const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Kota';
  const tanggal = formatIndoDate(prestasi.tanggal_sertifikat || sekolah?.tanggal_terbit_rapor);

  return (
    <div className="print-only-container mx-auto max-w-[1060px] rounded-xl border border-slate-300 bg-white p-6 shadow-sm">
      <div className="relative border-[6px] border-blue-900 p-2">
        <div className="border-2 border-amber-600 p-1">
          <div className="border border-blue-900 px-10 py-9 text-center">
            <div className="flex flex-col items-center">
              {sekolah?.logo_url ? (
                <img
                  src={sekolah.logo_url}
                  alt="Logo Sekolah"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 object-contain"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-amber-600 bg-amber-50 text-amber-700">
                  <Award className="h-7 w-7" />
                </div>
              )}
              <p className="mt-3 font-display text-xs font-bold tracking-[0.2em] text-blue-900 uppercase">
                {sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
              </p>
            </div>

            <h3 className="mt-4 font-display text-3xl font-bold tracking-wider text-slate-900 uppercase">
              Piagam Penghargaan
            </h3>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Nomor: {prestasi.nomor_sertifikat || '....../PRESTASI/......'}
            </p>

            <p className="mt-6 text-sm text-slate-700">
              Diberikan dengan penuh apresiasi kepada:
            </p>

            <p className="mt-2 font-display text-2xl font-bold tracking-wide text-blue-900 uppercase">
              {siswa?.nama_lengkap || 'Pilih Peserta Didik'}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              NIS / NISN: <span className="font-mono font-semibold">{siswa?.nis || '-'} / {siswa?.nisn || '-'}</span>
              {' · '}Kelas: <span className="font-semibold">{kelas?.nama_kelas || '-'}</span>
            </p>

            <p className="mt-6 text-sm text-slate-700">Atas prestasi yang diraih sebagai:</p>
            <p className="mt-1.5 font-display text-xl font-bold text-amber-700">
              {prestasi.peringkat || 'Siswa Berprestasi'}
            </p>
            <p className="mt-1 text-base font-bold text-slate-900">
              {prestasi.judul_prestasi || 'Prestasi Akademik / Non-Akademik'} · Tingkat{' '}
              {prestasi.tingkat}
            </p>
            {prestasi.penyelenggara && (
              <p className="mt-1.5 text-xs text-slate-600">
                Penyelenggara: <span className="font-medium">{prestasi.penyelenggara}</span>
              </p>
            )}
            {prestasi.keterangan && (
              <p className="mx-auto mt-2 max-w-2xl text-xs leading-relaxed text-slate-600">
                {prestasi.keterangan}
              </p>
            )}

            <div className="mt-10 grid grid-cols-2 gap-12 px-10 text-left text-xs">
              <div>
                <p>&nbsp;</p>
                <p>Pembina / Wali Kelas,</p>
                <div className="h-14" />
                <p className="font-bold underline">
                  {prestasi.nama_pembina || '( ........................................ )'}
                </p>
              </div>
              <div className="pl-28">
                <p>
                  {tempat}, {tanggal}
                </p>
                <p>Kepala Sekolah,</p>
                <div className="h-14" />
                <p className="font-bold underline">
                  {sekolah?.nama_kepala_sekolah || '( ........................................ )'}
                </p>
                {sekolah?.nip_kepala_sekolah && (
                  <p className="font-mono text-[11px]">NIP. {sekolah.nip_kepala_sekolah}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. BUKU INDUK SISWA PREVIEW                                                */
/* -------------------------------------------------------------------------- */
export const BukuIndukPreview: React.FC<{
  mode: 'individu' | 'daftar';
  sekolah?: IdentitasSekolahRecord;
  studentBundles: BukuIndukStudentBundle[];
  allStudents: Array<{ siswa: SiswaRecord; kelasName: string }>;
  filterLabel: string;
}> = ({ mode, sekolah, studentBundles, allStudents, filterLabel }) => {
  const tempat = sekolah?.tempat_terbit_rapor || sekolah?.kabupaten_kota || 'Kota';
  const tanggal = formatIndoDate(sekolah?.tanggal_terbit_rapor);

  if (mode === 'daftar') {
    return (
      <div className="print-only-container mx-auto max-w-[1160px] rounded-xl border border-slate-300 bg-white p-6 shadow-sm">
        <div className="border-b-2 border-slate-900 pb-3 text-center">
          <h3 className="font-display text-base font-bold text-slate-900 uppercase">
            Buku Induk Peserta Didik (Daftar Register)
          </h3>
          <p className="text-sm font-bold text-slate-800 uppercase">
            {sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Cakupan: <span className="font-semibold">{filterLabel}</span> · Total Tercatat:{' '}
            <span className="font-mono font-semibold tabular-nums">{allStudents.length}</span> Siswa
          </p>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th className="border border-slate-400 px-1.5 py-2 text-center">No</th>
                <th className="border border-slate-400 px-2 py-2 text-left">NIS</th>
                <th className="border border-slate-400 px-2 py-2 text-left">NISN</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Nama Peserta Didik</th>
                <th className="border border-slate-400 px-1.5 py-2 text-center">L/P</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Tempat, Tgl Lahir</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Agama</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Orang Tua / Wali</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Alamat</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Kelas</th>
                <th className="border border-slate-400 px-1.5 py-2 text-center">Masuk</th>
                <th className="border border-slate-400 px-2 py-2 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {allStudents.map(({ siswa, kelasName }, i) => (
                <tr key={siswa.id} className="hover:bg-slate-50">
                  <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                    {i + 1}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 font-mono">{siswa.nis || '-'}</td>
                  <td className="border border-slate-400 px-2 py-1.5 font-mono">{siswa.nisn || '-'}</td>
                  <td className="border border-slate-400 px-2 py-1.5 font-semibold text-slate-900">
                    {siswa.nama_lengkap}
                  </td>
                  <td className="border border-slate-400 px-1.5 py-1.5 text-center">
                    {siswa.jenis_kelamin || 'L'}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {siswa.tempat_lahir || '-'}, {formatIndoDate(siswa.tanggal_lahir)}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">{siswa.agama || '-'}</td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {siswa.nama_orang_tua || '-'}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">{siswa.alamat || '-'}</td>
                  <td className="border border-slate-400 px-2 py-1.5">{kelasName || '-'}</td>
                  <td className="border border-slate-400 px-1.5 py-1.5 text-center font-mono tabular-nums">
                    {siswa.tahun_masuk || '-'}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5">
                    {siswa.status_siswa || 'Aktif'}
                  </td>
                </tr>
              ))}
              {allStudents.length === 0 && (
                <tr>
                  <td colSpan={12} className="border border-slate-400 px-4 py-8 text-center text-slate-500">
                    Tidak ada data siswa pada filter yang dipilih.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-8 flex justify-end px-6 text-xs">
          <div className="w-64">
            <p>
              {tempat}, {tanggal}
            </p>
            <p>Kepala Sekolah,</p>
            <div className="h-14" />
            <p className="font-bold underline">
              {sekolah?.nama_kepala_sekolah || '( ........................................ )'}
            </p>
            {sekolah?.nip_kepala_sekolah && (
              <p className="font-mono text-[11px]">NIP. {sekolah.nip_kepala_sekolah}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Mode Individu
  return (
    <div className="space-y-8">
      {studentBundles.map((b, idx) => {
        const s = b.siswa;
        const tahunMap = new Map(b.tahunAjaranList.map((t) => [t.id, t.tahun_ajaran]));
        const semMap = new Map(b.semesterList.map((sem) => [sem.id, sem.nama_semester]));
        const mapelMap = new Map(b.mapelList.map((m) => [m.id, m.nama_mapel]));

        return (
          <div
            key={s.id}
            className={`print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-8 shadow-sm ${
              idx < studentBundles.length - 1 ? 'print-page-break' : ''
            }`}
          >
            <div className="border-b-2 border-slate-900 pb-3 text-center">
              <h3 className="font-display text-base font-bold text-slate-900 uppercase">
                Lembar Buku Induk Peserta Didik
              </h3>
              <p className="text-sm font-bold text-slate-800 uppercase">
                {b.sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
              </p>
              <p className="mt-0.5 font-mono text-xs text-slate-600">
                NIS: {s.nis || '-'} · NISN: {s.nisn || '-'}
              </p>
            </div>

            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                I. Data Pribadi &amp; Orang Tua Peserta Didik
              </h4>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <tbody>
                  <tr>
                    <td className="w-40 border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Nama Lengkap
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                      {s.nama_lengkap}
                    </td>
                    <td className="w-32 border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Kelas Saat Ini
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                      {b.kelas?.nama_kelas || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      NIS / NISN
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                      {s.nis || '-'} / {s.nisn || '-'}
                    </td>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Tahun Masuk
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-mono">
                      {s.tahun_masuk || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Tempat, Tgl Lahir
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {s.tempat_lahir || '-'}, {formatIndoDate(s.tanggal_lahir)}
                    </td>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Jenis Kelamin / Agama
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {s.jenis_kelamin === 'P' ? 'Perempuan' : 'Laki-laki'} / {s.agama || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Orang Tua / Wali
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5">
                      {s.nama_orang_tua || '-'} ({s.no_telepon_orang_tua || '-'})
                    </td>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Status Siswa
                    </td>
                    <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                      {s.status_siswa || 'Aktif'}
                      {b.mutasi ? ` (${b.mutasi.jenis_mutasi} - ${b.mutasi.tanggal_mutasi || '-'})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-medium">
                      Alamat Lengkap
                    </td>
                    <td colSpan={3} className="border border-slate-300 px-2.5 py-1.5">
                      {s.alamat || '-'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                II. Rekapitulasi Nilai Hasil Belajar Lintas Semester
              </h4>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Tahun Ajaran / Semester
                    </th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Mata Pelajaran
                    </th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Formatif</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Sumatif</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Nilai Akhir</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Predikat</th>
                  </tr>
                </thead>
                <tbody>
                  {b.nilaiList.length > 0 ? (
                    b.nilaiList.map((n) => (
                      <tr key={n.id}>
                        <td className="border border-slate-300 px-2.5 py-1.5">
                          {tahunMap.get(n.tahun_ajaran_id) || n.tahun_ajaran_id || '-'} · Sem{' '}
                          {semMap.get(n.semester_id) || n.semester_id || '-'}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-1.5 font-medium">
                          {mapelMap.get(n.mapel_id) || n.mapel_id}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                          {n.nilai_formatif || '-'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                          {n.nilai_sumatif || '-'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-bold tabular-nums">
                          {n.nilai_akhir || '-'}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                          {n.predikat || '-'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={6}
                        className="border border-slate-300 px-3 py-4 text-center text-slate-500"
                      >
                        Belum ada riwayat nilai tercatat untuk peserta didik ini.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-5">
              <h4 className="mb-2 text-xs font-bold text-slate-900 uppercase">
                III. Riwayat Kehadiran &amp; Keputusan Kenaikan/Kelulusan
              </h4>
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-900">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">Periode</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Sakit</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Izin</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Alpa</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                      Keputusan Wali Kelas
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {b.absensiList.length > 0 ? (
                    b.absensiList.map((a) => {
                      const cat = b.catatanList.find(
                        (c) =>
                          c.tahun_ajaran_id === a.tahun_ajaran_id &&
                          c.semester_id === a.semester_id
                      );
                      return (
                        <tr key={a.id}>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {tahunMap.get(a.tahun_ajaran_id) || '-'} · Sem{' '}
                            {semMap.get(a.semester_id) || '-'}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                            {a.sakit || '0'} hr
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                            {a.izin || '0'} hr
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-center font-mono tabular-nums">
                            {a.tanpa_keterangan || '0'} hr
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5">
                            {cat?.keputusan_naik_kelas || '-'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="border border-slate-300 px-3 py-3 text-center text-slate-500"
                      >
                        Belum ada riwayat absensi tercatat.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex items-end justify-between px-4">
              <div className="flex h-32 w-24 flex-col items-center justify-center border border-slate-400 text-[11px] text-slate-500">
                <span>Pas Foto</span>
                <span>3 x 4 cm</span>
              </div>
              <div className="w-64 text-xs">
                <p>
                  {tempat}, {tanggal}
                </p>
                <p>Kepala Sekolah,</p>
                <div className="h-14" />
                <p className="font-bold underline">
                  {b.sekolah?.nama_kepala_sekolah || '( ........................................ )'}
                </p>
                {b.sekolah?.nip_kepala_sekolah && (
                  <p className="font-mono text-[11px]">NIP. {b.sekolah.nip_kepala_sekolah}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. RAPOR KOKURIKULER PREVIEW (8 DIMENSI PROFIL LULUSAN)                    */
/* -------------------------------------------------------------------------- */
export const KokurikulerPreview: React.FC<{ bundles: KokurikulerReportBundle[] }> = ({
  bundles,
}) => {
  const dimMap = new Map<string, (typeof DIMENSI_PROFIL_LULUSAN)[number]>(
    DIMENSI_PROFIL_LULUSAN.map((d) => [d.id, d])
  );
  const predikatLabelMap = new Map<string, string>(
    PREDIKAT_PROYEK_OPTIONS.map((p) => [p.kode, p.label])
  );

  return (
    <div className="space-y-8">
      {bundles.map((b, bIdx) => {
        const tempat = b.sekolah?.tempat_terbit_rapor || b.sekolah?.kabupaten_kota || 'Kota';
        const tanggal = formatIndoDate(b.sekolah?.tanggal_terbit_rapor);
        const nilaiByProyek = new Map(b.nilaiProyekList.map((n) => [n.proyek_id, n]));

        return (
          <div
            key={b.siswa.id}
            className={`print-only-container mx-auto max-w-[820px] rounded-xl border border-slate-300 bg-white p-8 shadow-sm ${
              bIdx < bundles.length - 1 ? 'print-page-break' : ''
            }`}
          >
            {/* Header */}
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
                  Rapor Kokurikuler Peserta Didik
                </h3>
                <p className="text-sm font-bold text-slate-800 uppercase">
                  {b.sekolah?.nama_sekolah || 'IDENTITAS SEKOLAH BELUM DIATUR'}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  {getAlamatSekolah(b.sekolah)}
                  {b.sekolah?.npsn ? ` · NPSN: ${b.sekolah.npsn}` : ''}
                </p>
              </div>
            </div>

            {/* Identitas Siswa */}
            <div className="mt-5 grid gap-x-8 gap-y-1.5 text-xs sm:grid-cols-2">
              <div className="flex">
                <span className="w-32 text-slate-600">Nama Peserta Didik</span>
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

            {/* Daftar Proyek & Capaian Dimensi */}
            <div className="mt-6 space-y-6">
              {b.proyekList.length === 0 ? (
                <div className="border border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  Belum ada proyek kokurikuler yang dibuat oleh Wali Kelas untuk kelas/periode ini.
                </div>
              ) : (
                b.proyekList.map((proyek, pIdx) => {
                  const nilai = nilaiByProyek.get(proyek.id);
                  return (
                    <div key={proyek.id} className="space-y-2.5">
                      <div className="border border-slate-400 bg-slate-50 px-3 py-2.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="text-xs font-bold text-slate-900 uppercase">
                            Proyek {pIdx + 1}: {proyek.judul_proyek}
                          </h4>
                          <span className="text-[11px] font-semibold text-slate-600">
                            Tema: {proyek.tema || '-'}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">
                          {proyek.deskripsi_proyek}
                        </p>
                      </div>

                      <table className="w-full border-collapse border border-slate-400 text-xs">
                        <thead>
                          <tr className="bg-slate-100 text-slate-900">
                            <th className="w-8 border border-slate-400 px-2 py-1.5 text-center">
                              No
                            </th>
                            <th className="border border-slate-400 px-2.5 py-1.5 text-left">
                              Dimensi Profil Lulusan
                            </th>
                            <th className="w-11 border border-slate-400 px-1.5 py-1.5 text-center">
                              BB
                            </th>
                            <th className="w-11 border border-slate-400 px-1.5 py-1.5 text-center">
                              MB
                            </th>
                            <th className="w-11 border border-slate-400 px-1.5 py-1.5 text-center">
                              BSH
                            </th>
                            <th className="w-11 border border-slate-400 px-1.5 py-1.5 text-center">
                              SB
                            </th>
                            <th className="w-40 border border-slate-400 px-2.5 py-1.5 text-left">
                              Predikat Capaian
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {proyek.dimensi_ids.map((dimId, dIdx) => {
                            const dim = dimMap.get(dimId);
                            const code = nilai?.nilai_dimensi?.[dimId] || '';
                            return (
                              <tr key={dimId}>
                                <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                                  {dIdx + 1}
                                </td>
                                <td className="border border-slate-400 px-2.5 py-1.5 font-medium text-slate-900">
                                  {dim ? `${dim.nomor}. ${dim.label}` : dimId}
                                </td>
                                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold text-rose-700">
                                  {code === 'BB' ? '✓' : ''}
                                </td>
                                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold text-amber-700">
                                  {code === 'MB' ? '✓' : ''}
                                </td>
                                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold text-blue-700">
                                  {code === 'BSH' ? '✓' : ''}
                                </td>
                                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold text-emerald-700">
                                  {code === 'SB' ? '✓' : ''}
                                </td>
                                <td className="border border-slate-400 px-2.5 py-1.5 text-slate-700">
                                  {code ? predikatLabelMap.get(code) || code : '-'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="border border-slate-400 bg-white p-3 text-xs">
                        <div className="font-bold text-slate-900">Catatan Proses:</div>
                        <p className="mt-1 leading-relaxed text-slate-700">
                          {nilai?.catatan_proses || '-'}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Keterangan Skala */}
            <div className="mt-5 border-t border-slate-300 pt-2.5 text-[11px] text-slate-600">
              <span className="font-bold text-slate-800">Keterangan Penilaian:</span> BB = Butuh
              Bimbingan · MB = Mulai Berkembang · BSH = Berkembang Sesuai Harapan · SB = Sangat
              Berkembang
            </div>

            {/* Tanda Tangan */}
            <div className="mt-7 grid grid-cols-2 gap-8 text-xs">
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
    </div>
  );
};
