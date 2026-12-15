import { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  BookOpen,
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
import {
  DEFAULT_TPS,
  getActiveElemenForKelas,
} from '@/src/data/defaultCurriculum';
import { downloadCSV } from '@/src/lib/storage';
import { exportDataTPToPDF, exportDataTPToWord } from '@/src/lib/raportExport';
import type {
  AppDatabase,
  ElemenPAI,
  KelasLevel,
  TujuanPembelajaran,
} from '@/src/types/raport';

interface DataTPViewProps {
  db: AppDatabase;
  onSelectKelas: (kelas: KelasLevel) => void;
  onAddTP: (tp: Omit<TujuanPembelajaran, 'id'>) => void;
  onUpdateTP: (tp: TujuanPembelajaran) => void;
  onDeleteTP: (id: string) => void;
  onResetClassTPs: (kelas: KelasLevel, defaultTPs: TujuanPembelajaran[]) => void;
}

export function DataTPView({
  db,
  onSelectKelas,
  onAddTP,
  onUpdateTP,
  onDeleteTP,
  onResetClassTPs,
}: DataTPViewProps) {
  const [filterElemen, setFilterElemen] = useState<'all' | ElemenPAI>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTP, setEditingTP] = useState<TujuanPembelajaran | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TujuanPembelajaran | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Form state
  const [kode, setKode] = useState('');
  const [elemen, setElemen] = useState<ElemenPAI>("Al-Qur'an-Hadis");
  const [bunyi, setBunyi] = useState('');
  const [kktp, setKktp] = useState('75');
  const [formError, setFormError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isExportingWord, setIsExportingWord] = useState(false);

  if (!db.selectedKelas) {
    return <KelasRequiredBanner onSelectKelas={onSelectKelas} />;
  }

  const kelas = db.selectedKelas;
  const activeElemen = getActiveElemenForKelas(kelas);
  const classTPs = db.tps.filter(
    (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
  );
  const filteredTPs =
    filterElemen === 'all'
      ? classTPs
      : classTPs.filter((tp) => tp.elemen === filterElemen);

  const openAddModal = () => {
    const nextNum = classTPs.length + 1;
    setEditingTP(null);
    setKode(`TP ${kelas}.${nextNum}`);
    setElemen(activeElemen[0]);
    setBunyi('Peserta didik dapat ');
    setKktp('75');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (tp: TujuanPembelajaran) => {
    setEditingTP(tp);
    setKode(tp.kode);
    setElemen(tp.elemen);
    setBunyi(tp.bunyi);
    setKktp(String(tp.kktp));
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedKode = kode.trim();
    const trimmedBunyi = bunyi.trim();
    const parsedKktp = Number(kktp);
    if (!trimmedKode || !trimmedBunyi) {
      setFormError('Kode TP dan bunyi TP wajib diisi.');
      return;
    }
    if (Number.isNaN(parsedKktp) || parsedKktp < 0 || parsedKktp > 100) {
      setFormError('KKTP harus berupa angka antara 0 sampai 100.');
      return;
    }

    if (editingTP) {
      onUpdateTP({
        ...editingTP,
        kode: trimmedKode,
        elemen,
        bunyi: trimmedBunyi,
        kktp: parsedKktp,
      });
    } else {
      onAddTP({
        kelas,
        kode: trimmedKode,
        elemen,
        bunyi: trimmedBunyi,
        kktp: parsedKktp,
      });
    }
    setModalOpen(false);
  };

  const handleResetClassTPs = () => {
    const defaults = DEFAULT_TPS.filter((tp) => tp.kelas === kelas);
    onResetClassTPs(kelas, defaults);
    setResetConfirmOpen(false);
  };

  const filterLabel =
    filterElemen === 'all' ? 'Semua Elemen' : filterElemen;

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(''), 4000);
  };

  const handleExportPDF = () => {
    exportDataTPToPDF({
      settings: db.settings,
      kelas,
      filterLabel,
      tps: filteredTPs,
    });
    showStatus('File PDF Data TP (F4) berhasil diunduh.');
  };

  const handleExportWord = async () => {
    if (isExportingWord) return;
    setIsExportingWord(true);
    try {
      await exportDataTPToWord({
        settings: db.settings,
        kelas,
        filterLabel,
        tps: filteredTPs,
      });
      showStatus('File Word (.docx) Data TP (F4) berhasil diunduh.');
    } catch {
      showStatus('Gagal membuat file Word (.docx). Silakan coba lagi.');
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'No',
      'Kelas',
      'Kode TP',
      'Elemen',
      'Rumusan Tujuan Pembelajaran (TP)',
      'KKTP',
    ];
    const csvRows = filteredTPs.map((tp, idx) => [
      idx + 1,
      `Kelas ${tp.kelas}`,
      tp.kode,
      tp.elemen,
      tp.bunyi,
      tp.kktp,
    ]);
    downloadCSV(
      `data_tp_pai_kelas_${kelas}_${db.settings.semester}.csv`,
      headers,
      csvRows
    );
    showStatus('File CSV / Excel Data TP berhasil diunduh.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data Tujuan Pembelajaran (TP) — Kelas {kelas}
          </h1>
          <p className="text-sm text-slate-500">
            Acuan CP Nomor 020 Tahun 2026 (BKPDM) PAI & Budi Pekerti · {classTPs.length} TP aktif pada 5 elemen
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
          <Button
            variant="outline"
            onClick={() => setResetConfirmOpen(true)}
          >
            <RotateCcw className="h-4 w-4" />
            Muat TP Default
          </Button>
          <Button variant="default" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Tambah TP
          </Button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {statusMessage}
        </div>
      )}

      {/* Filter Segmented Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setFilterElemen('all')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            filterElemen === 'all'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Semua Elemen ({classTPs.length})
        </button>
        {activeElemen.map((el) => {
          const count = classTPs.filter((tp) => tp.elemen === el).length;
          return (
            <button
              key={el}
              type="button"
              onClick={() => setFilterElemen(el)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterElemen === el
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {el} ({count})
            </button>
          );
        })}
      </div>

      {/* TP Table */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Tujuan Pembelajaran & KKTP</CardTitle>
          <CardDescription>
            Setiap TP memiliki Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) default 75 yang digunakan sebagai batas ketuntasan otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {filteredTPs.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <BookOpen className="h-6 w-6" />
              </div>
              <p className="text-sm text-slate-600">
                Belum ada Tujuan Pembelajaran pada filter ini.
              </p>
              <Button size="sm" onClick={openAddModal}>
                <Plus className="h-4 w-4" />
                Tambah TP Pertama
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold w-28">Kode TP</th>
                    <th className="py-3 px-4 font-semibold w-44">Elemen</th>
                    <th className="py-3 px-4 font-semibold">
                      Rumusan Tujuan Pembelajaran (TP)
                    </th>
                    <th className="py-3 px-4 font-semibold text-center w-24">
                      KKTP
                    </th>
                    <th className="py-3 px-4 font-semibold text-right w-28">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTPs.map((tp) => (
                    <tr
                      key={tp.id}
                      className="hover:bg-emerald-50/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-emerald-800 whitespace-nowrap tabular-nums">
                        {tp.kode}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium whitespace-nowrap">
                        {tp.elemen}
                      </td>
                      <td className="py-3.5 px-4 text-slate-800 leading-relaxed">
                        {tp.bunyi}
                      </td>
                      <td className="py-3.5 px-4 text-center font-semibold text-slate-800 tabular-nums">
                        {tp.kktp}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Edit ${tp.kode}`}
                            onClick={() => openEditModal(tp)}
                          >
                            <Pencil className="h-4 w-4 text-slate-600" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${tp.kode}`}
                            onClick={() => setDeleteTarget(tp)}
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

      {/* Add / Edit TP Dialog */}
      <Dialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTP ? `Edit ${editingTP.kode}` : `Tambah TP Baru — Kelas ${kelas}`}
        description="Sesuaikan kode, elemen, rumusan tujuan pembelajaran, dan nilai KKTP."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="tp-kode">Kode TP</Label>
              <Input
                id="tp-kode"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                placeholder={`Contoh: TP ${kelas}.1`}
              />
            </div>
            <div>
              <Label htmlFor="tp-kktp">Nilai KKTP (0–100)</Label>
              <Input
                id="tp-kktp"
                type="number"
                min={0}
                max={100}
                value={kktp}
                onChange={(e) => setKktp(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="tp-elemen">Elemen PAI & BP</Label>
            <Select
              id="tp-elemen"
              value={elemen}
              onChange={(e) => setElemen(e.target.value as ElemenPAI)}
            >
              {activeElemen.map((el) => (
                <option key={el} value={el}>
                  {el}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="tp-bunyi">Bunyi Tujuan Pembelajaran</Label>
            <Textarea
              id="tp-bunyi"
              value={bunyi}
              onChange={(e) => setBunyi(e.target.value)}
              placeholder="Peserta didik dapat..."
              rows={3}
            />
          </div>
          {formError && (
            <p className="text-sm font-medium text-red-600">{formError}</p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="default">
              Simpan TP
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete TP Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Tujuan Pembelajaran?"
        description="TP yang dihapus tidak akan tampil lagi pada matriks penilaian maupun raport kelas ini."
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="font-semibold text-slate-900">
                {deleteTarget.kode} · {deleteTarget.elemen}
              </p>
              <p className="mt-1 text-slate-600">{deleteTarget.bunyi}</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Batal
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  onDeleteTP(deleteTarget.id);
                  setDeleteTarget(null);
                }}
              >
                Ya, Hapus TP
              </Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* Reset TP Default Confirmation */}
      <Dialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title={`Muat Ulang TP Default Kelas ${kelas}?`}
        description="Daftar TP khusus Kelas ini akan dikembalikan ke database bawaan Kurikulum Merdeka."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={() => setResetConfirmOpen(false)}>
            Batal
          </Button>
          <Button variant="default" onClick={handleResetClassTPs}>
            Muat TP Default
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
