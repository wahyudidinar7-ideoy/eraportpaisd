import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  CheckCheck,
  Wand2,
  Filter,
  ClipboardCheck,
  FileText,
  Calculator,
  BookOpen,
  Eye,
  EyeOff,
  Crosshair,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/src/components/ui/card';
import { Input, Select, Textarea } from '@/src/components/ui/form-controls';
import { Progress } from '@/src/components/ui/progress';
import { KelasRequiredBanner } from '@/src/components/KelasRequiredBanner';
import { getActiveElemenForKelas } from '@/src/data/defaultCurriculum';
import {
  calculateStudentMetrics,
  isTPAchieved,
  resolveUnifiedSumatif,
} from '@/src/lib/calculations';
import type {
  AppDatabase,
  KelasLevel,
  PenilaianMode,
  StudentDescription,
} from '@/src/types/raport';

interface PenilaianTPViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onChangeMode: (mode: PenilaianMode) => void;
  onToggleTPChecklist: (studentId: string, tpId: string, achieved: boolean) => void;
  onChangeTPScore: (studentId: string, tpId: string, score: number | null, kktp: number) => void;
  onMarkAllAchieved: (studentId: string, kelas: KelasLevel) => void;
  onChangeSumatif: (
    studentId: string,
    field: 'sts' | 'sas',
    value: number | null
  ) => void;
  onUpdateDescription: (studentId: string, deskripsi: StudentDescription) => void;
  onGenerateAllDescriptions: (kelas: KelasLevel) => void;
}

type PenilaianSubTab = 'matriks' | 'sumatif' | 'deskripsi';

export function PenilaianTPView({
  db,
  onSelectKelas,
  onChangeMode,
  onToggleTPChecklist,
  onChangeTPScore,
  onMarkAllAchieved,
  onChangeSumatif,
  onUpdateDescription,
  onGenerateAllDescriptions,
}: PenilaianTPViewProps) {
  const [subTab, setSubTab] = useState<PenilaianSubTab>('matriks');
  const [onlyRemedial, setOnlyRemedial] = useState(false);
  const [showDataTPPanel, setShowDataTPPanel] = useState(true);
  const [selectedTPFilter, setSelectedTPFilter] = useState<string>('ALL');
  const [focusedTPId, setFocusedTPId] = useState<string | null>(null);
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  if (!db.selectedKelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const kelas = db.selectedKelas;
  const activeElemen = getActiveElemenForKelas(kelas);
  const classTPs = db.tps.filter(
    (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
  );
  const classStudents = db.students.filter((s) => s.kelas === kelas);

  const effectiveTPFilter =
    selectedTPFilter !== 'ALL' && classTPs.some((tp) => tp.id === selectedTPFilter)
      ? selectedTPFilter
      : 'ALL';

  const displayedTPs =
    effectiveTPFilter === 'ALL'
      ? classTPs
      : classTPs.filter((tp) => tp.id === effectiveTPFilter);

  const activeFocusTP =
    classTPs.find((tp) => tp.id === focusedTPId) ??
    (effectiveTPFilter !== 'ALL'
      ? classTPs.find((tp) => tp.id === effectiveTPFilter)
      : undefined) ??
    displayedTPs[0] ??
    null;

  const activeFocusStudent =
    classStudents.find((s) => s.id === focusedStudentId) ?? null;

  const studentComputedList = classStudents.map((student) => {
    const assessment = db.assessments[student.id];
    const metrics = calculateStudentMetrics(
      classTPs,
      activeElemen,
      assessment,
      db.penilaianMode
    );
    return { student, assessment, metrics };
  });

  const visibleStudents = onlyRemedial
    ? studentComputedList.filter((item) => item.metrics.unachievedTPs.length > 0)
    : studentComputedList;

  const handleGenerateAllDesc = () => {
    onGenerateAllDescriptions(kelas);
    setToastMsg(
      `Deskripsi raport otomatis berhasil dibuat untuk seluruh siswa Kelas ${kelas}.`
    );
    window.setTimeout(() => setToastMsg(''), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switch */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Penilaian Berbasis TP — Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Input ketercapaian setiap Tujuan Pembelajaran, nilai sumatif STS & SAS, serta deskripsi raport otomatis
          </p>
        </div>

        {/* Mode Penilaian Switcher */}
        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1 self-start">
          <button
            type="button"
            onClick={() => onChangeMode('checklist')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              db.penilaianMode === 'checklist'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mode A: Checklist TP
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('angka')}
            className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              db.penilaianMode === 'angka'
                ? 'bg-emerald-700 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Mode B: Nilai TP (0–100)
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('matriks')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'matriks'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardCheck className="h-4 w-4" />
            Matriks Ketercapaian TP
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sumatif')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'sumatif'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calculator className="h-4 w-4" />
            Sumatif (STS & SAS)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('deskripsi')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'deskripsi'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText className="h-4 w-4" />
            Deskripsi Raport Otomatis
          </button>
        </div>

        {subTab === 'matriks' && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={showDataTPPanel ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowDataTPPanel((prev) => !prev)}
            >
              {showDataTPPanel ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              {showDataTPPanel ? 'Sembunyikan Data TP' : 'Tampilkan Data TP'}
            </Button>
            {classTPs.length > 1 && (
              <Select
                aria-label="Fokus TP tertentu"
                value={effectiveTPFilter}
                onChange={(e) => {
                  setSelectedTPFilter(e.target.value);
                  if (e.target.value !== 'ALL') {
                    setFocusedTPId(e.target.value);
                  }
                }}
                className="h-9 w-auto min-w-[200px] max-w-[280px] text-xs font-medium"
              >
                <option value="ALL">Semua TP ({classTPs.length} TP)</option>
                {classTPs.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    Fokus: {tp.kode} ({tp.elemen})
                  </option>
                ))}
              </Select>
            )}
            <Button
              variant={onlyRemedial ? 'gold' : 'outline'}
              size="sm"
              onClick={() => setOnlyRemedial((prev) => !prev)}
            >
              <Filter className="h-4 w-4" />
              {onlyRemedial
                ? 'Menampilkan Remedial (Klik untuk Semua)'
                : 'Filter: Belum Tercapai (Remedial)'}
            </Button>
          </div>
        )}

        {subTab === 'deskripsi' && (
          <Button variant="default" size="sm" onClick={handleGenerateAllDesc}>
            <Wand2 className="h-4 w-4" />
            Buat Deskripsi Otomatis Semua Siswa
          </Button>
        )}
      </div>

      {toastMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {toastMsg}
        </div>
      )}

      {/* Empty States */}
      {classStudents.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-600">
            Belum ada data siswa di Kelas {kelas}. Tambahkan siswa terlebih dahulu di menu Data Siswa.
          </CardContent>
        </Card>
      ) : classTPs.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-slate-600">
            Belum ada Tujuan Pembelajaran di Kelas {kelas}. Tambahkan TP di menu Data TP.
          </CardContent>
        </Card>
      ) : null}

      {/* TAB 1: MATRIKS PENILAIAN TP */}
      {classStudents.length > 0 && classTPs.length > 0 && subTab === 'matriks' && (
        <div className="space-y-4">
          {/* Panel Data TP Kelas (Referensi & Klik untuk Fokus 1 TP) */}
          {showDataTPPanel && (
            <Card className="border-emerald-200 bg-emerald-50/30">
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-emerald-700" />
                    <CardTitle className="text-base">
                      Data Tujuan Pembelajaran (TP) — Kelas {kelas}
                    </CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">
                      Klik salah satu TP untuk memfokuskan kolom inputnya
                    </span>
                    {effectiveTPFilter !== 'ALL' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setSelectedTPFilter('ALL')}
                      >
                        Tampilkan Semua TP
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
                  {classTPs.map((tp) => {
                    const isFiltered = effectiveTPFilter === tp.id;
                    const isFocused = focusedTPId === tp.id;
                    return (
                      <button
                        key={tp.id}
                        type="button"
                        onClick={() => {
                          const next = isFiltered ? 'ALL' : tp.id;
                          setSelectedTPFilter(next);
                          setFocusedTPId(tp.id);
                        }}
                        className={`text-left rounded-lg border p-3 transition-all cursor-pointer ${
                          isFiltered
                            ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/20'
                            : isFocused
                            ? 'border-emerald-400 bg-white shadow-xs'
                            : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-emerald-800 tabular-nums">
                            {tp.kode}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 truncate">
                            {tp.elemen} · KKTP {tp.kktp}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {tp.bunyi}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    Matriks Penilaian TP ({db.penilaianMode === 'checklist' ? 'Mode Checklist' : 'Mode Angka 0–100'})
                  </CardTitle>
                  <CardDescription>
                    {db.penilaianMode === 'checklist'
                      ? 'Klik status pada setiap sel TP untuk menandai Tercapai atau Belum Tercapai. Nilai Akhir = Persentase Ketercapaian.'
                      : 'Masukkan nilai 0–100 per TP. Jika nilai ≥ KKTP (75), otomatis ditandai Tercapai. Nilai Akhir menggabungkan rata-rata TP & Sumatif (STS/SAS).'}
                  </CardDescription>
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  Menampilkan {visibleStudents.length} dari {classStudents.length} siswa · {displayedTPs.length} TP
                </div>
              </div>

              {/* Active Focus Strip: Menampilkan TP yang sedang diisi agar fokus tetap terjaga */}
              {activeFocusTP && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-2.5">
                    <Crosshair className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div className="text-xs text-slate-800 leading-relaxed">
                      <span className="font-bold text-emerald-900">
                        Fokus {activeFocusTP.kode} ({activeFocusTP.elemen} · KKTP {activeFocusTP.kktp}):
                      </span>{' '}
                      <span>{activeFocusTP.bunyi}</span>
                    </div>
                  </div>
                  {activeFocusStudent && (
                    <div className="text-xs font-semibold text-emerald-800 shrink-0 pl-6 sm:pl-3">
                      Siswa: {activeFocusStudent.nama}
                    </div>
                  )}
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {visibleStudents.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-medium text-emerald-800">
                    Seluruh siswa pada Kelas {kelas} telah mencapai semua TP (tidak ada siswa remedial).
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setOnlyRemedial(false)}
                  >
                    Tampilkan Semua Siswa
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <tr>
                        <th className="py-3 px-4 font-semibold min-w-[230px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200 align-top">
                          Peserta Didik &amp; Progres TP
                        </th>
                        {displayedTPs.map((tp) => {
                          const isColFocused = focusedTPId === tp.id;
                          return (
                            <th
                              key={tp.id}
                              onMouseEnter={() => setFocusedTPId(tp.id)}
                              className={`py-3 px-3 font-semibold text-left align-top border-r border-slate-200 transition-colors ${
                                effectiveTPFilter === 'ALL'
                                  ? 'min-w-[175px] max-w-[220px]'
                                  : 'min-w-[260px]'
                              } ${isColFocused ? 'bg-emerald-100/70' : ''}`}
                              title={`${tp.elemen}: ${tp.bunyi} (KKTP ${tp.kktp})`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-emerald-800 font-bold tabular-nums">
                                  {tp.kode}
                                </span>
                                <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                                  KKTP {tp.kktp}
                                </span>
                              </div>
                              <div className="text-[10px] font-medium text-emerald-700/90 mt-0.5">
                                {tp.elemen}
                              </div>
                              <p
                                className={`text-[11px] font-normal text-slate-600 leading-snug mt-1 ${
                                  effectiveTPFilter === 'ALL' ? 'line-clamp-3' : ''
                                }`}
                              >
                                {tp.bunyi}
                              </p>
                            </th>
                          );
                        })}
                        <th className="py-3 px-3 font-semibold text-center min-w-[92px] bg-emerald-50/50 align-top">
                          Nilai Akhir
                        </th>
                        <th className="py-3 px-3 font-semibold text-center min-w-[116px] bg-emerald-50/50 align-top">
                          Predikat
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visibleStudents.map(({ student, assessment, metrics }) => {
                        const isRowFocused = focusedStudentId === student.id;
                        return (
                          <tr
                            key={student.id}
                            className={`transition-colors ${
                              isRowFocused ? 'bg-emerald-50/35' : 'hover:bg-slate-50/60'
                            }`}
                          >
                            <td
                              className={`py-3 px-4 sticky left-0 z-10 border-r border-slate-200 align-top transition-colors ${
                                isRowFocused ? 'bg-emerald-50/80' : 'bg-white'
                              }`}
                            >
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-sm text-slate-900">
                                      {student.nama}
                                    </div>
                                    <div className="text-[11px] text-slate-500 tabular-nums">
                                      {metrics.achievedCount} dari {metrics.totalTP} TP Tercapai ({metrics.percentage}%)
                                    </div>
                                  </div>
                                </div>
                                <Progress value={metrics.percentage} />
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="h-7 px-2.5 text-[11px] w-full"
                                  onClick={() => onMarkAllAchieved(student.id, kelas)}
                                >
                                  <CheckCheck className="h-3.5 w-3.5" />
                                  Tandai Semua Tercapai
                                </Button>
                              </div>
                            </td>

                            {displayedTPs.map((tp) => {
                              const achieved = isTPAchieved(
                                tp,
                                assessment,
                                db.penilaianMode
                              );
                              const currentScore =
                                assessment?.tpResults[tp.id]?.score;
                              const isCellColFocused = focusedTPId === tp.id;

                              return (
                                <td
                                  key={tp.id}
                                  onMouseEnter={() => {
                                    setFocusedTPId(tp.id);
                                    setFocusedStudentId(student.id);
                                  }}
                                  className={`py-3 px-2.5 text-center border-r border-slate-100 align-middle transition-colors ${
                                    isCellColFocused && isRowFocused
                                      ? 'bg-emerald-100/50'
                                      : isCellColFocused
                                      ? 'bg-emerald-50/35'
                                      : ''
                                  }`}
                                >
                                  {db.penilaianMode === 'checklist' ? (
                                    <button
                                      type="button"
                                      onFocus={() => {
                                        setFocusedTPId(tp.id);
                                        setFocusedStudentId(student.id);
                                      }}
                                      onClick={() => {
                                        setFocusedTPId(tp.id);
                                        setFocusedStudentId(student.id);
                                        onToggleTPChecklist(
                                          student.id,
                                          tp.id,
                                          !achieved
                                        );
                                      }}
                                      className={`w-full max-w-[120px] mx-auto inline-flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                                        achieved
                                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                          : 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100'
                                      }`}
                                    >
                                      {achieved ? (
                                        <>
                                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                          <span>Tercapai</span>
                                        </>
                                      ) : (
                                        <>
                                          <XCircle className="h-4 w-4 text-red-600" />
                                          <span>Belum</span>
                                        </>
                                      )}
                                    </button>
                                  ) : (
                                    <div className="flex flex-col items-center gap-1">
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        aria-label={`Nilai ${tp.kode} untuk ${student.nama}`}
                                        value={
                                          currentScore !== null &&
                                          currentScore !== undefined
                                            ? currentScore
                                            : ''
                                        }
                                        onFocus={() => {
                                          setFocusedTPId(tp.id);
                                          setFocusedStudentId(student.id);
                                        }}
                                        onChange={(e) => {
                                          const raw = e.target.value;
                                          if (raw === '') {
                                            onChangeTPScore(
                                              student.id,
                                              tp.id,
                                              null,
                                              tp.kktp
                                            );
                                            return;
                                          }
                                          const num = Math.max(
                                            0,
                                            Math.min(100, Number(raw))
                                          );
                                          onChangeTPScore(
                                            student.id,
                                            tp.id,
                                            num,
                                            tp.kktp
                                          );
                                        }}
                                        className={`w-16 h-9 rounded-lg border text-center text-sm font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                                          currentScore === null ||
                                          currentScore === undefined
                                            ? 'border-slate-300 bg-white text-slate-800'
                                            : achieved
                                            ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                                            : 'border-red-400 bg-red-50 text-red-800'
                                        }`}
                                        placeholder="-"
                                      />
                                      <span
                                        className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                                          achieved
                                            ? 'text-emerald-700'
                                            : 'text-red-600'
                                        }`}
                                      >
                                        {achieved ? 'Tercapai' : 'Belum'}
                                      </span>
                                    </div>
                                  )}
                                </td>
                              );
                            })}

                            <td className="py-3 px-3 text-center bg-emerald-50/30 align-middle">
                              <span className="text-lg font-bold text-slate-900 tabular-nums">
                                {metrics.finalScore}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center bg-emerald-50/30 align-middle">
                              <span
                                className={`text-xs font-semibold ${
                                  metrics.predikat === 'Sangat Baik' ||
                                  metrics.predikat === 'Baik'
                                    ? 'text-emerald-800'
                                    : metrics.predikat === 'Cukup'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                                }`}
                              >
                                {metrics.predikat}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: SUMATIF (STS & SAS) */}
      {classStudents.length > 0 && classTPs.length > 0 && subTab === 'sumatif' && (
        <Card>
          <CardHeader>
            <CardTitle>Penilaian Sumatif (STS & SAS)</CardTitle>
            <CardDescription>
              Masukkan satu nilai Sumatif Tengah Semester (STS) dan satu nilai Sumatif Akhir Semester (SAS) per peserta didik untuk digabungkan dalam Nilai Akhir PAI (pada Mode Nilai TP).
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-12 text-center border-r border-slate-200">
                      No
                    </th>
                    <th className="py-3 px-4 font-semibold min-w-[220px] border-r border-slate-200">
                      Nama Peserta Didik
                    </th>
                    <th className="py-3 px-3 font-semibold text-center border-r border-slate-200">
                      Rata-rata TP
                    </th>
                    <th className="py-3 px-4 font-semibold text-center border-r border-slate-200">
                      <div>Nilai STS</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Sumatif Tengah Semester
                      </div>
                    </th>
                    <th className="py-3 px-4 font-semibold text-center border-r border-slate-200">
                      <div>Nilai SAS</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Sumatif Akhir Semester
                      </div>
                    </th>
                    <th className="py-3 px-3 font-semibold text-center bg-emerald-50/50 border-r border-emerald-100">
                      <div>Rata-rata Sumatif</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        (STS + SAS) / 2
                      </div>
                    </th>
                    <th className="py-3 px-3 font-semibold text-center bg-emerald-50/50 border-r border-emerald-100">
                      <div>Nilai Akhir PAI</div>
                      <div className="text-[10px] font-normal text-slate-500">
                        Otomatis
                      </div>
                    </th>
                    <th className="py-3 px-3 font-semibold text-center bg-emerald-50/50">
                      Predikat
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {studentComputedList.map(({ student, assessment, metrics }, idx) => {
                    const sumatif = resolveUnifiedSumatif(assessment, activeElemen);
                    return (
                      <tr key={student.id} className="hover:bg-slate-50/50">
                        <td className="py-3 px-4 text-center text-slate-500 tabular-nums border-r border-slate-200">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-sm text-slate-900 border-r border-slate-200">
                          <div>{student.nama}</div>
                          <div className="text-[11px] font-normal text-slate-500 tabular-nums">
                            {metrics.achievedCount}/{metrics.totalTP} TP Tercapai ({metrics.percentage}%)
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-medium text-slate-700 border-r border-slate-200 tabular-nums">
                          {metrics.avgTPScore !== null ? metrics.avgTPScore : '-'}
                        </td>
                        <td className="py-2.5 px-4 text-center border-r border-slate-200">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            aria-label={`STS ${student.nama}`}
                            value={sumatif.sts !== null ? sumatif.sts : ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onChangeSumatif(
                                student.id,
                                'sts',
                                val === ''
                                  ? null
                                  : Math.max(0, Math.min(100, Number(val)))
                              );
                            }}
                            placeholder="0–100"
                            className="w-24 h-9 text-center px-2 mx-auto tabular-nums font-semibold"
                          />
                        </td>
                        <td className="py-2.5 px-4 text-center border-r border-slate-200">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            aria-label={`SAS ${student.nama}`}
                            value={sumatif.sas !== null ? sumatif.sas : ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              onChangeSumatif(
                                student.id,
                                'sas',
                                val === ''
                                  ? null
                                  : Math.max(0, Math.min(100, Number(val)))
                              );
                            }}
                            placeholder="0–100"
                            className="w-24 h-9 text-center px-2 mx-auto tabular-nums font-semibold"
                          />
                        </td>
                        <td className="py-3 px-3 text-center font-semibold text-slate-800 bg-emerald-50/30 border-r border-emerald-100 tabular-nums">
                          {metrics.avgSumatifScore !== null
                            ? metrics.avgSumatifScore
                            : '-'}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-base text-emerald-800 bg-emerald-50/30 border-r border-emerald-100 tabular-nums">
                          {metrics.finalScore}
                        </td>
                        <td className="py-3 px-3 text-center bg-emerald-50/30">
                          <span
                            className={`text-xs font-semibold ${
                              metrics.predikat === 'Sangat Baik' ||
                              metrics.predikat === 'Baik'
                                ? 'text-emerald-800'
                                : metrics.predikat === 'Cukup'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }`}
                          >
                            {metrics.predikat}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: DESKRIPSI RAPORT OTOMATIS BERDASARKAN TP */}
      {classStudents.length > 0 && classTPs.length > 0 && subTab === 'deskripsi' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Deskripsi Raport Otomatis Berbasis TP</CardTitle>
                  <CardDescription>
                    Menyebutkan TP yang sudah tercapai dan TP yang masih perlu ditingkatkan secara spesifik. Guru dapat menyunting teks deskripsi secara manual kapan saja.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-slate-200 p-0">
              {studentComputedList.map(({ student, assessment, metrics }) => {
                const desc = assessment?.deskripsi ?? {
                  capaianTertinggi: '',
                  perluDitingkatkan: '',
                };
                return (
                  <div key={student.id} className="p-5 space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          {student.nama}
                        </h3>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {metrics.achievedCount}/{metrics.totalTP} TP Tercapai ({metrics.percentage}%) · Nilai Akhir: {metrics.finalScore} ({metrics.predikat})
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          onUpdateDescription(student.id, {
                            ...desc,
                            isManual: false,
                          });
                          onGenerateAllDescriptions(kelas);
                        }}
                      >
                        <Wand2 className="h-3.5 w-3.5" />
                        Perbarui Otomatis
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div>
                        <label
                          htmlFor={`desc-top-${student.id}`}
                          className="block text-xs font-semibold text-emerald-800 mb-1.5"
                        >
                          1. Capaian Tertinggi (TP Tercapai)
                        </label>
                        <Textarea
                          id={`desc-top-${student.id}`}
                          rows={4}
                          value={desc.capaianTertinggi}
                          onChange={(e) =>
                            onUpdateDescription(student.id, {
                              capaianTertinggi: e.target.value,
                              perluDitingkatkan: desc.perluDitingkatkan,
                              isManual: true,
                            })
                          }
                          placeholder="Deskripsi capaian tertinggi..."
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`desc-low-${student.id}`}
                          className="block text-xs font-semibold text-amber-800 mb-1.5"
                        >
                          2. Perlu Ditingkatkan (TP Belum Tercapai)
                        </label>
                        <Textarea
                          id={`desc-low-${student.id}`}
                          rows={4}
                          value={desc.perluDitingkatkan}
                          onChange={(e) =>
                            onUpdateDescription(student.id, {
                              capaianTertinggi: desc.capaianTertinggi,
                              perluDitingkatkan: e.target.value,
                              isManual: true,
                            })
                          }
                          placeholder="Deskripsi aspek yang perlu ditingkatkan..."
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
