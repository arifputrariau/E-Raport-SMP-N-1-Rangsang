import React, { useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  Users,
} from 'lucide-react';
import type { WorkspaceSnapshot } from '../shared/sheetsSchema';

interface DashboardPageProps {
  snapshot: WorkspaceSnapshot;
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ snapshot, onNavigate }) => {
  const { data, activeTahunAjaranId, activeSemesterId } = snapshot;

  const activeTahun = useMemo(
    () => data.DATA_TAHUN_AJARAN.find((t) => t.id === activeTahunAjaranId),
    [data.DATA_TAHUN_AJARAN, activeTahunAjaranId]
  );
  const activeSemester = useMemo(
    () => data.DATA_SEMESTER.find((s) => s.id === activeSemesterId),
    [data.DATA_SEMESTER, activeSemesterId]
  );

  const activeStudents = useMemo(
    () => data.DATA_SISWA.filter((s) => s.status_siswa !== 'Lulus' && s.status_siswa !== 'Keluar'),
    [data.DATA_SISWA]
  );

  const periodNilai = useMemo(
    () =>
      data.DATA_NILAI.filter(
        (n) =>
          (!activeTahunAjaranId || n.tahun_ajaran_id === activeTahunAjaranId) &&
          (!activeSemesterId || n.semester_id === activeSemesterId)
      ),
    [data.DATA_NILAI, activeTahunAjaranId, activeSemesterId]
  );

  const siswaSudahDinilai = useMemo(() => {
    const ids = new Set(periodNilai.map((n) => n.siswa_id));
    return ids.size;
  }, [periodNilai]);

  const totalMapelCount = data.DATA_MAPEL.filter((m) => m.status !== 'Nonaktif').length;

  const raporStats = useMemo(() => {
    let selesai = 0;
    let belum = 0;

    const mapelBySiswa = new Map<string, Set<string>>();
    for (const n of periodNilai) {
      if (!mapelBySiswa.has(n.siswa_id)) mapelBySiswa.set(n.siswa_id, new Set());
      mapelBySiswa.get(n.siswa_id)!.add(n.mapel_id);
    }

    const explicitRaporDone = new Set(
      data.DATA_RAPOR.filter(
        (r) =>
          r.status_rapor === 'Selesai' &&
          (!activeTahunAjaranId || r.tahun_ajaran_id === activeTahunAjaranId) &&
          (!activeSemesterId || r.semester_id === activeSemesterId)
      ).map((r) => r.siswa_id)
    );

    for (const s of activeStudents) {
      const gradedCount = mapelBySiswa.get(s.id)?.size || 0;
      const hasAllGrades = totalMapelCount > 0 && gradedCount >= totalMapelCount;
      if (explicitRaporDone.has(s.id) || hasAllGrades) {
        selesai++;
      } else {
        belum++;
      }
    }

    return { selesai, belum };
  }, [activeStudents, periodNilai, data.DATA_RAPOR, totalMapelCount, activeTahunAjaranId, activeSemesterId]);

  const mapelAverages = useMemo(() => {
    return data.DATA_MAPEL.slice(0, 8).map((m) => {
      const scores = periodNilai
        .filter((n) => n.mapel_id === m.id)
        .map((n) => Number(n.nilai_akhir))
        .filter((v) => !Number.isNaN(v));
      const avg =
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
          : 0;
      return {
        id: m.id,
        kode: m.kode_mapel || m.nama_mapel.slice(0, 5).toUpperCase(),
        nama: m.nama_mapel,
        avg,
        count: scores.length,
      };
    });
  }, [data.DATA_MAPEL, periodNilai]);

  const predikatCounts = useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    for (const n of periodNilai) {
      const p = n.predikat as keyof typeof counts;
      if (counts[p] !== undefined) counts[p]++;
    }
    return counts;
  }, [periodNilai]);

  const kelasProgress = useMemo(() => {
    return data.DATA_KELAS.map((k) => {
      const siswaKelas = activeStudents.filter((s) => s.kelas_id === k.id);
      const totalSiswa = siswaKelas.length;
      const siswaIds = new Set(siswaKelas.map((s) => s.id));
      const nilaiKelas = periodNilai.filter((n) => siswaIds.has(n.siswa_id));
      const expectedTotal = totalSiswa * Math.max(1, totalMapelCount);
      const pct =
        totalSiswa === 0 || totalMapelCount === 0
          ? 0
          : Math.min(100, Math.round((nilaiKelas.length / expectedTotal) * 100));
      return {
        id: k.id,
        nama_kelas: k.nama_kelas,
        tingkat: k.tingkat,
        totalSiswa,
        nilaiTersimpan: nilaiKelas.length,
        pct,
      };
    });
  }, [data.DATA_KELAS, activeStudents, periodNilai, totalMapelCount]);

  const kpiCards = [
    {
      label: 'Total Siswa',
      value: activeStudents.length,
      sub: `${data.DATA_SISWA.length} tercatat`,
      icon: GraduationCap,
      tab: 'siswa',
    },
    {
      label: 'Total Guru',
      value: data.DATA_GURU.length,
      sub: `${data.DATA_GURU.filter((g) => g.status_guru === 'Aktif' || !g.status_guru).length} aktif`,
      icon: Users,
      tab: 'guru',
    },
    {
      label: 'Total Kelas',
      value: data.DATA_KELAS.length,
      sub: 'Rombongan belajar',
      icon: Layers,
      tab: 'kelas',
    },
    {
      label: 'Mata Pelajaran',
      value: totalMapelCount,
      sub: 'Kurikulum aktif',
      icon: BookOpen,
      tab: 'mapel',
    },
    {
      label: 'Siswa Memiliki Nilai',
      value: siswaSudahDinilai,
      sub: `dari ${activeStudents.length} siswa aktif`,
      icon: ClipboardCheck,
      tab: 'nilai',
    },
    {
      label: 'Rapor Selesai',
      value: raporStats.selesai,
      sub: 'Siap cetak PDF',
      icon: CheckCircle2,
      tab: 'cetak',
    },
    {
      label: 'Rapor Belum Selesai',
      value: raporStats.belum,
      sub: 'Menunggu kelengkapan',
      icon: Clock,
      tab: 'nilai',
    },
    {
      label: 'Periode Akademik Aktif',
      value: activeTahun?.tahun_ajaran || '-',
      sub: activeSemester ? `Semester ${activeSemester.nama_semester}` : 'Belum diatur',
      icon: Calendar,
      tab: 'tahun-ajaran',
    },
  ];

  const totalPredikat =
    predikatCounts.A + predikatCounts.B + predikatCounts.C + predikatCounts.D;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-6 py-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Ringkasan Akademik &amp; Progres e-Rapor</h2>
          <p className="mt-1 text-sm text-slate-600">
            Terhubung ke <span className="font-semibold text-slate-800">{snapshot.spreadsheetTitle}</span>
            <span className="mx-2 text-slate-300">·</span>
            Masuk sebagai <span className="font-semibold text-blue-700">{snapshot.currentUser.name}</span> ({snapshot.currentUser.role})
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('nilai')}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Input Nilai Siswa
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cetak')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cetak Rapor PDF
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.tab)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-blue-300 hover:bg-blue-50/20"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                <Icon className="h-4 w-4 text-blue-700" />
              </div>
              <div className="mt-3 font-display text-2xl font-bold text-slate-900 tabular-nums">
                {kpi.value}
              </div>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Bar Chart: Rata-rata Nilai per Mata Pelajaran */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Statistik Rata-Rata Nilai per Mata Pelajaran
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Berdasarkan nilai akhir tersimpan pada semester aktif (skala 0–100)
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              KKM: {snapshot.gradingConfig.kkm}
            </span>
          </div>

          {mapelAverages.length === 0 ? (
            <div className="mt-8 flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-center">
              <p className="text-sm font-medium text-slate-700">Belum ada data mata pelajaran</p>
              <button
                type="button"
                onClick={() => onNavigate('mapel')}
                className="mt-2 text-xs font-semibold text-blue-700 hover:underline"
              >
                Tambah Mata Pelajaran →
              </button>
            </div>
          ) : (
            <div className="mt-6 space-y-3.5">
              {mapelAverages.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-slate-800">{item.nama}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {item.avg > 0 ? item.avg.toFixed(1) : '—'}{' '}
                      <span className="font-normal text-slate-400">({item.count} nilai)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.avg >= snapshot.gradingConfig.kkm ? 'bg-blue-700' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, item.avg))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Predikat Distribution + Progress */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="text-base font-bold text-slate-900">Sebaran Predikat Nilai</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Total nilai akhir terekam: <span className="font-mono tabular-nums">{totalPredikat}</span>
            </p>
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              {[
                { key: 'A', label: 'Sangat Baik', count: predikatCounts.A, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
                { key: 'B', label: 'Baik', count: predikatCounts.B, color: 'text-blue-700 bg-blue-50 border-blue-200' },
                { key: 'C', label: 'Cukup', count: predikatCounts.C, color: 'text-amber-700 bg-amber-50 border-amber-200' },
                { key: 'D', label: 'Perlu Bimbingan', count: predikatCounts.D, color: 'text-red-700 bg-red-50 border-red-200' },
              ].map((p) => (
                <div key={p.key} className={`rounded-lg border p-3 text-center ${p.color}`}>
                  <div className="font-display text-lg font-bold">{p.key}</div>
                  <div className="mt-0.5 font-mono text-base font-bold tabular-nums">{p.count}</div>
                  <div className="mt-0.5 truncate text-[11px] opacity-85">{p.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Progres Pengisian Rapor per Kelas</h3>
              <button
                type="button"
                onClick={() => onNavigate('kelas')}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                Kelola Kelas
              </button>
            </div>

            {kelasProgress.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">Belum ada kelas terdaftar.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {kelasProgress.slice(0, 6).map((kp) => (
                  <div key={kp.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {kp.nama_kelas} ({kp.totalSiswa} siswa)
                      </span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {kp.pct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${kp.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
