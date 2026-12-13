import React, { useEffect, useState } from 'react';
import { Building2, Save, Trash2, Upload } from 'lucide-react';
import {
  SHEET_NAMES,
  type IdentitasSekolahRecord,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface SchoolProfilePageProps {
  snapshot: WorkspaceSnapshot;
  canEdit: boolean;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.IDENTITAS_SEKOLAH,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.IDENTITAS_SEKOLAH,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const emptyForm = (): Partial<IdentitasSekolahRecord> => ({
  id: 'SEK_UTAMA',
  nama_sekolah: '',
  npsn: '',
  alamat: '',
  desa_kelurahan: '',
  kecamatan: '',
  kabupaten_kota: '',
  provinsi: '',
  kode_pos: '',
  telepon: '',
  email_sekolah: '',
  website: '',
  nama_kepala_sekolah: '',
  nip_kepala_sekolah: '',
  tempat_terbit_rapor: '',
  tanggal_terbit_rapor: '',
  logo_url: '',
});

export const SchoolProfilePage: React.FC<SchoolProfilePageProps> = ({
  snapshot,
  canEdit,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const existing = snapshot.data.IDENTITAS_SEKOLAH[0];
  const [form, setForm] = useState<Partial<IdentitasSekolahRecord>>(
    existing ? { ...existing } : emptyForm()
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(existing ? { ...existing } : emptyForm());
  }, [existing]);

  const handleChange = (field: keyof IdentitasSekolahRecord, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 160;
        const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/png', 0.85);
        if (dataUrl.length > 40000) {
          const jpgUrl = canvas.toDataURL('image/jpeg', 0.75);
          handleChange('logo_url', jpgUrl);
        } else {
          handleChange('logo_url', dataUrl);
        }
        onNotify('info', 'Logo Diproses', 'Logo sekolah siap disimpan ke Google Spreadsheet.');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nama_sekolah?.trim()) {
      onNotify('error', 'Validasi Gagal', 'Nama sekolah wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.IDENTITAS_SEKOLAH, [form]);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Identitas Sekolah</h2>
            <p className="text-xs text-slate-600">
              Data kop rapor, kepala sekolah, dan alamat resmi tersimpan pada sheet IDENTITAS_SEKOLAH.
            </p>
          </div>
        </div>
        {canEdit && existing && (
          <button
            type="button"
            onClick={() =>
              onOpenConfirm({
                open: true,
                title: 'Hapus Data Identitas Sekolah?',
                description:
                  'Menghapus identitas sekolah akan mengosongkan kop surat dan nama kepala sekolah pada cetakan rapor.',
                details: [`Sekolah: ${existing.nama_sekolah}`],
                confirmLabel: 'Hapus Identitas',
                variant: 'danger',
                onConfirm: async () => {
                  await onDeleteRecords(SHEET_NAMES.IDENTITAS_SEKOLAH, [existing.id]);
                  setForm(emptyForm());
                },
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" />
            Hapus Data Sekolah
          </button>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Sekolah *</label>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={form.nama_sekolah || ''}
              onChange={(e) => handleChange('nama_sekolah', e.target.value)}
              placeholder="Contoh: SMA Negeri 1 Nusantara"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">NPSN</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.npsn || ''}
              onChange={(e) => handleChange('npsn', e.target.value)}
              placeholder="8 digit NPSN"
              className="mt-1.5 w-full rounded-lg border border-slate-300 font-mono px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Alamat Lengkap</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.alamat || ''}
              onChange={(e) => handleChange('alamat', e.target.value)}
              placeholder="Jl. Pendidikan No. 10"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Desa / Kelurahan</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.desa_kelurahan || ''}
              onChange={(e) => handleChange('desa_kelurahan', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Kecamatan</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.kecamatan || ''}
              onChange={(e) => handleChange('kecamatan', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Kabupaten / Kota</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.kabupaten_kota || ''}
              onChange={(e) => handleChange('kabupaten_kota', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Provinsi</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.provinsi || ''}
              onChange={(e) => handleChange('provinsi', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Kode Pos</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.kode_pos || ''}
              onChange={(e) => handleChange('kode_pos', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 font-mono px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Nomor Telepon</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.telepon || ''}
              onChange={(e) => handleChange('telepon', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Email Sekolah</label>
            <input
              type="email"
              disabled={!canEdit}
              value={form.email_sekolah || ''}
              onChange={(e) => handleChange('email_sekolah', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Website</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.website || ''}
              onChange={(e) => handleChange('website', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="border-t border-slate-200 pt-4 md:col-span-2">
            <h3 className="text-sm font-bold text-slate-900">Kepala Sekolah &amp; Penerbitan Rapor</h3>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Kepala Sekolah</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.nama_kepala_sekolah || ''}
              onChange={(e) => handleChange('nama_kepala_sekolah', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">NIP Kepala Sekolah</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.nip_kepala_sekolah || ''}
              onChange={(e) => handleChange('nip_kepala_sekolah', e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 font-mono px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Tempat Terbit Rapor</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.tempat_terbit_rapor || ''}
              onChange={(e) => handleChange('tempat_terbit_rapor', e.target.value)}
              placeholder="Contoh: Jakarta"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Tanggal Terbit Rapor</label>
            <input
              type="text"
              disabled={!canEdit}
              value={form.tanggal_terbit_rapor || ''}
              onChange={(e) => handleChange('tanggal_terbit_rapor', e.target.value)}
              placeholder="Contoh: 20 Desember 2026"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">Logo Sekolah (URL atau Unggah Gambar)</label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {form.logo_url ? (
                <img
                  src={form.logo_url}
                  alt="Logo Sekolah"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-lg border border-slate-200 object-contain p-1"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
                  Logo
                </div>
              )}
              <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={form.logo_url || ''}
                  onChange={(e) => handleChange('logo_url', e.target.value)}
                  placeholder="https://... atau unggah file logo"
                  className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm disabled:bg-slate-50"
                />
                {canEdit && (
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-4 w-4" />
                    Unggah Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>
        </div>

        {canEdit && (
          <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Identitas Sekolah'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
};
