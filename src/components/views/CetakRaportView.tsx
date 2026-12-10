import { useEffect, useRef, useState } from 'react';
import {
  Printer,
  ChevronLeft,
  ChevronRight,
  Eye,
  Edit3,
  Plus,
  Trash2,
  FileDown,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/src/components/ui/card';
import {
  Input,
  Label,
  Select,
  Textarea,
} from '@/src/components/ui/form-controls';
import { KelasRequiredBanner } from '@/src/components/KelasRequiredBanner';
import { getActiveElemenForKelas } from '@/src/data/defaultCurriculum';
import {
  calculateStudentMetrics,
  createEmptyExtra,
  generateAutoDescription,
  isTPAchieved,
} from '@/src/lib/calculations';
import { exportRaportToPDF, exportRaportToWord } from '@/src/lib/raportExport';
import type {
  AppDatabase,
  ExtracurricularItem,
  KelasLevel,
  StudentReportExtra,
} from '@/src/types/raport';

interface CetakRaportViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onUpdateStudentExtra: (studentId: string, extra: StudentReportExtra) => void;
}

type RaportFormat = 'lengkap' | 'ringkas';

function getFaseByKelas(kelas: KelasLevel): string {
  if (kelas <= 2) return 'Fase A';
  if (kelas <= 4) return 'Fase B';
  return 'Fase C';
}

export function CetakRaportView({
  db,
  onSelectKelas,
  onUpdateStudentExtra,
}: CetakRaportViewProps) {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [raportFormat, setRaportFormat] = useState<RaportFormat>('lengkap');
  const [showEditor, setShowEditor] = useState<boolean>(false);
  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string>('');
  const paperRef = useRef<HTMLDivElement | null>(null);

  const kelas = db.selectedKelas;
  const classStudents = kelas
    ? db.students.filter((s) => s.kelas === kelas)
    : [];

  useEffect(() => {
    if (classStudents.length === 0) {
      setSelectedStudentId('');
      return;
    }
    const exists = classStudents.some((s) => s.id === selectedStudentId);
    if (!exists) {
      setSelectedStudentId(classStudents[0].id);
    }
  }, [classStudents, selectedStudentId]);

  if (!kelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const activeElemen = getActiveElemenForKelas(kelas);
  const classTPs = db.tps.filter(
    (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
  );

  if (classStudents.length === 0) {
    return (
      <Card>
        <CardContent className="p-10 text-center text-sm text-slate-600">
          Belum ada data siswa di Kelas {kelas}. Tambahkan siswa di menu Data Siswa untuk mencetak raport.
        </CardContent>
      </Card>
    );
  }

  const currentIndex = Math.max(
    0,
    classStudents.findIndex((s) => s.id === selectedStudentId)
  );
  const student = classStudents[currentIndex] ?? classStudents[0];
  const assessment = db.assessments[student.id];
  const metrics = calculateStudentMetrics(
    classTPs,
    activeElemen,
    assessment,
    db.penilaianMode
  );

  const autoDesc = generateAutoDescription(student.nama, metrics);
  const deskripsi =
    assessment?.deskripsi?.capaianTertinggi ||
    assessment?.deskripsi?.perluDitingkatkan
      ? assessment.deskripsi
      : autoDesc;

  const extra: StudentReportExtra = assessment?.extra ?? createEmptyExtra();
  const waliKelas = db.settings.waliKelasPerKelas[kelas] || '-';
  const fase = getFaseByKelas(kelas);

  const showExportFeedback = (msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => setExportNotice(''), 4000);
  };

  const handlePrev = () => {
    const prevIdx =
      (currentIndex - 1 + classStudents.length) % classStudents.length;
    setSelectedStudentId(classStudents[prevIdx].id);
  };

  const handleNext = () => {
    const nextIdx = (currentIndex + 1) % classStudents.length;
    setSelectedStudentId(classStudents[nextIdx].id);
  };

  const handleLihatRaport = () => {
    setShowEditor(false);
    paperRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePrint = () => {
    setShowEditor(false);
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleSavePDF = async () => {
    if (!paperRef.current || isExportingPDF) return;
    setShowEditor(false);
    setIsExportingPDF(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      await exportRaportToPDF(paperRef.current, student.nama, kelas);
      showExportFeedback(
        `File PDF F4 (1 halaman) untuk ${student.nama} berhasil diunduh.`
      );
    } catch {
      window.print();
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleSaveWord = () => {
    exportRaportToWord({
      settings: db.settings,
      kelas,
      fase,
      waliKelas,
      student,
      classTPs,
      assessment,
      penilaianMode: db.penilaianMode,
      metrics,
      deskripsi,
      extra,
      raportFormat,
    });
    showExportFeedback(
      `File Word (.doc) ukuran F4 untuk ${student.nama} berhasil diunduh.`
    );
  };

  const updateAttendance = (
    field: 'sakit' | 'izin' | 'alpa',
    value: number
  ) => {
    onUpdateStudentExtra(student.id, {
      ...extra,
      attendance: {
        ...extra.attendance,
        [field]: Math.max(0, value),
      },
    });
  };

  const addExtracurricular = () => {
    const newItem: ExtracurricularItem = {
      id: `eks-${Date.now()}`,
      kegiatan: '',
      predikat: 'Baik',
      keterangan: '',
    };
    onUpdateStudentExtra(student.id, {
      ...extra,
      ekstrakurikuler: [...extra.ekstrakurikuler, newItem],
    });
  };

  const updateExtracurricular = (
    itemId: string,
    field: keyof ExtracurricularItem,
    value: string
  ) => {
    onUpdateStudentExtra(student.id, {
      ...extra,
      ekstrakurikuler: extra.ekstrakurikuler.map((item) =>
        item.id === itemId ? { ...item, [field]: value } : item
      ),
    });
  };

  const removeExtracurricular = (itemId: string) => {
    onUpdateStudentExtra(student.id, {
      ...extra,
      ekstrakurikuler: extra.ekstrakurikuler.filter(
        (item) => item.id !== itemId
      ),
    });
  };

  return (
    <div className="space-y-5">
      {/* Control Toolbar (Hidden during Print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Cetak &amp; Ekspor Raport — Kelas {kelas}
            </h1>
            <p className="text-sm text-slate-500">
              Pratinjau presisi 1 halaman kertas F4 (215 × 330 mm) — identik dengan hasil ekspor Word, PDF, dan Cetak
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={showEditor ? 'gold' : 'outline'}
              onClick={() => setShowEditor((prev) => !prev)}
            >
              <Edit3 className="h-4 w-4" />
              {showEditor ? 'Tutup Form Pelengkap' : 'Edit Kehadiran & Catatan'}
            </Button>
            <Button variant="secondary" onClick={handleLihatRaport}>
              <Eye className="h-4 w-4" />
              Lihat Raport
            </Button>
            <Button
              variant="gold"
              onClick={handleSaveWord}
            >
              <FileText className="h-4 w-4" />
              Simpan Word
            </Button>
            <Button
              variant="default"
              onClick={handleSavePDF}
              disabled={isExportingPDF}
            >
              <FileDown className="h-4 w-4" />
              {isExportingPDF ? 'Menyimpan PDF...' : 'Simpan PDF'}
            </Button>
            <Button variant="outline" onClick={handlePrint}>
              <Printer className="h-4 w-4" />
              Cetak
            </Button>
          </div>
        </div>

        {exportNotice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {exportNotice}
          </div>
        )}

        {/* Navigation & Format Selector */}
        <Card>
          <CardContent className="p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrev}
                aria-label="Siswa Sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
                Siswa Sebelumnya
              </Button>
              <div className="min-w-[230px]">
                <Select
                  aria-label="Pilih Siswa"
                  value={student.id}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                >
                  {classStudents.map((s, idx) => (
                    <option key={s.id} value={s.id}>
                      {idx + 1}. {s.nama} ({s.nis})
                    </option>
                  ))}
                </Select>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNext}
                aria-label="Siswa Berikutnya"
              >
                Siswa Berikutnya
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setRaportFormat('lengkap')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  raportFormat === 'lengkap'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Raport Lengkap (Dengan Daftar TP)
              </button>
              <button
                type="button"
                onClick={() => setRaportFormat('ringkas')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  raportFormat === 'ringkas'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Raport Ringkas (Nilai + Deskripsi)
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Optional Inline Editor for Attendance, Extracurricular & Teacher Notes */}
        {showEditor && (
          <Card className="border-emerald-200">
            <CardHeader>
              <CardTitle>Data Pelengkap Raport — {student.nama}</CardTitle>
              <CardDescription>
                Ubah data ketidakhadiran, kegiatan ekstrakurikuler, serta catatan Guru PAI &amp; Wali Kelas
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="absen-sakit">Sakit (Hari)</Label>
                  <Input
                    id="absen-sakit"
                    type="number"
                    min={0}
                    value={extra.attendance.sakit}
                    onChange={(e) =>
                      updateAttendance('sakit', Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="absen-izin">Izin (Hari)</Label>
                  <Input
                    id="absen-izin"
                    type="number"
                    min={0}
                    value={extra.attendance.izin}
                    onChange={(e) =>
                      updateAttendance('izin', Number(e.target.value) || 0)
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="absen-alpa">
                    Tanpa Keterangan / Alpa (Hari)
                  </Label>
                  <Input
                    id="absen-alpa"
                    type="number"
                    min={0}
                    value={extra.attendance.alpa}
                    onChange={(e) =>
                      updateAttendance('alpa', Number(e.target.value) || 0)
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="mb-0">Kegiatan Ekstrakurikuler</Label>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addExtracurricular}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Tambah Ekstrakurikuler
                  </Button>
                </div>
                {extra.ekstrakurikuler.map((eks) => (
                  <div
                    key={eks.id}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-center"
                  >
                    <div className="sm:col-span-4">
                      <Input
                        value={eks.kegiatan}
                        onChange={(e) =>
                          updateExtracurricular(
                            eks.id,
                            'kegiatan',
                            e.target.value
                          )
                        }
                        placeholder="Nama kegiatan (mis. Tahfidz)"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Select
                        value={eks.predikat}
                        onChange={(e) =>
                          updateExtracurricular(
                            eks.id,
                            'predikat',
                            e.target.value
                          )
                        }
                      >
                        <option value="Sangat Baik">Sangat Baik</option>
                        <option value="Baik">Baik</option>
                        <option value="Cukup">Cukup</option>
                      </Select>
                    </div>
                    <div className="sm:col-span-4">
                      <Input
                        value={eks.keterangan}
                        onChange={(e) =>
                          updateExtracurricular(
                            eks.id,
                            'keterangan',
                            e.target.value
                          )
                        }
                        placeholder="Keterangan capaian"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Hapus ekstrakurikuler"
                        onClick={() => removeExtracurricular(eks.id)}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <Label htmlFor="catatan-pai">Catatan Guru PAI &amp; BP</Label>
                  <Textarea
                    id="catatan-pai"
                    rows={3}
                    value={extra.catatanGuruPAI}
                    onChange={(e) =>
                      onUpdateStudentExtra(student.id, {
                        ...extra,
                        catatanGuruPAI: e.target.value,
                      })
                    }
                    placeholder="Catatan perkembangan ibadah dan akhlak peserta didik..."
                  />
                </div>
                <div>
                  <Label htmlFor="catatan-wali">Catatan Wali Kelas</Label>
                  <Textarea
                    id="catatan-wali"
                    rows={3}
                    value={extra.catatanWaliKelas}
                    onChange={(e) =>
                      onUpdateStudentExtra(student.id, {
                        ...extra,
                        catatanWaliKelas: e.target.value,
                      })
                    }
                    placeholder="Catatan umum dari wali kelas..."
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Paper Size Label */}
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            Pratinjau Dokumen F4 (215 × 330 mm) · Presisi 1 Halaman
          </span>
          <span className="tabular-nums">
            Siswa {currentIndex + 1} dari {classStudents.length}
          </span>
        </div>
      </div>

      {/* F4 PAPER STAGE (Exact 215mm x 330mm 1-Page Preview & Export Source) */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <div
          ref={paperRef}
          className="f4-paper-sheet print-only-container mx-auto border border-slate-300 shadow-sm text-slate-900"
        >
          <div>
            {/* KOP SEKOLAH RESMI */}
            <header className="border-b-[3px] border-double border-emerald-900 pb-2.5 mb-2.5 flex items-center gap-3.5">
              {db.settings.logoSekolah ? (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden">
                  <img
                    src={db.settings.logoSekolah}
                    alt={`Logo ${db.settings.namaSekolah}`}
                    className="h-12 w-12 object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border-2 border-emerald-800 bg-emerald-50 text-emerald-900">
                  <svg
                    viewBox="0 0 48 48"
                    className="h-9 w-9"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M24 6L38 12V24C38 33 31.8 40 24 42C16.2 40 10 33 10 24V12L24 6Z"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      fill="#ECFDF5"
                    />
                    <path
                      d="M16 20C18.5 18.5 21.5 18.5 24 20C26.5 18.5 29.5 18.5 32 20V31C29.5 29.5 26.5 29.5 24 31C21.5 29.5 18.5 29.5 16 31V20Z"
                      stroke="#047857"
                      strokeWidth="2"
                      fill="#FFFFFF"
                    />
                    <path d="M24 20V31" stroke="#C59B27" strokeWidth="2" />
                    <circle cx="24" cy="13.5" r="2.2" fill="#C59B27" />
                  </svg>
                </div>
              )}
              <div className="flex-1 text-center">
                <p className="text-[10px] font-bold tracking-wider text-emerald-900 uppercase">
                  Laporan Capaian Hasil Belajar · Kurikulum Merdeka (CP 020 Tahun 2026)
                </p>
                <h2 className="text-lg font-bold text-slate-900 tracking-tight leading-tight mt-0.5">
                  {db.settings.namaSekolah}
                </h2>
                <p className="text-[10.5px] text-slate-700 mt-0.5">
                  NPSN: {db.settings.npsn} · {db.settings.alamat}
                </p>
              </div>
            </header>

            {/* JUDUL MATA PELAJARAN */}
            <div className="text-center mb-2.5">
              <h3 className="text-[12px] font-bold tracking-wide text-slate-900 uppercase">
                Raport Mata Pelajaran Pendidikan Agama Islam dan Budi Pekerti
              </h3>
            </div>

            {/* IDENTITAS SISWA */}
            <table className="w-full border border-slate-400 bg-slate-50/70 text-[11px] mb-3 border-collapse">
              <tbody>
                <tr>
                  <td className="py-1 px-2 text-slate-600 w-[18%]">
                    Nama Peserta Didik
                  </td>
                  <td className="py-1 w-[2%]">:</td>
                  <td className="py-1 px-1.5 font-bold text-slate-900 w-[33%]">
                    {student.nama}
                  </td>
                  <td className="py-1 px-2 text-slate-600 w-[15%]">
                    Kelas / Fase
                  </td>
                  <td className="py-1 w-[2%]">:</td>
                  <td className="py-1 px-1.5 font-semibold text-slate-900 w-[30%]">
                    Kelas {kelas} ({fase})
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-slate-600">NIS / NISN</td>
                  <td className="py-1">:</td>
                  <td className="py-1 px-1.5 font-semibold text-slate-900 tabular-nums">
                    {student.nis} / {student.nisn}
                  </td>
                  <td className="py-1 px-2 text-slate-600">Semester</td>
                  <td className="py-1">:</td>
                  <td className="py-1 px-1.5 font-semibold text-slate-900">
                    {db.settings.semester}
                  </td>
                </tr>
                <tr>
                  <td className="py-1 px-2 text-slate-600">
                    Tempat, Tgl Lahir
                  </td>
                  <td className="py-1">:</td>
                  <td className="py-1 px-1.5 text-slate-900">{student.ttl}</td>
                  <td className="py-1 px-2 text-slate-600">Tahun Ajaran</td>
                  <td className="py-1">:</td>
                  <td className="py-1 px-1.5 font-semibold text-slate-900 tabular-nums">
                    {db.settings.tahunAjaran}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* A. CAPAIAN NILAI AKHIR & DESKRIPSI */}
            <div className="mb-3">
              <h4 className="text-[11px] font-bold uppercase tracking-wide text-emerald-900 mb-1">
                A. Capaian Kompetensi &amp; Nilai Akhir PAI &amp; BP
              </h4>
              <table className="w-full border-collapse border border-slate-500 text-[11px]">
                <thead>
                  <tr className="bg-emerald-800 text-white">
                    <th className="border border-slate-500 py-1.5 px-2 text-left w-[24%]">
                      Mata Pelajaran
                    </th>
                    <th className="border border-slate-500 py-1.5 px-1.5 text-center w-[10%]">
                      Nilai Akhir
                    </th>
                    <th className="border border-slate-500 py-1.5 px-1.5 text-center w-[14%]">
                      Predikat
                    </th>
                    <th className="border border-slate-500 py-1.5 px-2 text-left">
                      Deskripsi Capaian Kompetensi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-500 p-2 font-semibold align-top leading-snug">
                      Pendidikan Agama Islam dan Budi Pekerti
                      <div className="mt-1 text-[10px] font-normal text-slate-600 tabular-nums">
                        Ketuntasan TP: {metrics.achievedCount} dari{' '}
                        {metrics.totalTP} TP ({metrics.percentage}%)
                      </div>
                    </td>
                    <td className="border border-slate-500 p-2 text-center text-base font-bold text-slate-900 align-top tabular-nums">
                      {metrics.finalScore}
                    </td>
                    <td className="border border-slate-500 p-2 text-center font-semibold text-emerald-900 align-top">
                      {metrics.predikat}
                    </td>
                    <td className="border border-slate-500 p-2 space-y-1.5 align-top leading-snug">
                      <div>
                        <span className="font-semibold text-emerald-900">
                          Capaian Tertinggi:{' '}
                        </span>
                        <span>{deskripsi.capaianTertinggi}</span>
                      </div>
                      {deskripsi.perluDitingkatkan && (
                        <div className="pt-1 border-t border-slate-200">
                          <span className="font-semibold text-amber-900">
                            Perlu Ditingkatkan:{' '}
                          </span>
                          <span>{deskripsi.perluDitingkatkan}</span>
                        </div>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* B. RINCIAN KETERCAPAIAN TP (RAPORT LENGKAP) */}
            {raportFormat === 'lengkap' && (
              <div className="mb-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wide text-emerald-900 mb-1">
                  B. Rincian Ketercapaian Tujuan Pembelajaran (TP)
                </h4>
                <table className="w-full border-collapse border border-slate-500 text-[10.5px] leading-snug">
                  <thead>
                    <tr className="bg-emerald-50 text-slate-900">
                      <th className="border border-slate-500 py-1.5 px-2 text-left w-[21%]">
                        Elemen
                      </th>
                      <th className="border border-slate-500 py-1.5 px-2 text-left">
                        Tujuan Pembelajaran (TP)
                      </th>
                      <th className="border border-slate-500 py-1.5 px-1.5 text-center w-[15%]">
                        Status Capaian
                      </th>
                      <th className="border border-slate-500 py-1.5 px-2 text-left w-[22%]">
                        Keterangan / Nilai
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {classTPs.map((tp) => {
                      const achieved = isTPAchieved(
                        tp,
                        assessment,
                        db.penilaianMode
                      );
                      const rawScore = assessment?.tpResults[tp.id]?.score;
                      return (
                        <tr key={tp.id}>
                          <td className="border border-slate-500 py-1 px-2 font-medium align-top">
                            {tp.elemen}
                          </td>
                          <td className="border border-slate-500 py-1 px-2 align-top">
                            <span className="font-semibold">{tp.kode}:</span>{' '}
                            {tp.bunyi}
                          </td>
                          <td
                            className={`border border-slate-500 py-1 px-1.5 text-center font-semibold align-top ${
                              achieved ? 'text-emerald-800' : 'text-red-700'
                            }`}
                          >
                            {achieved ? 'Tercapai' : 'Belum Tercapai'}
                          </td>
                          <td className="border border-slate-500 py-1 px-2 text-slate-700 align-top">
                            {db.penilaianMode === 'angka' &&
                            rawScore !== null &&
                            rawScore !== undefined ? (
                              <span className="tabular-nums">
                                Nilai: <strong>{rawScore}</strong> (KKTP{' '}
                                {tp.kktp})
                              </span>
                            ) : achieved ? (
                              'Sudah menguasai tujuan pembelajaran.'
                            ) : (
                              'Perlu bimbingan dan penguatan.'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* C & D: EKSTRAKURIKULER & KETIDAKHADIRAN */}
            <table className="w-full border-collapse mb-3 print-break-inside-avoid">
              <tbody>
                <tr>
                  <td className="w-[66%] align-top pr-2.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-wide text-emerald-900 mb-1">
                      {raportFormat === 'lengkap' ? 'C.' : 'B.'}{' '}
                      Ekstrakurikuler
                    </h4>
                    <table className="w-full border-collapse border border-slate-500 text-[10.5px]">
                      <thead>
                        <tr className="bg-emerald-50">
                          <th className="border border-slate-500 py-1 px-1.5 text-center w-[8%]">
                            No
                          </th>
                          <th className="border border-slate-500 py-1 px-2 text-left">
                            Kegiatan
                          </th>
                          <th className="border border-slate-500 py-1 px-1.5 text-center w-[22%]">
                            Predikat
                          </th>
                          <th className="border border-slate-500 py-1 px-2 text-left">
                            Keterangan
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {extra.ekstrakurikuler.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="border border-slate-500 py-1.5 px-2 text-center text-slate-500"
                            >
                              -
                            </td>
                          </tr>
                        ) : (
                          extra.ekstrakurikuler.map((eks, idx) => (
                            <tr key={eks.id}>
                              <td className="border border-slate-500 py-1 px-1.5 text-center tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-500 py-1 px-2 font-medium">
                                {eks.kegiatan || '-'}
                              </td>
                              <td className="border border-slate-500 py-1 px-1.5 text-center">
                                {eks.predikat || '-'}
                              </td>
                              <td className="border border-slate-500 py-1 px-2">
                                {eks.keterangan || '-'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </td>
                  <td className="w-[34%] align-top">
                    <h4 className="text-[11px] font-bold uppercase tracking-wide text-emerald-900 mb-1">
                      {raportFormat === 'lengkap' ? 'D.' : 'C.'} Ketidakhadiran
                    </h4>
                    <table className="w-full border-collapse border border-slate-500 text-[10.5px]">
                      <tbody>
                        <tr>
                          <td className="border border-slate-500 py-1 px-2">
                            Sakit
                          </td>
                          <td className="border border-slate-500 py-1 px-2 text-right font-semibold tabular-nums w-[38%]">
                            {extra.attendance.sakit} hari
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-500 py-1 px-2">
                            Izin
                          </td>
                          <td className="border border-slate-500 py-1 px-2 text-right font-semibold tabular-nums">
                            {extra.attendance.izin} hari
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-slate-500 py-1 px-2">
                            Tanpa Keterangan
                          </td>
                          <td className="border border-slate-500 py-1 px-2 text-right font-semibold tabular-nums">
                            {extra.attendance.alpa} hari
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* CATATAN GURU PAI & WALI KELAS */}
            <table className="w-full border-collapse mb-4 print-break-inside-avoid">
              <tbody>
                <tr>
                  <td className="w-[49%] border border-slate-500 p-2 align-top text-[10.5px]">
                    <div className="font-bold text-emerald-900 mb-0.5">
                      Catatan Guru PAI &amp; Budi Pekerti
                    </div>
                    <p className="text-slate-800 leading-snug">
                      {extra.catatanGuruPAI ||
                        'Terus tingkatkan semangat belajar dan pembiasaan ibadah sehari-hari.'}
                    </p>
                  </td>
                  <td className="w-[2%]"></td>
                  <td className="w-[49%] border border-slate-500 p-2 align-top text-[10.5px]">
                    <div className="font-bold text-emerald-900 mb-0.5">
                      Catatan Wali Kelas ({waliKelas})
                    </div>
                    <p className="text-slate-800 leading-snug">
                      {extra.catatanWaliKelas ||
                        'Pertahankan sikap disiplin dan kerja sama yang baik di sekolah.'}
                    </p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* TANDA TANGAN RESMI (Serasi tepat di bawah selesai nilai & catatan raport) */}
          <div className="print-break-inside-avoid mt-5 pt-1">
            <table className="w-full text-center text-[11px] border-collapse">
              <tbody>
                <tr>
                  <td className="w-[33%] align-top">
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Orang Tua / Wali</p>
                    <div className="h-12" />
                    <p className="font-semibold underline underline-offset-4">
                      ........................................
                    </p>
                  </td>
                  <td className="w-[34%] align-top">
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Kepala Sekolah</p>
                    <div className="h-12" />
                    <p className="font-bold underline underline-offset-2">
                      {db.settings.namaKepalaSekolah}
                    </p>
                    <p className="text-[10px] text-slate-700 tabular-nums">
                      NIP. {db.settings.nipKepalaSekolah || '-'}
                    </p>
                  </td>
                  <td className="w-[33%] align-top">
                    <p>
                      {db.settings.kotaRaport}, {db.settings.tanggalRaport}
                    </p>
                    <p className="font-semibold">Guru PAI &amp; Budi Pekerti</p>
                    <div className="h-12" />
                    <p className="font-bold underline underline-offset-2">
                      {db.settings.namaGuruPAI}
                    </p>
                    <p className="text-[10px] text-slate-700 tabular-nums">
                      NIP. {db.settings.nipGuruPAI || '-'}
                    </p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
