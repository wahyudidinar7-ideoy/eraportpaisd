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
import { calculateStudentMetrics } from '@/src/lib/calculations';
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

  const rows = classStudents.map((student) => {
    const assessment = db.assessments[student.id];
    const metrics = calculateStudentMetrics(
      classTPs,
      activeElemen,
      assessment,
      db.penilaianMode
    );
    return { student, assessment, metrics };
  });

  const handleExportCSV = () => {
    const headers = [
      'No',
      'NISN',
      'NIS',
      'Nama Siswa',
      'L/P',
      'TP Tercapai',
      'Total TP',
      'Ketercapaian (%)',
      'Rata-rata TP',
      'Rata-rata Sumatif',
      'Nilai Akhir',
      'Predikat',
      'Status KKTP',
    ];
    const csvRows = rows.map(({ student, metrics }, index) => [
      index + 1,
      student.nisn,
      student.nis,
      student.nama,
      student.jenisKelamin,
      metrics.achievedCount,
      metrics.totalTP,
      `${metrics.percentage}%`,
      metrics.avgTPScore ?? '-',
      metrics.avgSumatifScore ?? '-',
      metrics.finalScore,
      metrics.predikat,
      metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas',
    ]);
    downloadCSV(
      `rekap_nilai_pai_kelas_${kelas}_${db.settings.semester}.csv`,
      headers,
      csvRows
    );
    setStatusMessage('File CSV rekap nilai berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleExportPDF = () => {
    exportRekapToPDF({
      settings: db.settings,
      kelas,
      penilaianMode: db.penilaianMode,
      rows: rows.map(({ student, metrics }) => ({ student, metrics })),
    });
    setStatusMessage('File PDF rekap nilai (F4) berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleExportWord = () => {
    exportRekapToWord({
      settings: db.settings,
      kelas,
      penilaianMode: db.penilaianMode,
      rows: rows.map(({ student, metrics }) => ({ student, metrics })),
    });
    setStatusMessage('File Word (.doc) rekap nilai (F4) berhasil diunduh.');
    window.setTimeout(() => setStatusMessage(''), 4000);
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
            Rekapitulasi ketuntasan Tujuan Pembelajaran, Nilai Akhir PAI & BP, ekspor Excel/CSV, serta pencadangan data
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="default" onClick={handleExportPDF}>
            <FileDown className="h-4 w-4" />
            Simpan PDF
          </Button>
          <Button variant="gold" onClick={handleExportWord}>
            <FileText className="h-4 w-4" />
            Simpan Word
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
          <CardTitle>Tabel Rekapitulasi Nilai PAI & BP — Kelas {kelas}</CardTitle>
          <CardDescription>
            Tahun Ajaran {db.settings.tahunAjaran} · Semester {db.settings.semester} · Mode Penilaian:{' '}
            {db.penilaianMode === 'checklist' ? 'Checklist TP' : 'Nilai Angka & Sumatif'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada peserta didik terdaftar di Kelas {kelas}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-12">No</th>
                    <th className="py-3 px-4 font-semibold w-28">NISN</th>
                    <th className="py-3 px-4 font-semibold">Nama Siswa</th>
                    <th className="py-3 px-4 font-semibold text-center w-14">
                      L/P
                    </th>
                    <th className="py-3 px-4 font-semibold text-center">
                      TP Tercapai
                    </th>
                    <th className="py-3 px-4 font-semibold text-center">
                      Ketercapaian
                    </th>
                    <th className="py-3 px-4 font-semibold text-center">
                      Nilai Akhir
                    </th>
                    <th className="py-3 px-4 font-semibold">Predikat</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map(({ student, metrics }, idx) => (
                    <tr
                      key={student.id}
                      className="hover:bg-emerald-50/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                        {student.nisn}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {student.nama}
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-700">
                        {student.jenisKelamin}
                      </td>
                      <td className="py-3.5 px-4 text-center font-medium text-slate-800 tabular-nums">
                        {metrics.achievedCount} / {metrics.totalTP}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-emerald-800 tabular-nums">
                        {metrics.percentage}%
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-slate-900 tabular-nums">
                        {metrics.finalScore}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {metrics.predikat}
                      </td>
                      <td className="py-3.5 px-4">
                        {metrics.isTuntas ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-4 w-4" />
                            Tuntas
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                            <AlertCircle className="h-4 w-4" />
                            Belum Tuntas
                          </span>
                        )}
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
