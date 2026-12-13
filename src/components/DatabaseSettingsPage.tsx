import React, { useRef, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Link2,
  PlusCircle,
  RefreshCw,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  ALL_SHEET_NAMES,
  SHEET_HEADERS,
  extractSpreadsheetId,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import { apiClient, type PendingMutation } from '../lib/apiClient';
import type { ConfirmDialogState } from './ConfirmModal';

interface DatabaseSettingsPageProps {
  snapshot: WorkspaceSnapshot;
  isSyncing: boolean;
  isOnline: boolean;
  pendingQueue: PendingMutation[];
  onConnectSpreadsheet: (idOrUrl: string) => Promise<void>;
  onCreateSpreadsheet: (title: string) => Promise<void>;
  onManualSync: () => Promise<void>;
  onFlushQueue: () => Promise<void>;
  onRefreshSnapshot: () => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const DatabaseSettingsPage: React.FC<DatabaseSettingsPageProps> = ({
  snapshot,
  isSyncing,
  isOnline,
  pendingQueue,
  onConnectSpreadsheet,
  onCreateSpreadsheet,
  onManualSync,
  onFlushQueue,
  onRefreshSnapshot,
  onOpenConfirm,
  onNotify,
}) => {
  const [spreadsheetUrl, setSpreadsheetUrl] = useState(snapshot.spreadsheetUrl || '');
  const [spreadsheetId, setSpreadsheetId] = useState(snapshot.spreadsheetId || '');
  const [newTitle, setNewTitle] = useState('e-RAPOR DIGITAL — Database Baru');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    connected: boolean;
    latencyMs: number;
    title: string;
    existingSheetsCount: number;
    totalRequiredSheets: number;
    testedAt: string;
  } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = snapshot.currentUser.role === 'Administrator';

  const handleUrlChange = (val: string) => {
    setSpreadsheetUrl(val);
    const extracted = extractSpreadsheetId(val);
    if (extracted) {
      setSpreadsheetId(extracted);
    }
  };

  const handleTestConnection = async () => {
    const targetId = extractSpreadsheetId(spreadsheetId || spreadsheetUrl);
    if (!targetId) {
      onNotify('error', 'Spreadsheet ID tidak valid', 'Masukkan URL atau Spreadsheet ID terlebih dahulu.');
      return;
    }
    setTesting(true);
    try {
      const res = await apiClient.testConnection(targetId);
      setTestResult(res);
      onNotify(
        'success',
        'Koneksi Google Spreadsheet Berhasil',
        `${res.title} · ${res.existingSheetsCount}/${res.totalRequiredSheets} sheet siap (${res.latencyMs} ms)`
      );
    } catch (err) {
      onNotify(
        'error',
        'Uji Koneksi Gagal',
        err instanceof Error ? err.message : 'Tidak dapat terhubung ke Spreadsheet.'
      );
    } finally {
      setTesting(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      const data = await apiClient.exportBackup(snapshot.spreadsheetId);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-erapor-${snapshot.spreadsheetId.slice(0, 8)}-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify('success', 'Cadangan Database Diunduh', 'Seluruh 19 sheet telah diekspor ke file JSON.');
    } catch (err) {
      onNotify(
        'error',
        'Gagal Mengunduh Cadangan',
        err instanceof Error ? err.message : 'Terjadi kesalahan.'
      );
    }
  };

  const handleRestoreFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { sheets?: Record<string, unknown[]>; exportedAt?: string };
      if (!parsed.sheets || typeof parsed.sheets !== 'object') {
        onNotify('error', 'Format File Tidak Valid', 'File JSON tidak mengandung struktur sheet e-RAPOR.');
        return;
      }

      const sheetCount = Object.keys(parsed.sheets).length;
      const totalRows = Object.values(parsed.sheets).reduce(
        (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
        0
      );

      onOpenConfirm({
        open: true,
        title: 'Pulihkan Database dari Cadangan JSON?',
        description:
          'Pemulihan akan menimpa data pada Google Spreadsheet yang sedang terhubung dengan isi file cadangan ini.',
        details: [
          `File: ${file.name}`,
          `Jumlah Sheet: ${sheetCount}`,
          `Total Baris Data: ${totalRows}`,
          parsed.exportedAt ? `Tanggal Cadangan: ${new Date(parsed.exportedAt).toLocaleString('id-ID')}` : '',
        ].filter(Boolean),
        confirmLabel: 'Ya, Pulihkan Data',
        variant: 'danger',
        onConfirm: async () => {
          setRestoring(true);
          try {
            const res = await apiClient.restoreBackup(snapshot.spreadsheetId, parsed.sheets!);
            await onRefreshSnapshot();
            onNotify(
              'success',
              'Pemulihan Database Berhasil',
              `${res.restoredSheets} sheet (${res.restoredRows} baris) telah dipulihkan ke Google Spreadsheet.`
            );
          } catch (err) {
            onNotify(
              'error',
              'Gagal Memulihkan Database',
              err instanceof Error ? err.message : 'Terjadi kesalahan saat pemulihan.'
            );
          } finally {
            setRestoring(false);
          }
        },
      });
    } catch {
      onNotify('error', 'Gagal Membaca File Backup', 'Pastikan file berformat JSON yang valid.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Status Summary */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">Pengaturan Database Google Spreadsheet</h2>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isOnline ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`}
                />
                {isOnline ? 'Terhubung ke Google Sheets' : 'Koneksi Terputus (Mode Antrean)'}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Spreadsheet aktif: <span className="font-semibold text-slate-900">{snapshot.spreadsheetTitle}</span>
              <span className="mx-2 text-slate-300">·</span>
              Sinkronisasi terakhir:{' '}
              <span className="font-mono text-xs text-slate-700 tabular-nums">
                {new Date(snapshot.lastSyncedAt).toLocaleString('id-ID')}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {snapshot.spreadsheetUrl && (
            <a
              href={snapshot.spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-4 w-4" />
              Buka di Google Sheets
            </a>
          )}
          <button
            type="button"
            disabled={isSyncing}
            onClick={onManualSync}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            {isSyncing ? 'Menyinkronkan...' : 'Sinkronisasi Sekarang'}
          </button>
        </div>
      </div>

      {/* Pending Offline Queue Banner */}
      {pendingQueue.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div className="flex items-center gap-3">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-amber-700" />
            ) : (
              <WifiOff className="h-5 w-5 text-amber-700" />
            )}
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {pendingQueue.length} Perubahan Menunggu Dikirim ke Google Spreadsheet
              </p>
              <p className="text-xs text-amber-800">
                Perubahan berikut tersimpan sementara di antrean aman dan belum masuk ke server.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={onFlushQueue}
            className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
          >
            Kirim Ulang Antrean ({pendingQueue.length})
          </button>
        </div>
      )}

      {/* Connection Form & Create New */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h3 className="text-base font-bold text-slate-900">Koneksi Google Spreadsheet</h3>
          <p className="mt-1 text-xs text-slate-600">
            Masukkan URL atau ID Google Spreadsheet pusat penyimpanan sekolah. Pastikan akun Google
            Anda memiliki izin Editor.
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                URL Google Spreadsheet
              </label>
              <input
                type="url"
                value={spreadsheetUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/1ABC.../edit"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Spreadsheet ID</label>
              <input
                type="text"
                value={spreadsheetId}
                onChange={(e) => setSpreadsheetId(e.target.value)}
                placeholder="Contoh: 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                className="mt-1.5 w-full rounded-lg border border-slate-300 font-mono text-sm text-slate-900 px-3.5 py-2 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSyncing || !extractSpreadsheetId(spreadsheetId || spreadsheetUrl)}
                onClick={() => {
                  const target = extractSpreadsheetId(spreadsheetId || spreadsheetUrl);
                  onOpenConfirm({
                    open: true,
                    title: 'Hubungkan ke Google Spreadsheet Ini?',
                    description:
                      'Aplikasi akan memverifikasi akses, memeriksa 19 sheet standar e-RAPOR, dan membuat sheet yang belum ada beserta kolom header-nya.',
                    details: [`Spreadsheet ID: ${target}`],
                    confirmLabel: 'Hubungkan Spreadsheet',
                    variant: 'primary',
                    onConfirm: async () => {
                      await onConnectSpreadsheet(target);
                    },
                  });
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Link2 className="h-4 w-4" />
                Hubungkan Spreadsheet
              </button>

              <button
                type="button"
                disabled={testing || !extractSpreadsheetId(spreadsheetId || spreadsheetUrl)}
                onClick={handleTestConnection}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Activity className="h-4 w-4" />
                {testing ? 'Menguji...' : 'Uji Koneksi'}
              </button>
            </div>

            {testResult && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>Koneksi terverifikasi ({testResult.latencyMs} ms)</span>
                </div>
                <p className="mt-1 text-emerald-800">
                  Spreadsheet: {testResult.title} · Sheet valid: {testResult.existingSheetsCount}/
                  {testResult.totalRequiredSheets}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Create New + Backup/Restore */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">Buat Spreadsheet Baru</h3>
            <p className="mt-1 text-xs text-slate-600">
              Buat file database Google Spreadsheet baru lengkap dengan 19 sheet e-RAPOR.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                disabled={isSyncing || !newTitle.trim()}
                onClick={() =>
                  onOpenConfirm({
                    open: true,
                    title: 'Buat Database Spreadsheet Baru?',
                    description: `File baru "${newTitle.trim()}" akan dibuat di Google Drive Anda dengan 19 sheet terstruktur dan langsung dihubungkan.`,
                    confirmLabel: 'Buat & Hubungkan',
                    variant: 'primary',
                    onConfirm: async () => {
                      await onCreateSpreadsheet(newTitle.trim());
                    },
                  })
                }
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-700 bg-white px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                Buat Spreadsheet Baru
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">Cadangan &amp; Pemulihan (Backup)</h3>
            <p className="mt-1 text-xs text-slate-600">
              Unduh seluruh data 19 sheet dalam format JSON sebagai cadangan berkala, atau pulihkan
              dari file cadangan.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Unduh Backup JSON
              </button>

              {isAdmin && (
                <>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleRestoreFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                    {restoring ? 'Memulihkan...' : 'Pulihkan dari JSON'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 19-Sheet Health Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Struktur 19 Sheet Google Spreadsheet
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Kelengkapan sheet terdeteksi: {snapshot.sheetHealth.existingCount}/
              {snapshot.sheetHealth.totalRequired} sheet aktif.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="px-3 py-2.5">No</th>
                <th className="px-3 py-2.5">Nama Sheet</th>
                <th className="px-3 py-2.5">Jumlah Kolom</th>
                <th className="px-3 py-2.5 text-right">Jumlah Baris Data</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ALL_SHEET_NAMES.map((sheetName, idx) => {
                const count = (snapshot.data[sheetName] || []).length;
                const isMissing = snapshot.sheetHealth.missingSheets.includes(sheetName);
                return (
                  <tr key={sheetName} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-mono text-xs text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs font-semibold text-slate-900">
                      {sheetName}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-slate-600 tabular-nums">
                      {SHEET_HEADERS[sheetName].length} kolom
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-xs font-semibold text-slate-800 tabular-nums">
                      {count}
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {isMissing ? (
                        <span className="font-medium text-red-600">Belum Dibuat</span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Siap
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Log Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-bold text-slate-900">Log Aktivitas Sinkronisasi Terbaru</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-3 py-2">Waktu</th>
                <th className="px-3 py-2">Pengguna</th>
                <th className="px-3 py-2">Peran</th>
                <th className="px-3 py-2">Aksi</th>
                <th className="px-3 py-2">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.data.LOG_AKTIVITAS.slice()
                .reverse()
                .slice(0, 15)
                .map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600 tabular-nums">
                      {new Date(log.waktu).toLocaleString('id-ID')}
                    </td>
                    <td className="px-3 py-2 text-slate-800">{log.pengguna_email}</td>
                    <td className="px-3 py-2 text-slate-600">{log.peran}</td>
                    <td className="px-3 py-2 font-mono font-medium text-blue-700">{log.aksi}</td>
                    <td className="px-3 py-2 text-slate-700">{log.ringkasan}</td>
                  </tr>
                ))}
              {snapshot.data.LOG_AKTIVITAS.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                    Belum ada catatan aktivitas di Spreadsheet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
