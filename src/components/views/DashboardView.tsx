import {
  Users,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  ClipboardCheck,
  Printer,
  BookOpen,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/src/components/ui/card';
import { Progress } from '@/src/components/ui/progress';
import { KelasRequiredBanner } from '@/src/components/KelasRequiredBanner';
import { getActiveElemenForKelas } from '@/src/data/defaultCurriculum';
import { calculateStudentMetrics, isTPAchieved } from '@/src/lib/calculations';
import type {
  AppDatabase,
  ElemenPAI,
  KelasLevel,
  NavSection,
} from '@/src/types/raport';

interface DashboardViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({
  db,
  onSelectKelas,
  onNavigate,
}: DashboardViewProps) {
  if (!db.selectedKelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const kelas = db.selectedKelas;
  const activeElemen = getActiveElemenForKelas(kelas);
  const classTPs = db.tps.filter(
    (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
  );
  const classStudents = db.students.filter((s) => s.kelas === kelas);

  const studentRows = classStudents.map((student) => {
    const assessment = db.assessments[student.id];
    const metrics = calculateStudentMetrics(
      classTPs,
      activeElemen,
      assessment,
      db.penilaianMode
    );
    return { student, metrics };
  });

  const totalStudents = studentRows.length;
  const avgKetercapaian =
    totalStudents > 0
      ? Math.round(
          studentRows.reduce((sum, r) => sum + r.metrics.percentage, 0) /
            totalStudents
        )
      : 0;
  const tuntasCount = studentRows.filter((r) => r.metrics.isTuntas).length;
  const belumTuntasCount = totalStudents - tuntasCount;

  // Per-elemen mastery stats
  const elemenStats = activeElemen.map((el: ElemenPAI) => {
    const elTPs = classTPs.filter((tp) => tp.elemen === el);
    const totalChecks = elTPs.length * totalStudents;
    let achievedChecks = 0;
    if (totalChecks > 0) {
      for (const stu of classStudents) {
        const assessment = db.assessments[stu.id];
        for (const tp of elTPs) {
          if (isTPAchieved(tp, assessment, db.penilaianMode)) {
            achievedChecks++;
          }
        }
      }
    }
    const percent =
      totalChecks > 0 ? Math.round((achievedChecks / totalChecks) * 100) : 0;
    return {
      elemen: el,
      tpCount: elTPs.length,
      percent,
      achievedChecks,
      totalChecks,
    };
  });

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Ringkasan ketercapaian Tujuan Pembelajaran PAI & BP · Tahun Ajaran{' '}
            {db.settings.tahunAjaran} · Semester {db.settings.semester}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => onNavigate('penilaian')}>
            <ClipboardCheck className="h-4 w-4" />
            Input Penilaian TP
          </Button>
          <Button variant="default" onClick={() => onNavigate('raport')}>
            <Printer className="h-4 w-4" />
            Cetak Raport
          </Button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Jumlah Siswa</p>
              <p className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
                {totalStudents}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Terdaftar di Kelas {kelas}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">
              <Users className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Rata-rata Ketercapaian
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">
                {avgKetercapaian}%
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Dari {classTPs.length} Tujuan Pembelajaran
              </p>
            </div>
            <div className="rounded-lg bg-amber-50 p-2.5 text-amber-700">
              <BarChart3 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Siswa Tuntas (KKTP)
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-700 tabular-nums">
                {tuntasCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Seluruh TP tercapai
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-start justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Belum Tuntas
              </p>
              <p className="mt-2 text-3xl font-bold text-red-600 tabular-nums">
                {belumTuntasCount}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Perlu pendampingan / remedial
              </p>
            </div>
            <div className="rounded-lg bg-red-50 p-2.5 text-red-600">
              <AlertCircle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid: Chart + Quick Access */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Grafik Batang Ketercapaian per Elemen */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Grafik Ketercapaian per Elemen PAI & BP</CardTitle>
            <CardDescription>
              Persentase TP yang telah dicapai siswa pada setiap elemen materi Kelas {kelas}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {totalStudents === 0 || classTPs.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  Belum ada data siswa atau TP untuk menampilkan grafik ketercapaian.
                </p>
                <div className="flex justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => onNavigate('siswa')}>
                    <UserPlus className="h-4 w-4" />
                    Kelola Data Siswa
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onNavigate('tp')}>
                    <BookOpen className="h-4 w-4" />
                    Kelola Data TP
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-6 pt-2">
                {/* Bar Chart */}
                <div className="grid grid-cols-1 gap-5">
                  {elemenStats.map((stat) => (
                    <div key={stat.elemen} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            {stat.elemen}
                          </span>
                          <span className="text-xs text-slate-500">
                            · {stat.tpCount} TP
                          </span>
                        </div>
                        <span className="font-semibold text-emerald-800 tabular-nums">
                          {stat.percent}%
                          <span className="ml-1.5 text-xs font-normal text-slate-500">
                            ({stat.achievedChecks}/{stat.totalChecks} capaian)
                          </span>
                        </span>
                      </div>
                      <div className="h-7 w-full rounded-lg bg-slate-100 overflow-hidden p-1">
                        <div
                          className="h-full rounded-md bg-gradient-to-r from-emerald-700 to-emerald-500 transition-all duration-300 flex items-center justify-end pr-2"
                          style={{ width: `${Math.max(stat.percent, 4)}%` }}
                        >
                          {stat.percent >= 18 && (
                            <span className="text-[11px] font-semibold text-white tabular-nums">
                              {stat.percent}%
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500 border-t border-slate-100 pt-3">
                  Acuan: CP PAI & BP Nomor 020 Tahun 2026 (Al-Qur&apos;an-Hadis, Akidah, Akhlak, Fikih, dan Sejarah Peradaban Islam).
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Status Siswa */}
        <Card>
          <CardHeader>
            <CardTitle>Status Ketercapaian Siswa</CardTitle>
            <CardDescription>
              Progres penguasaan TP per peserta didik
            </CardDescription>
          </CardHeader>
          <CardContent>
            {studentRows.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-sm text-slate-500">
                  Belum ada siswa terdaftar di Kelas {kelas}.
                </p>
                <Button size="sm" onClick={() => onNavigate('siswa')}>
                  <UserPlus className="h-4 w-4" />
                  Tambah Data Siswa
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {studentRows.map(({ student, metrics }) => (
                  <div
                    key={student.id}
                    className="space-y-1.5 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-800 truncate">
                        {student.nama}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          metrics.isTuntas
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {metrics.achievedCount}/{metrics.totalTP} TP ({metrics.percentage}%)
                      </span>
                    </div>
                    <Progress value={metrics.percentage} />
                  </div>
                ))}
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full mt-2"
                  onClick={() => onNavigate('rekap')}
                >
                  Lihat Rekap Nilai Lengkap
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
