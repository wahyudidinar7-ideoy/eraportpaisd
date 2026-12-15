import { useEffect, useRef, useState } from 'react';
import {
  Save,
  CheckCircle2,
  Download,
  Upload,
  RotateCcw,
  ImagePlus,
  Trash2,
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
import { Input, Label, Select } from '@/src/components/ui/form-controls';
import { downloadCSV, downloadJSON } from '@/src/lib/storage';
import {
  buildIdentitasRows,
  exportIdentitasToPDF,
  exportIdentitasToWord,
} from '@/src/lib/raportExport';
import type {
  AppDatabase,
  KelasLevel,
  SchoolSettings,
  SemesterType,
} from '@/src/types/raport';

interface PengaturanViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel | null) => void;
  onSaveSettings: (settings: SchoolSettings) => void;
  onRestoreDatabase: (newDb: AppDatabase) => void;
  onResetAllData: () => void;
}

export function PengaturanView({
  db,
  onSelectKelas,
  onSaveSettings,
  onRestoreDatabase,
  onResetAllData,
}: PengaturanViewProps) {
  const [form, setForm] = useState<SchoolSettings>(db.settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [exportNotice, setExportNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const restoreRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(db.settings);
  }, [db.settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorNotice('File logo harus berupa gambar (PNG, JPG, atau SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const rawDataUrl = String(ev.target?.result ?? '');
      if (!rawDataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSize = 240;
        let width = img.width || maxSize;
        let height = img.height || maxSize;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const resized = canvas.toDataURL('image/png');
          setForm((prev) => ({ ...prev, logoSekolah: resized }));
          setErrorNotice('');
        } else {
          setForm((prev) => ({ ...prev, logoSekolah: rawDataUrl }));
          setErrorNotice('');
        }
      };
      img.onerror = () => {
        setErrorNotice('Gagal memuat file gambar logo.');
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const activeKelas: KelasLevel = db.selectedKelas ?? 4;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(form);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3500);
  };

  const handleBackupJSON = () => {
    downloadJSON(
      `backup_eraport_pai_sd_${new Date().toISOString().slice(0, 10)}.json`,
      db
    );
  };

  const handleRestoreJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result ?? ''));
        if (!parsed || !parsed.settings || !Array.isArray(parsed.tps)) {
          setErrorNotice('Format file backup JSON tidak valid.');
          return;
        }
        onRestoreDatabase(parsed as AppDatabase);
        setErrorNotice('');
        setSavedNotice(true);
        window.setTimeout(() => setSavedNotice(false), 3500);
      } catch {
        setErrorNotice('Gagal membaca file JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const showExportNotice = (msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => setExportNotice(''), 4000);
  };

  const handleExportIdentitasPDF = () => {
    exportIdentitasToPDF(form);
    showExportNotice('File PDF Identitas Satuan Pendidikan (F4) berhasil diunduh.');
  };

  const handleExportIdentitasWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    setErrorNotice('');
    try {
      await exportIdentitasToWord(form);
      showExportNotice('File Word (.docx) Identitas Satuan Pendidikan (F4) berhasil diunduh.');
    } catch {
      setErrorNotice('Gagal membuat file Word (.docx). Silakan coba lagi.');
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportIdentitasCSV = () => {
    const identitasRows = buildIdentitasRows(form);
    downloadCSV(
      `identitas_sekolah_${(form.namaSekolah || 'pai_sd').replace(/[^a-zA-Z0-9_-]+/g, '_')}.csv`,
      ['No', 'Komponen Identitas', 'Keterangan / Data'],
      identitasRows.map(([label, value], idx) => [idx + 1, label, value])
    );
    showExportNotice('File CSV / Excel Identitas Satuan Pendidikan berhasil diunduh.');
  };

  const levels: KelasLevel[] = [1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Sekolah & Raport
        </h1>
        <p className="text-sm text-slate-500">
          Konfigurasi identitas sekolah, kepala sekolah, guru PAI, wali kelas, tahun ajaran, dan kelas aktif
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Pengaturan sekolah berhasil disimpan ke LocalStorage dan otomatis tampil di raport.
        </div>
      )}

      {exportNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {exportNotice}
        </div>
      )}

      {errorNotice && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {errorNotice}
        </div>
      )}

      {/* Pilih Kelas Aktif */}
      <Card>
        <CardHeader>
          <CardTitle>Pilih Kelas Aktif (Kelas 1 – 6)</CardTitle>
          <CardDescription>
            Setiap kelas memiliki database Tujuan Pembelajaran (TP) dan daftar siswa tersendiri.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            {levels.map((k) => (
              <Button
                key={k}
                variant={db.selectedKelas === k ? 'default' : 'outline'}
                onClick={() => onSelectKelas(k)}
              >
                Kelas {k}
              </Button>
            ))}
            <Button
              variant={db.selectedKelas === null ? 'gold' : 'ghost'}
              onClick={() => onSelectKelas(null)}
            >
              Kosongkan Pilihan Kelas
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Form Identitas Sekolah */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <CardTitle>Identitas Satuan Pendidikan & Penandatangan</CardTitle>
              <CardDescription>
                Data di bawah ini otomatis muncul pada Header aplikasi dan Kop / Tanda Tangan Raport.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportIdentitasPDF}
              >
                <FileDown className="h-4 w-4" />
                Simpan PDF
              </Button>
              <Button
                type="button"
                variant="gold"
                size="sm"
                onClick={handleExportIdentitasWord}
                disabled={isExportingWord}
              >
                <FileText className="h-4 w-4" />
                {isExportingWord ? 'Menyimpan Word...' : 'Simpan Word'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportIdentitasCSV}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export CSV / Excel
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <Label htmlFor="set-sekolah">Nama Sekolah</Label>
                <Input
                  id="set-sekolah"
                  value={form.namaSekolah}
                  onChange={(e) =>
                    setForm({ ...form, namaSekolah: e.target.value })
                  }
                  required
                />
              </div>
              <div>
                <Label htmlFor="set-npsn">NPSN</Label>
                <Input
                  id="set-npsn"
                  value={form.npsn}
                  onChange={(e) => setForm({ ...form, npsn: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="set-alamat">Alamat Sekolah</Label>
              <Input
                id="set-alamat"
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <Label htmlFor="set-logo">Logo Sekolah (Kop Raport &amp; Rekap Nilai)</Label>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white overflow-hidden">
                  {form.logoSekolah ? (
                    <img
                      src={form.logoSekolah}
                      alt="Preview Logo Sekolah"
                      className="h-14 w-14 object-contain"
                    />
                  ) : (
                    <span className="text-[11px] font-medium text-slate-400 text-center px-1">
                      Belum ada logo
                    </span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <ImagePlus className="h-4 w-4" />
                      {form.logoSekolah ? 'Ganti Logo Sekolah' : 'Unggah Logo Sekolah'}
                    </Button>
                    {form.logoSekolah && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm((prev) => ({ ...prev, logoSekolah: '' }))}
                      >
                        <Trash2 className="h-4 w-4 text-red-600" />
                        Hapus Logo
                      </Button>
                    )}
                    <input
                      ref={logoInputRef}
                      id="set-logo"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoUpload}
                      className="hidden"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Format PNG, JPG, atau SVG. Setelah unggah, klik &ldquo;Simpan Pengaturan Sekolah&rdquo; agar tampil otomatis di Kop Raport dan Rekap.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="set-kepsek">Nama Kepala Sekolah</Label>
                <Input
                  id="set-kepsek"
                  value={form.namaKepalaSekolah}
                  onChange={(e) =>
                    setForm({ ...form, namaKepalaSekolah: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-nip-kepsek">NIP Kepala Sekolah</Label>
                <Input
                  id="set-nip-kepsek"
                  value={form.nipKepalaSekolah}
                  onChange={(e) =>
                    setForm({ ...form, nipKepalaSekolah: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="set-guru-pai">Nama Guru PAI & BP</Label>
                <Input
                  id="set-guru-pai"
                  value={form.namaGuruPAI}
                  onChange={(e) =>
                    setForm({ ...form, namaGuruPAI: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-nip-pai">NIP Guru PAI & BP</Label>
                <Input
                  id="set-nip-pai"
                  value={form.nipGuruPAI}
                  onChange={(e) =>
                    setForm({ ...form, nipGuruPAI: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="set-wali">
                  Wali Kelas (Kelas {activeKelas})
                </Label>
                <Input
                  id="set-wali"
                  value={form.waliKelasPerKelas[activeKelas] || ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      waliKelasPerKelas: {
                        ...form.waliKelasPerKelas,
                        [activeKelas]: e.target.value,
                      },
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-ta">Tahun Ajaran</Label>
                <Input
                  id="set-ta"
                  value={form.tahunAjaran}
                  onChange={(e) =>
                    setForm({ ...form, tahunAjaran: e.target.value })
                  }
                  placeholder="2025/2026"
                />
              </div>
              <div>
                <Label htmlFor="set-semester">Semester</Label>
                <Select
                  id="set-semester"
                  value={form.semester}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      semester: e.target.value as SemesterType,
                    })
                  }
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="set-kota">Kota Penerbitan Raport</Label>
                <Input
                  id="set-kota"
                  value={form.kotaRaport}
                  onChange={(e) =>
                    setForm({ ...form, kotaRaport: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="set-tanggal">Tanggal Raport</Label>
                <Input
                  id="set-tanggal"
                  value={form.tanggalRaport}
                  onChange={(e) =>
                    setForm({ ...form, tanggalRaport: e.target.value })
                  }
                  placeholder="20 Desember 2025"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" size="lg" variant="default">
                <Save className="h-4 w-4" />
                Simpan Pengaturan Sekolah
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Backup & Restore Card */}
      <Card>
        <CardHeader>
          <CardTitle>Pencadangan & Pemulihan Data (LocalStorage)</CardTitle>
          <CardDescription>
            Semua data tersimpan otomatis di browser Anda. Lakukan backup JSON secara berkala untuk memindahkan data ke perangkat lain.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={handleBackupJSON}>
            <Download className="h-4 w-4" />
            Backup Data JSON
          </Button>
          <Button
            variant="outline"
            onClick={() => restoreRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Restore Data JSON
          </Button>
          <input
            ref={restoreRef}
            type="file"
            accept=".json"
            onChange={handleRestoreJSON}
            className="hidden"
          />
          <Button variant="destructive" onClick={() => setResetOpen(true)}>
            <RotateCcw className="h-4 w-4" />
            Reset Data ke Contoh Awal
          </Button>
        </CardContent>
      </Card>

      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Data Aplikasi?"
        description="Semua data yang Anda ubah akan kembali ke data awal (contoh Kelas 4 dengan 5 siswa dan 8 TP)."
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
            }}
          >
            Ya, Reset Data
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
