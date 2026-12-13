import React, { useMemo, useState } from 'react';
import { Plus, Shield, Trash2 } from 'lucide-react';
import {
  SHEET_NAMES,
  type RbacUserEntry,
  type UserRole,
  type WorkspaceSnapshot,
} from '../shared/sheetsSchema';
import type { ConfirmDialogState } from './ConfirmModal';

interface UsersRbacPageProps {
  snapshot: WorkspaceSnapshot;
  onSaveRecords: (
    sheetName: typeof SHEET_NAMES.PENGATURAN,
    records: Array<Record<string, unknown>>
  ) => Promise<void>;
  onDeleteRecords: (
    sheetName: typeof SHEET_NAMES.PENGATURAN,
    ids: string[]
  ) => Promise<void>;
  onOpenConfirm: (cfg: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

const ROLES: UserRole[] = [
  'Administrator',
  'Operator',
  'Guru',
  'Wali Kelas',
  'Kepala Sekolah',
];

export const UsersRbacPage: React.FC<UsersRbacPageProps> = ({
  snapshot,
  onSaveRecords,
  onDeleteRecords,
  onOpenConfirm,
  onNotify,
}) => {
  const [email, setEmail] = useState('');
  const [nama, setNama] = useState('');
  const [role, setRole] = useState<UserRole>('Guru');
  const [guruId, setGuruId] = useState('');
  const [saving, setSaving] = useState(false);

  const users = useMemo<RbacUserEntry[]>(() => {
    return snapshot.data.PENGATURAN.filter((p) => p.kategori === 'RBAC_USER').map((p) => {
      try {
        const parsed = JSON.parse(p.nilai) as Partial<RbacUserEntry>;
        return {
          id: p.id,
          email: (parsed.email || p.kunci || '').toLowerCase(),
          nama: parsed.nama || p.keterangan || '',
          role: (parsed.role as UserRole) || 'Guru',
          guru_id: parsed.guru_id || '',
          aktif: parsed.aktif !== false,
        };
      } catch {
        return {
          id: p.id,
          email: p.kunci.toLowerCase(),
          nama: p.keterangan || p.kunci,
          role: 'Guru',
          guru_id: '',
          aktif: true,
        };
      }
    });
  }, [snapshot.data.PENGATURAN]);

  const guruMap = useMemo(
    () => new Map(snapshot.data.DATA_GURU.map((g) => [g.id, g.nama_lengkap])),
    [snapshot.data.DATA_GURU]
  );

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      onNotify('error', 'Validasi', 'Masukkan alamat email Google yang valid.');
      return;
    }

    const existing = users.find((u) => u.email === cleanEmail);
    const id = existing ? existing.id : `USR_${Date.now().toString(36)}`;
    const payload: RbacUserEntry = {
      id,
      email: cleanEmail,
      nama: nama.trim() || guruMap.get(guruId) || cleanEmail.split('@')[0],
      role,
      guru_id: guruId,
      aktif: true,
    };

    setSaving(true);
    try {
      await onSaveRecords(SHEET_NAMES.PENGATURAN, [
        {
          id,
          kunci: cleanEmail,
          nilai: JSON.stringify(payload),
          kategori: 'RBAC_USER',
          keterangan: `Akses ${role} untuk ${payload.nama}`,
        },
      ]);
      setEmail('');
      setNama('');
      setGuruId('');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleUpdate = async (entry: RbacUserEntry, nextRole: UserRole) => {
    const updated: RbacUserEntry = { ...entry, role: nextRole };
    await onSaveRecords(SHEET_NAMES.PENGATURAN, [
      {
        id: entry.id,
        kunci: entry.email,
        nilai: JSON.stringify(updated),
        kategori: 'RBAC_USER',
        keterangan: `Akses ${nextRole} untuk ${entry.nama}`,
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900">Pengguna &amp; Hak Akses (RBAC)</h2>
          <p className="text-xs text-slate-600">
            Atur akun Google dan peran pengguna. Validasi hak akses ditegakkan langsung di backend
            setiap kali ada permintaan baca/tulis.
          </p>
        </div>
      </div>

      {/* Add user form */}
      <form
        onSubmit={handleAddUser}
        className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-5 sm:items-end"
      >
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-700">Email Google Pengguna *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@gmail.com"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Peran (Role)</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Tautkan Data Guru</label>
          <select
            value={guruId}
            onChange={(e) => {
              setGuruId(e.target.value);
              const g = snapshot.data.DATA_GURU.find((item) => item.id === e.target.value);
              if (g) {
                if (!nama) setNama(g.nama_lengkap);
                if (!email && g.email) setEmail(g.email);
              }
            }}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">(Opsional)</option>
            {snapshot.data.DATA_GURU.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nama_lengkap}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {saving ? 'Menyimpan...' : 'Simpan Akses'}
        </button>
      </form>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <th className="px-4 py-3">Email Akun</th>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Data Guru Terkait</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono text-xs text-slate-900">{u.email}</td>
                <td className="px-4 py-2.5 font-medium text-slate-800">{u.nama}</td>
                <td className="px-4 py-2.5 text-xs text-slate-600">
                  {guruMap.get(u.guru_id) || '-'}
                </td>
                <td className="px-4 py-2.5">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleUpdate(u, e.target.value as UserRole)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-2.5 text-right">
                  {u.email !== snapshot.currentUser.email && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenConfirm({
                          open: true,
                          title: 'Hapus Hak Akses Pengguna?',
                          description: `Pengguna ${u.email} tidak lagi memiliki akses khusus di aplikasi ini.`,
                          confirmLabel: 'Hapus Akses',
                          variant: 'danger',
                          onConfirm: async () => {
                            await onDeleteRecords(SHEET_NAMES.PENGATURAN, [u.id]);
                          },
                        })
                      }
                      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Role Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-sm font-bold text-slate-900">Matriks Hak Akses Backend</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-xs">
          {[
            {
              r: 'Administrator',
              desc: 'Akses penuh: Database Google Sheets, RBAC, Rumus Nilai, Backup/Restore, serta seluruh master & nilai.',
            },
            {
              r: 'Operator',
              desc: 'Mengelola Identitas Sekolah, Guru, Siswa, Kelas, Mapel, Tahun Ajaran, dan rekap nilai.',
            },
            {
              r: 'Guru',
              desc: 'Hanya dapat menginput & mengubah nilai serta deskripsi capaian untuk mata pelajaran yang diampu.',
            },
            {
              r: 'Wali Kelas',
              desc: 'Mengelola absensi, ekstrakurikuler, catatan wali kelas, dan mencetak rapor untuk kelas binaannya.',
            },
            {
              r: 'Kepala Sekolah',
              desc: 'Memantau dashboard statistik, progres pengisian rapor, log aktivitas, dan mencetak rapor siswa.',
            },
          ].map((item) => (
            <div key={item.r} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-bold text-blue-800">{item.r}</p>
              <p className="mt-1 leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
