import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  FileSpreadsheet,
  FileDown,
  FileText,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/src/components/ui/card';
import { Dialog } from '@/src/components/ui/dialog';
import { KelasRequiredBanner } from '@/src/components/KelasRequiredBanner';
import { getActiveElemenForKelas } from '@/src/data/defaultCurriculum';
import {
  calculateStudentMetrics,
  isTPAchieved,
  resolveUnifiedSumatif,
} from '@/src/lib/calculations';
import { downloadCSV, downloadJSON } from '@/src/lib/storage';
import { exportRekapToPDF, exportRekapToWord } from '@/src/lib/raportExport';
import type { AppDatabase, KelasLevel } from '@/src/types/raport';

interface RekapNilaiViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onRestoreDatabase: (newDb: AppDatabase) => void;
  onResetAllData: () => void;
}

export function RekapNilaiView({
  db,
  onSelectKelas,
  onRestoreDatabase,
  onResetAllData,
}: RekapNilaiViewProps) {
  const [resetOpen, setResetOpen] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  if (!db.selectedKelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const kelas = db.selectedKelas;
  const activeElemen = getActiveElemenForKelas(kelas);
  const classTPs = db.tps.filter(
    (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
  );
  const classStudents = db.students.filter((s) => s.kelas === kelas);

  const baseRows = classStudents.map((student, origIdx) => {
    const assessment = db.assessments[student.id];
    const metrics = calculateStudentMetrics(
      classTPs,
      activeElemen,
      assessment,
      db.penilaianMode
    );
    const sumatif = resolveUnifiedSumatif(assessment, activeElemen);
    return { student, assessment, metrics, sumatif, origIdx };
  });

  const sortedForRank = [...baseRows].sort((a, b) => {
    if (b.metrics.finalScore !== a.metrics.finalScore) {
      return b.metrics.finalScore - a.metrics.finalScore;
    }
    const sasDiff = (b.sumatif.sas ?? -1) - (a.sumatif.sas ?? -1);
    if (sasDiff !== 0) return sasDiff;
    const avgSumDiff =
      (b.metrics.avgSumatifScore ?? -1) - (a.metrics.avgSumatifScore ?? -1);
    if (avgSumDiff !== 0) return avgSumDiff;
    const avgTPDiff = (b.metrics.avgTPScore ?? -1) - (a.metrics.avgTPScore ?? -1);
    if (avgTPDiff !== 0) return avgTPDiff;
    if (b.metrics.achievedCount !== a.metrics.achievedCount) {
      return b.metrics.achievedCount - a.metrics.achievedCount;
    }
    return a.origIdx - b.origIdx;
  });

  const rankByStudentId = new Map<string, number>();
  sortedForRank.forEach((item, idx) => {
    rankByStudentId.set(item.student.id, idx + 1);
  });

  const rows = baseRows.map((item) => ({
    student: item.student,
    assessment: item.assessment,
    metrics: item.metrics,
    sumatif: item.sumatif,
    rank: rankByStudentId.get(item.student.id) ?? 1,
  }));

  const tuntasCount = rows.filter((r) => r.metrics.isTuntas).length;
  const classAvgFinal =
    rows.length > 0
      ? Math.round(
          (rows.reduce((sum, r) => sum + r.metrics.finalScore, 0) / rows.length) *
            10
        ) / 10
      : 0;

  const handleExportCSV = () => {
    const headers = [
      'No',
      'NISN',
      'NIS',
      'Nama Siswa',
      'L/P',
      ...classTPs.map((tp) => `${tp.kode} (${tp.elemen})`),
      'TP Tercapai',
      'Total TP',
      'Ketercapaian (%)',
      'Rata-rata TP',
      'STS',
      'SAS',
      'Rata-rata Sumatif',
      'Nilai Akhir',
      'Predikat',
      'Status KKTP',
      'Ranking',
    ];
    const csvRows = rows.map(
      ({ student, assessment, metrics, sumatif, rank }, index) => [
        index + 1,
        student.nisn,
        student.nis,
        student.nama,
        student.jenisKelamin,
        ...classTPs.map((tp) => {
          const achieved = isTPAchieved(tp, assessment, db.penilaianMode);
          if (db.penilaianMode === 'checklist') {
            return achieved ? 'Tercapai' : 'Belum';
          }
          const raw = assessment?.tpResults[tp.id]?.score;
          return raw !== null && raw !== undefined ? raw : achieved ? 'Tercapai' : '-';
        }),
        metrics.achievedCount,
        metrics.totalTP,
        `${metrics.percentage}%`,
        metrics.avgTPScore ?? '-',
        sumatif.sts ?? '-',
        sumatif.sas ?? '-',
        metrics.avgSumatifScore ?? '-',
        metrics.finalScore,
        metrics.predikat,
        metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas',
        rank,
      ]
    );
    downloadCSV(
      `rekap_nilai_pai_kelas_${kelas}_${db.settings.semester}.csv`,
      headers,
      csvRows
    );
    setStatusMessage('File CSV rekap nilai lengkap berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleExportPDF = () => {
    exportRekapToPDF({
      settings: db.settings,
      kelas,
      penilaianMode: db.penilaianMode,
      tps: classTPs,
      rows: rows.map(({ student, assessment, metrics, sumatif, rank }) => ({
        student,
        assessment,
        metrics,
        sumatif,
        rank,
      })),
    });
    setStatusMessage('File PDF rekap nilai lengkap (F4) berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleExportWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    setErrorMessage('');
    try {
      await exportRekapToWord({
        settings: db.settings,
        kelas,
        penilaianMode: db.penilaianMode,
        tps: classTPs,
        rows: rows.map(({ student, assessment, metrics, sumatif, rank }) => ({
          student,
          assessment,
          metrics,
          sumatif,
          rank,
        })),
      });
      setStatusMessage('File Word (.docx) rekap nilai lengkap (F4) berhasil diunduh.');
      window.setTimeout(() => setStatusMessage(''), 4000);
    } catch {
      setErrorMessage('Gagal membuat file Word (.docx). Silakan coba lagi.');
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleBackupJSON = () => {
    downloadJSON(
      `backup_eraport_pai_sd_${new Date().toISOString().slice(0, 10)}.json`,
      db
    );
    setStatusMessage('Backup data JSON berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result ?? ''));
        if (
          !parsed ||
          !Array.isArray(parsed.tps) ||
          !Array.isArray(parsed.students) ||
          !parsed.settings
        ) {
          setErrorMessage('Format file JSON backup tidak valid.');
          return;
        }
        onRestoreDatabase(parsed as AppDatabase);
        setErrorMessage('');
        setStatusMessage('Data berhasil dipulihkan dari file backup JSON.');
        window.setTimeout(() => setStatusMessage(''), 4000);
      } catch {
        setErrorMessage('Gagal membaca file JSON. Pastikan file backup valid.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Rekap Nilai Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Rekapitulasi menyeluruh dari proses penilaian TP, nilai sumatif STS &amp; SAS, hingga simpulan hasil akhir PAI &amp; BP
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="default" onClick={handleExportPDF}>
            <FileDown className="h-4 w-4" />
            Simpan PDF
          </Button>
          <Button
            variant="gold"
            onClick={handleExportWord}
            disabled={isExportingWord}
          >
            <FileText className="h-4 w-4" />
            {isExportingWord ? 'Menyimpan Word...' : 'Simpan Word'}
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV / Excel
          </Button>
          <Button variant="outline" onClick={handleBackupJSON}>
            <Download className="h-4 w-4" />
            Backup Data JSON
          </Button>
          <Button
            variant="outline"
            onClick={() => restoreInputRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Restore Data JSON
          </Button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <Button variant="destructive" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
            Reset Data
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorMessage}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tabel Rekapitulasi Nilai PAI &amp; BP — Kelas {kelas}</CardTitle>
              <CardDescription>
                Tahun Ajaran {db.settings.tahunAjaran} · Semester {db.settings.semester} · Mode Penilaian:{' '}
                {db.penilaianMode === 'checklist' ? 'Checklist TP' : 'Nilai Angka & Sumatif'}
              </CardDescription>
            </div>
            {rows.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
                <span>
                  Rata-rata Kelas: <strong className="text-slate-900">{classAvgFinal}</strong>
                </span>
                <span>·</span>
                <span>
                  Ketuntasan:{' '}
                  <strong className="text-emerald-800">
                    {tuntasCount}/{rows.length} Siswa ({Math.round((tuntasCount / rows.length) * 100)}%)
                  </strong>
                </span>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada peserta didik terdaftar di Kelas {kelas}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  {/* Baris Header Grup Proses Penilaian */}
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide">
                    <th
                      colSpan={4}
                      className="py-2 px-3 font-bold text-slate-700 bg-slate-100 border-r border-slate-200 text-center"
                    >
                      Identitas Peserta Didik
                    </th>
                    <th
                      colSpan={Math.max(1, classTPs.length) + 2}
                      className="py-2 px-3 font-bold text-emerald-900 bg-emerald-50 border-r border-emerald-200 text-center"
                    >
                      1. Proses Penilaian Tujuan Pembelajaran (TP)
                    </th>
                    <th
                      colSpan={3}
                      className="py-2 px-3 font-bold text-amber-900 bg-amber-50 border-r border-amber-200 text-center"
                    >
                      2. Penilaian Sumatif
                    </th>
                    <th
                      colSpan={4}
                      className="py-2 px-3 font-bold text-white bg-emerald-800 text-center"
                    >
                      3. Simpulan Hasil Akhir
                    </th>
                  </tr>

                  {/* Baris Header Detail Kolom */}
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <th className="py-2.5 px-3 font-semibold text-center w-10 border-r border-slate-200">
                      No
                    </th>
                    <th className="py-2.5 px-3 font-semibold w-24 border-r border-slate-200">
                      NISN
                    </th>
                    <th className="py-2.5 px-3 font-semibold min-w-[180px] sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                      Nama Siswa
                    </th>
                    <th className="py-2.5 px-2.5 font-semibold text-center w-12 border-r border-slate-200">
                      L/P
                    </th>

                    {classTPs.length === 0 ? (
                      <th className="py-2.5 px-3 font-semibold text-center text-slate-400 border-r border-slate-200">
                        TP
                      </th>
                    ) : (
                      classTPs.map((tp) => (
                        <th
                          key={tp.id}
                          title={`${tp.kode} (${tp.elemen}): ${tp.bunyi} — KKTP ${tp.kktp}`}
                          className="py-2.5 px-2 font-semibold text-center min-w-[66px] border-r border-slate-200 bg-emerald-50/30"
                        >
                          <div className="text-emerald-900 font-bold tabular-nums">
                            {tp.kode}
                          </div>
                          <div className="text-[10px] font-normal text-slate-500 truncate max-w-[62px] mx-auto">
                            {tp.elemen}
                          </div>
                        </th>
                      ))
                    )}

                    <th className="py-2.5 px-2.5 font-semibold text-center min-w-[82px] border-r border-slate-200 bg-emerald-50/50">
                      <div>Capaian</div>
                      <div className="text-[10px] font-normal text-slate-500">TP</div>
                    </th>
                    <th className="py-2.5 px-2.5 font-semibold text-center min-w-[70px] border-r border-emerald-200 bg-emerald-50/50">
                      <div>Rata TP</div>
                      <div className="text-[10px] font-normal text-slate-500">Formatif</div>
                    </th>

                    <th className="py-2.5 px-2.5 font-semibold text-center min-w-[58px] border-r border-slate-200 bg-amber-50/40">
                      STS
                    </th>
                    <th className="py-2.5 px-2.5 font-semibold text-center min-w-[58px] border-r border-slate-200 bg-amber-50/40">
                      SAS
                    </th>
                    <th className="py-2.5 px-2.5 font-semibold text-center min-w-[74px] border-r border-amber-200 bg-amber-50/60">
                      <div>Rata</div>
                      <div className="text-[10px] font-normal text-slate-500">Sumatif</div>
                    </th>

                    <th className="py-2.5 px-3 font-semibold text-center min-w-[76px] border-r border-emerald-200 bg-emerald-100/60 text-emerald-950">
                      Nilai Akhir
                    </th>
                    <th className="py-2.5 px-3 font-semibold min-w-[110px] border-r border-emerald-200 bg-emerald-100/60 text-emerald-950">
                      Predikat
                    </th>
                    <th className="py-2.5 px-3 font-semibold min-w-[116px] border-r border-emerald-200 bg-emerald-100/60 text-emerald-950">
                      Status Akhir
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-center min-w-[78px] bg-emerald-100/60 text-emerald-950">
                      Ranking
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {rows.map(({ student, assessment, metrics, sumatif, rank }, idx) => (
                    <tr
                      key={student.id}
                      className="hover:bg-emerald-50/30 transition-colors"
                    >
                      <td className="py-3 px-3 text-center text-slate-500 tabular-nums border-r border-slate-100">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600 tabular-nums border-r border-slate-100">
                        {student.nisn}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-200">
                        {student.nama}
                      </td>
                      <td className="py-3 px-2.5 text-center text-slate-700 border-r border-slate-200">
                        {student.jenisKelamin}
                      </td>

                      {classTPs.length === 0 ? (
                        <td className="py-3 px-2 text-center text-slate-400 border-r border-slate-100">
                          -
                        </td>
                      ) : (
                        classTPs.map((tp) => {
                          const achieved = isTPAchieved(
                            tp,
                            assessment,
                            db.penilaianMode
                          );
                          const rawScore = assessment?.tpResults[tp.id]?.score;
                          return (
                            <td
                              key={tp.id}
                              title={`${tp.kode}: ${achieved ? 'Tercapai' : 'Belum Tercapai'}${
                                rawScore !== null && rawScore !== undefined
                                  ? ` (Nilai: ${rawScore})`
                                  : ''
                              }`}
                              className="py-3 px-2 text-center border-r border-slate-100 tabular-nums"
                            >
                              {db.penilaianMode === 'checklist' ? (
                                <span
                                  className={`inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                                    achieved
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-red-50 text-red-700'
                                  }`}
                                >
                                  {achieved ? '✓' : '✗'}
                                </span>
                              ) : rawScore !== null && rawScore !== undefined ? (
                                <span
                                  className={`font-semibold ${
                                    achieved ? 'text-emerald-800' : 'text-red-600'
                                  }`}
                                >
                                  {rawScore}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          );
                        })
                      )}

                      <td className="py-3 px-2.5 text-center border-r border-slate-100 bg-emerald-50/20 tabular-nums">
                        <div className="font-semibold text-emerald-900">
                          {metrics.achievedCount}/{metrics.totalTP}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {metrics.percentage}%
                        </div>
                      </td>
                      <td className="py-3 px-2.5 text-center font-semibold text-slate-800 border-r border-emerald-200 bg-emerald-50/20 tabular-nums">
                        {metrics.avgTPScore !== null ? metrics.avgTPScore : '-'}
                      </td>

                      <td className="py-3 px-2.5 text-center font-medium text-slate-800 border-r border-slate-100 bg-amber-50/15 tabular-nums">
                        {sumatif.sts !== null ? sumatif.sts : '-'}
                      </td>
                      <td className="py-3 px-2.5 text-center font-medium text-slate-800 border-r border-slate-100 bg-amber-50/15 tabular-nums">
                        {sumatif.sas !== null ? sumatif.sas : '-'}
                      </td>
                      <td className="py-3 px-2.5 text-center font-semibold text-amber-900 border-r border-amber-200 bg-amber-50/25 tabular-nums">
                        {metrics.avgSumatifScore !== null
                          ? metrics.avgSumatifScore
                          : '-'}
                      </td>

                      <td className="py-3 px-3 text-center font-bold text-sm text-emerald-950 border-r border-emerald-100 bg-emerald-50/40 tabular-nums">
                        {metrics.finalScore}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-800 border-r border-emerald-100 bg-emerald-50/40">
                        {metrics.predikat}
                      </td>
                      <td className="py-3 px-3 border-r border-emerald-100 bg-emerald-50/40">
                        {metrics.isTuntas ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Tuntas
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            Belum Tuntas
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center bg-emerald-50/40 tabular-nums">
                        <span
                          className={`font-bold ${
                            rank <= 3 ? 'text-amber-700' : 'text-slate-800'
                          }`}
                        >
                          {rank}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Reset Data Confirmation Dialog */}
      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Semua Data Aplikasi?"
        description="Seluruh perubahan siswa, TP, nilai, dan pengaturan sekolah akan dikembalikan ke data contoh awal (Kelas 4)."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setResetOpen(false)}>
            Batal
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              onResetAllData();
              setResetOpen(false);
              setStatusMessage('Seluruh data berhasil direset ke kondisi awal.');
              window.setTimeout(() => setStatusMessage(''), 4000);
            }}
          >
            Ya, Reset Data
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
