import { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  Upload,
  Users,
  Pencil,
  Trash2,
  Download,
  FileDown,
  FileText,
  FileSpreadsheet,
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
import {
  Input,
  Label,
  Select,
  Textarea,
} from '@/src/components/ui/form-controls';
import { KelasRequiredBanner } from '@/src/components/KelasRequiredBanner';
import { createSampleStudentsForKelas } from '@/src/data/defaultCurriculum';
import { downloadCSV } from '@/src/lib/storage';
import {
  exportDataSiswaToPDF,
  exportDataSiswaToWord,
} from '@/src/lib/raportExport';
import type { AppDatabase, KelasLevel, Student } from '@/src/types/raport';

interface DataSiswaViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onAddStudent: (student: Omit<Student, 'id'>) => void;
  onAddStudentsBatch: (students: Student[]) => void;
  onUpdateStudent: (student: Student) => void;
  onDeleteStudent: (id: string) => void;
}

export function DataSiswaView({
  db,
  onSelectKelas,
  onAddStudent,
  onAddStudentsBatch,
  onUpdateStudent,
  onDeleteStudent,
}: DataSiswaViewProps) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  // Import CSV dialog
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importError, setImportError] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [isExportingWord, setIsExportingWord] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Student form fields
  const [nisn, setNisn] = useState('');
  const [nis, setNis] = useState('');
  const [nama, setNama] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'L' | 'P'>('L');
  const [ttl, setTtl] = useState('');
  const [formError, setFormError] = useState('');

  const classStudents = useMemo(() => {
    if (!db.selectedKelas) return [];
    const list = db.students.filter((s) => s.kelas === db.selectedKelas);
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q)
    );
  }, [db.students, db.selectedKelas, search]);

  if (!db.selectedKelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const kelas = db.selectedKelas;

  const openAddModal = () => {
    setEditingStudent(null);
    setNisn('');
    setNis('');
    setNama('');
    setJenisKelamin('L');
    setTtl('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (stu: Student) => {
    setEditingStudent(stu);
    setNisn(stu.nisn);
    setNis(stu.nis);
    setNama(stu.nama);
    setJenisKelamin(stu.jenisKelamin);
    setTtl(stu.ttl);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || !nisn.trim()) {
      setFormError('NISN dan Nama Lengkap siswa wajib diisi.');
      return;
    }
    if (editingStudent) {
      onUpdateStudent({
        ...editingStudent,
        nisn: nisn.trim(),
        nis: nis.trim() || '-',
        nama: nama.trim(),
        jenisKelamin,
        ttl: ttl.trim() || '-',
      });
    } else {
      onAddStudent({
        kelas,
        nisn: nisn.trim(),
        nis: nis.trim() || '-',
        nama: nama.trim(),
        jenisKelamin,
        ttl: ttl.trim() || '-',
      });
    }
    setModalOpen(false);
  };

  const handleInsertSampleStudents = () => {
    const samples = createSampleStudentsForKelas(kelas);
    onAddStudentsBatch(samples);
    setFeedbackMsg(
      `5 siswa contoh berhasil ditambahkan ke Kelas ${kelas}.`
    );
    window.setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleCSVFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target?.result ?? '');
      setCsvText(text);
      setImportError('');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleProcessImportCSV = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      setImportError('Tempelkan data CSV atau unggah file CSV terlebih dahulu.');
      return;
    }

    const parsedStudents: Student[] = [];
    lines.forEach((line, idx) => {
      const separator = line.includes(';') ? ';' : ',';
      const cols = line.split(separator).map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cols.length < 2) return;

      // Skip header line
      const firstColLower = cols[0].toLowerCase();
      if (
        idx === 0 &&
        (firstColLower === 'nisn' ||
          firstColLower === 'no' ||
          firstColLower.includes('nisn'))
      ) {
        return;
      }

      // Format: NISN,Nama,L/P (or NISN,NIS,Nama,L/P,TTL)
      let stuNisn = cols[0];
      let stuNis = '-';
      let stuNama = cols[1];
      let stuJkRaw = cols[2] ?? 'L';
      let stuTtl = '-';

      if (cols.length >= 4 && (cols[3].toUpperCase() === 'L' || cols[3].toUpperCase() === 'P')) {
        stuNis = cols[1] || '-';
        stuNama = cols[2];
        stuJkRaw = cols[3];
        stuTtl = cols[4] || '-';
      } else if (cols.length >= 4) {
        stuTtl = cols[3];
      }

      if (!stuNama) return;
      const jk: 'L' | 'P' =
        stuJkRaw.toUpperCase().startsWith('P') ? 'P' : 'L';

      parsedStudents.push({
        id: `stu-csv-${kelas}-${Date.now()}-${idx}`,
        kelas,
        nisn: stuNisn || '-',
        nis: stuNis,
        nama: stuNama,
        jenisKelamin: jk,
        ttl: stuTtl,
      });
    });

    if (parsedStudents.length === 0) {
      setImportError(
        'Tidak ada baris siswa valid yang ditemukan. Gunakan format: NISN,Nama,L/P'
      );
      return;
    }

    onAddStudentsBatch(parsedStudents);
    setImportOpen(false);
    setCsvText('');
    setImportError('');
    setFeedbackMsg(
      `${parsedStudents.length} siswa berhasil diimpor ke Kelas ${kelas}.`
    );
    window.setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleDownloadCSVTemplate = () => {
    downloadCSV(
      `template_siswa_kelas_${kelas}.csv`,
      ['NISN', 'Nama', 'L/P'],
      [
        ['0151234561', 'Abdullah Azzam', 'L'],
        ['0151234562', 'Fatimah Az-Zahra', 'P'],
      ]
    );
  };

  const handleExportPDF = () => {
    exportDataSiswaToPDF({
      settings: db.settings,
      kelas,
      students: classStudents,
    });
    setFeedbackMsg('File PDF Data Siswa (F4) berhasil diunduh.');
    window.setTimeout(() => setFeedbackMsg(''), 4000);
  };

  const handleExportWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    try {
      await exportDataSiswaToWord({
        settings: db.settings,
        kelas,
        students: classStudents,
      });
      setFeedbackMsg('File Word (.docx) Data Siswa (F4) berhasil diunduh.');
      window.setTimeout(() => setFeedbackMsg(''), 4000);
    } catch {
      setFeedbackMsg('Gagal membuat file Word (.docx). Silakan coba lagi.');
      window.setTimeout(() => setFeedbackMsg(''), 4000);
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'No',
      'NISN',
      'NIS',
      'Nama Lengkap',
      'L/P',
      'Tempat, Tanggal Lahir',
    ];
    const csvRows = classStudents.map((stu, idx) => [
      idx + 1,
      stu.nisn,
      stu.nis,
      stu.nama,
      stu.jenisKelamin,
      stu.ttl,
    ]);
    downloadCSV(
      `data_siswa_kelas_${kelas}_${db.settings.semester}.csv`,
      headers,
      csvRows
    );
    setFeedbackMsg('File CSV / Excel Data Siswa berhasil diunduh.');
    window.setTimeout(() => setFeedbackMsg(''), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data Siswa — Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Kelola daftar peserta didik, impor CSV, atau isi contoh siswa untuk simulasi cepat
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={handleExportPDF}>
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
          <Button variant="outline" onClick={handleInsertSampleStudents}>
            <Users className="h-4 w-4" />
            Isi 5 Siswa Contoh
          </Button>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
          <Button variant="default" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Tambah Siswa
          </Button>
        </div>
      </div>

      {feedbackMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {feedbackMsg}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Daftar Peserta Didik Kelas {kelas}</CardTitle>
            <CardDescription>
              Total {db.students.filter((s) => s.kelas === kelas).length} siswa terdaftar
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NISN, atau NIS..."
              className="pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {classStudents.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">
                {search
                  ? `Tidak ada siswa yang cocok dengan pencarian "${search}".`
                  : `Belum ada data siswa di Kelas ${kelas}.`}
              </p>
              {!search && (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={handleInsertSampleStudents}>
                    <Users className="h-4 w-4" />
                    Isi 5 Siswa Contoh
                  </Button>
                  <Button size="sm" onClick={openAddModal}>
                    <Plus className="h-4 w-4" />
                    Tambah Siswa Manual
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-14">No</th>
                    <th className="py-3 px-4 font-semibold w-32">NISN</th>
                    <th className="py-3 px-4 font-semibold w-32">NIS</th>
                    <th className="py-3 px-4 font-semibold">Nama Lengkap</th>
                    <th className="py-3 px-4 font-semibold text-center w-20">
                      L/P
                    </th>
                    <th className="py-3 px-4 font-semibold">
                      Tempat, Tanggal Lahir
                    </th>
                    <th className="py-3 px-4 font-semibold text-right w-28">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((stu, idx) => (
                    <tr
                      key={stu.id}
                      className="hover:bg-emerald-50/40 transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {stu.nisn}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {stu.nis}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {stu.nama}
                      </td>
                      <td className="py-3 px-4 text-center font-medium text-slate-700">
                        {stu.jenisKelamin}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{stu.ttl}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${stu.nama}`}
                            onClick={() => openEditModal(stu)}
                          >
                            <Pencil className="h-4 w-4 text-slate-600" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${stu.nama}`}
                            onClick={() => setDeleteTarget(stu)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Student Modal */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudent ? 'Edit Data Siswa' : `Tambah Siswa — Kelas ${kelas}`}
        description="Isi identitas resmi peserta didik untuk keperluan buku raport."
      >
        <form onSubmit={handleSaveStudent} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="stu-nisn">NISN</Label>
              <Input
                id="stu-nisn"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                placeholder="015xxxxxxx"
              />
            </div>
            <div>
              <Label htmlFor="stu-nis">NIS</Label>
              <Input
                id="stu-nis"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="222304xxx"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="stu-nama">Nama Lengkap Siswa</Label>
            <Input
              id="stu-nama"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama lengkap sesuai akta/ijazah"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="stu-jk">Jenis Kelamin</Label>
              <Select
                id="stu-jk"
                value={jenisKelamin}
                onChange={(e) => setJenisKelamin(e.target.value as 'L' | 'P')}
              >
                <option value="L">Laki-laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="stu-ttl">Tempat, Tanggal Lahir</Label>
              <Input
                id="stu-ttl"
                value={ttl}
                onChange={(e) => setTtl(e.target.value)}
                placeholder="Bandung, 14 Maret 2015"
              />
            </div>
          </div>
          {formError && (
            <p className="text-sm font-medium text-red-600">{formError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="default">
              Simpan Siswa
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Import CSV Modal */}
      <Dialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title={`Import Data Siswa CSV — Kelas ${kelas}`}
        description="Gunakan format kolom: NISN,Nama,L/P (pisahkan dengan koma atau titik koma)."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="text-xs text-slate-600">
              Format contoh: <span className="font-mono font-semibold">0151234561,Ahmad Fauzan,L</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadCSVTemplate}
            >
              <Download className="h-3.5 w-3.5" />
              Unduh Template CSV
            </Button>
          </div>

          <div>
            <Label htmlFor="csv-file">Pilih File CSV dari Komputer</Label>
            <input
              ref={fileInputRef}
              id="csv-file"
              type="file"
              accept=".csv,.txt"
              onChange={handleCSVFileUpload}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-50 cursor-pointer"
            />
          </div>

          <div>
            <Label htmlFor="csv-textarea">Atau Tempel Isi CSV di Sini</Label>
            <Textarea
              id="csv-textarea"
              rows={6}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setImportError('');
              }}
              placeholder={`NISN,Nama,L/P\n0151234561,Abdullah Azzam,L\n0151234562,Fatimah Az-Zahra,P`}
              className="font-mono text-xs"
            />
          </div>

          {importError && (
            <p className="text-sm font-medium text-red-600">{importError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>
              Batal
            </Button>
            <Button variant="default" onClick={handleProcessImportCSV}>
              Proses Import CSV
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Delete Student Confirmation */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Data Siswa?"
        description="Data penilaian dan raport milik siswa ini juga akan dihapus."
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700">
              Anda akan menghapus siswa{' '}
              <span className="font-semibold text-slate-900">
                {deleteTarget.nama}
              </span>{' '}
              (NISN: {deleteTarget.nisn}).
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  onDeleteStudent(deleteTarget.id);
                  setDeleteTarget(null);
                }}
              >
                Ya, Hapus Siswa
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
