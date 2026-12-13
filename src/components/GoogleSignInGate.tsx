import React, { useState } from 'react';
import {
  Database,
  FileSpreadsheet,
  GraduationCap,
  Link2,
  PlusCircle,
  ShieldCheck,
} from 'lucide-react';
import { extractSpreadsheetId } from '../shared/sheetsSchema';

import type { AuthProfile } from '../lib/googleAuth';

interface GoogleSignInGateProps {
  isAuthenticated: boolean;
  userEmail?: string;
  rememberedUser?: AuthProfile | null;
  isSigningIn: boolean;
  isConnecting: boolean;
  authError: string | null;
  initialSpreadsheetInput: string;
  onGoogleSignIn: (loginHint?: string) => void;
  onDirectOAuthSignIn: (loginHint?: string) => void;
  onClearRememberedUser?: () => void;
  onConnectExisting: (idOrUrl: string) => void;
  onCreateNew: (title: string) => void;
  onLogout: () => void;
}

export const GoogleSignInGate: React.FC<GoogleSignInGateProps> = ({
  isAuthenticated,
  userEmail,
  rememberedUser,
  isSigningIn,
  isConnecting,
  authError,
  initialSpreadsheetInput,
  onGoogleSignIn,
  onDirectOAuthSignIn,
  onClearRememberedUser,
  onConnectExisting,
  onCreateNew,
  onLogout,
}) => {
  const [urlOrId, setUrlOrId] = useState(initialSpreadsheetInput);
  const [newTitle, setNewTitle] = useState('e-RAPOR DIGITAL — Database Sekolah');

  const parsedId = extractSpreadsheetId(urlOrId);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-4xl">
        <div className="grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
          {/* Left Panel: Architectural Info */}
          <div className="flex flex-col justify-between bg-slate-900 p-8 text-white lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-lg font-bold tracking-tight text-white">e-RAPOR DIGITAL</h1>
                  <p className="text-xs text-slate-300">Sistem Rapor Berbasis Google Sheets</p>
                </div>
              </div>

              <h2 className="mt-8 text-2xl font-bold leading-snug text-white">
                Pusat Data Nilai &amp; Rapor Terintegrasi Google Spreadsheet
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Seluruh identitas sekolah, data guru, siswa, rombongan belajar, pengolahan nilai,
                capaian kompetensi, hingga rapor PDF tersimpan permanen di Google Spreadsheet Anda.
              </p>

              <div className="mt-8 space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Database className="h-4 w-4 shrink-0 text-blue-400" />
                  <span>19 Sheet terstruktur otomatis dengan validasi kolom</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-blue-400" />
                  <span>Kontrol akses peran terverifikasi di backend</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="h-4 w-4 shrink-0 text-blue-400" />
                  <span>Sinkronisasi batch dua arah &amp; cadangan JSON</span>
                </div>
              </div>
            </div>

            <p className="mt-8 text-xs text-slate-400">
              Data tetap aman walaupun browser ditutup atau perangkat diganti.
            </p>
          </div>

          {/* Right Panel: Sign-in or Spreadsheet Connect */}
          <div className="flex flex-col justify-center p-8 lg:col-span-7">
            {!isAuthenticated ? (
              <div>
                <h3 className="text-xl font-bold text-slate-900">Masuk ke Akun Sekolah</h3>
                <p className="mt-2 text-sm text-slate-600">
                  Masuk menggunakan akun Google untuk menghubungkan aplikasi dengan Google
                  Spreadsheet sekolah Anda secara aman.
                </p>

                {authError && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {authError}
                  </div>
                )}

                {rememberedUser?.email && (
                  <div className="mt-5 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-blue-800 uppercase">
                          Akun Terakhir Terhubung
                        </p>
                        <p className="truncate text-sm font-bold text-slate-900">
                          {rememberedUser.displayName}
                        </p>
                        <p className="truncate text-xs text-slate-600">{rememberedUser.email}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isSigningIn}
                          onClick={() => onGoogleSignIn(rememberedUser.email)}
                          className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                        >
                          {isSigningIn ? 'Menyambungkan...' : 'Lanjutkan Sesi'}
                        </button>
                        {onClearRememberedUser && (
                          <button
                            type="button"
                            disabled={isSigningIn}
                            onClick={onClearRememberedUser}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Ganti Akun
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => onGoogleSignIn()}
                    className="gsi-material-button w-full sm:w-auto"
                  >
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg
                          version="1.1"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 48 48"
                          style={{ display: 'block' }}
                        >
                          <path
                            fill="#EA4335"
                            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                          />
                          <path
                            fill="#4285F4"
                            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                          />
                          <path
                            fill="#34A853"
                            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                          />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {isSigningIn ? 'Menghubungkan akun...' : 'Sign in with Google'}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => onDirectOAuthSignIn(rememberedUser?.email)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Masuk Alternatif (Google OAuth)
                  </button>
                </div>

                <p className="mt-4 text-xs text-slate-500">
                  Pastikan pop-up browser diizinkan. Sesi login akan tersimpan otomatis saat halaman di-reload selama izin token Google aktif.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Akun Google Aktif</p>
                    <p className="text-sm font-semibold text-slate-900">{userEmail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Ganti Akun
                  </button>
                </div>

                {authError && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {authError}
                  </div>
                )}

                <div className="mt-5 space-y-6">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      1. Hubungkan Google Spreadsheet yang Sudah Ada
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Tempel URL lengkap Google Spreadsheet atau Spreadsheet ID. Aplikasi akan
                      otomatis memeriksa dan menyiapkan 19 sheet yang dibutuhkan.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={urlOrId}
                        onChange={(e) => setUrlOrId(e.target.value)}
                        placeholder="https://docs.google.com/spreadsheets/d/..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!parsedId || isConnecting}
                        onClick={() => onConnectExisting(parsedId)}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                      >
                        <Link2 className="h-4 w-4" />
                        {isConnecting ? 'Menghubungkan...' : 'Hubungkan Spreadsheet'}
                      </button>
                    </div>
                    {urlOrId && !parsedId && (
                      <p className="mt-1.5 text-xs text-red-600">
                        Format URL atau Spreadsheet ID tidak dikenali.
                      </p>
                    )}
                  </div>

                  <div className="border-t border-slate-200 pt-5">
                    <h3 className="text-base font-bold text-slate-900">
                      2. Atau Buat Database Spreadsheet Baru
                    </h3>
                    <p className="mt-1 text-xs text-slate-600">
                      Membuat file Google Spreadsheet baru di akun Google Anda lengkap dengan 19
                      sheet standar e-RAPOR DIGITAL.
                    </p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Nama file Spreadsheet baru"
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isConnecting || !newTitle.trim()}
                        onClick={() => onCreateNew(newTitle.trim())}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                      >
                        <PlusCircle className="h-4 w-4" />
                        Buat Spreadsheet Baru
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
