import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  ClipboardCheck,
  TableProperties,
  Printer,
  Settings,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { Select } from '@/src/components/ui/form-controls';
import { DashboardView } from '@/src/components/views/DashboardView';
import { DataTPView } from '@/src/components/views/DataTPView';
import { DataSiswaView } from '@/src/components/views/DataSiswaView';
import { PenilaianTPView } from '@/src/components/views/PenilaianTPView';
import { RekapNilaiView } from '@/src/components/views/RekapNilaiView';
import { CetakRaportView } from '@/src/components/views/CetakRaportView';
import { PengaturanView } from '@/src/components/views/PengaturanView';
import { getActiveElemenForKelas } from '@/src/data/defaultCurriculum';
import {
  calculateStudentMetrics,
  createEmptyAssessment,
  generateAutoDescription,
} from '@/src/lib/calculations';
import {
  loadDatabase,
  normalizeAssessments,
  resetDatabase,
  saveDatabase,
} from '@/src/lib/storage';
import type {
  AppDatabase,
  KelasLevel,
  NavSection,
  PenilaianMode,
  SchoolSettings,
  Student,
  StudentAssessmentRecord,
  StudentDescription,
  StudentReportExtra,
  TujuanPembelajaran,
} from '@/src/types/raport';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tp', label: 'Data TP', icon: BookOpen },
  { id: 'siswa', label: 'Data Siswa', icon: Users },
  { id: 'penilaian', label: 'Penilaian TP', icon: ClipboardCheck },
  { id: 'rekap', label: 'Rekap Nilai', icon: TableProperties },
  { id: 'raport', label: 'Cetak Raport', icon: Printer },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const syncStudentDescription = (
    prevDb: AppDatabase,
    studentId: string,
    updatedAssessment: StudentAssessmentRecord
  ): StudentAssessmentRecord => {
    const student = prevDb.students.find((s) => s.id === studentId);
    if (!student || updatedAssessment.deskripsi.isManual) {
      return updatedAssessment;
    }
    const activeElemen = getActiveElemenForKelas(student.kelas);
    const classTPs = prevDb.tps.filter(
      (tp) => tp.kelas === student.kelas && activeElemen.includes(tp.elemen)
    );
    const metrics = calculateStudentMetrics(
      classTPs,
      activeElemen,
      updatedAssessment,
      prevDb.penilaianMode
    );
    return {
      ...updatedAssessment,
      deskripsi: generateAutoDescription(student.nama, metrics, updatedAssessment),
    };
  };

  const handleSelectKelas = (kelas: KelasLevel | null) => {
    setDb((prev) => ({ ...prev, selectedKelas: kelas }));
  };

  const handleChangeMode = (mode: PenilaianMode) => {
    setDb((prev) => ({ ...prev, penilaianMode: mode }));
  };

  const handleSaveSettings = (settings: SchoolSettings) => {
    setDb((prev) => ({ ...prev, settings }));
  };

  const handleAddTP = (tpInput: Omit<TujuanPembelajaran, 'id'>) => {
    const newTP: TujuanPembelajaran = {
      ...tpInput,
      id: `tp-${tpInput.kelas}-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      tps: [...prev.tps, newTP],
    }));
  };

  const handleUpdateTP = (updatedTP: TujuanPembelajaran) => {
    setDb((prev) => ({
      ...prev,
      tps: prev.tps.map((tp) => (tp.id === updatedTP.id ? updatedTP : tp)),
    }));
  };

  const handleDeleteTP = (id: string) => {
    setDb((prev) => ({
      ...prev,
      tps: prev.tps.filter((tp) => tp.id !== id),
    }));
  };

  const handleResetClassTPs = (
    kelas: KelasLevel,
    defaultTPs: TujuanPembelajaran[]
  ) => {
    setDb((prev) => ({
      ...prev,
      tps: [...prev.tps.filter((tp) => tp.kelas !== kelas), ...defaultTPs],
    }));
  };

  const handleAddStudent = (stuInput: Omit<Student, 'id'>) => {
    const newStudent: Student = {
      ...stuInput,
      id: `stu-${stuInput.kelas}-${Date.now()}`,
    };
    setDb((prev) => ({
      ...prev,
      students: [...prev.students, newStudent],
      assessments: {
        ...prev.assessments,
        [newStudent.id]: createEmptyAssessment(),
      },
    }));
  };

  const handleAddStudentsBatch = (newStudents: Student[]) => {
    setDb((prev) => {
      const nextAssessments = { ...prev.assessments };
      for (const stu of newStudents) {
        if (!nextAssessments[stu.id]) {
          nextAssessments[stu.id] = createEmptyAssessment();
        }
      }
      return {
        ...prev,
        students: [...prev.students, ...newStudents],
        assessments: nextAssessments,
      };
    });
  };

  const handleUpdateStudent = (updatedStudent: Student) => {
    setDb((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === updatedStudent.id ? updatedStudent : s
      ),
    }));
  };

  const handleDeleteStudent = (id: string) => {
    setDb((prev) => {
      const nextAssessments = { ...prev.assessments };
      delete nextAssessments[id];
      return {
        ...prev,
        students: prev.students.filter((s) => s.id !== id),
        assessments: nextAssessments,
      };
    });
  };

  const handleToggleTPChecklist = (
    studentId: string,
    tpId: string,
    achieved: boolean
  ) => {
    setDb((prev) => {
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      const existingItem = current.tpResults[tpId] ?? {
        achieved: false,
        score: null,
      };
      const updatedAssessment: StudentAssessmentRecord = {
        ...current,
        tpResults: {
          ...current.tpResults,
          [tpId]: {
            ...existingItem,
            achieved,
          },
        },
      };
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: syncStudentDescription(
            prev,
            studentId,
            updatedAssessment
          ),
        },
      };
    });
  };

  const handleChangeTPScore = (
    studentId: string,
    tpId: string,
    score: number | null,
    kktp: number
  ) => {
    setDb((prev) => {
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      const updatedAssessment: StudentAssessmentRecord = {
        ...current,
        tpResults: {
          ...current.tpResults,
          [tpId]: {
            score,
            achieved: score !== null ? score >= kktp : false,
          },
        },
      };
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: syncStudentDescription(
            prev,
            studentId,
            updatedAssessment
          ),
        },
      };
    });
  };

  const handleMarkAllAchieved = (studentId: string, kelas: KelasLevel) => {
    setDb((prev) => {
      const activeElemen = getActiveElemenForKelas(kelas);
      const classTPs = prev.tps.filter(
        (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
      );
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      const nextTPResults = { ...current.tpResults };

      for (const tp of classTPs) {
        const existing = nextTPResults[tp.id];
        const nextScore =
          existing?.score !== null &&
          existing?.score !== undefined &&
          existing.score >= tp.kktp
            ? existing.score
            : Math.max(tp.kktp, 85);
        nextTPResults[tp.id] = {
          achieved: true,
          score: prev.penilaianMode === 'angka' ? nextScore : existing?.score ?? null,
        };
      }

      const updatedAssessment: StudentAssessmentRecord = {
        ...current,
        tpResults: nextTPResults,
      };

      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: syncStudentDescription(
            prev,
            studentId,
            updatedAssessment
          ),
        },
      };
    });
  };

  const handleChangeSumatif = (
    studentId: string,
    field: 'sts' | 'sas',
    value: number | null
  ) => {
    setDb((prev) => {
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      const updatedAssessment: StudentAssessmentRecord = {
        ...current,
        sumatif: {
          ...current.sumatif,
          [field]: value,
        },
      };
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: syncStudentDescription(
            prev,
            studentId,
            updatedAssessment
          ),
        },
      };
    });
  };

  const handleUpdateDescription = (
    studentId: string,
    deskripsi: StudentDescription
  ) => {
    setDb((prev) => {
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: {
            ...current,
            deskripsi,
          },
        },
      };
    });
  };

  const handleGenerateAllDescriptions = (kelas: KelasLevel) => {
    setDb((prev) => {
      const activeElemen = getActiveElemenForKelas(kelas);
      const classTPs = prev.tps.filter(
        (tp) => tp.kelas === kelas && activeElemen.includes(tp.elemen)
      );
      const classStudents = prev.students.filter((s) => s.kelas === kelas);
      const nextAssessments = { ...prev.assessments };

      for (const student of classStudents) {
        const current =
          nextAssessments[student.id] ?? createEmptyAssessment();
        const metrics = calculateStudentMetrics(
          classTPs,
          activeElemen,
          current,
          prev.penilaianMode
        );
        nextAssessments[student.id] = {
          ...current,
          deskripsi: generateAutoDescription(student.nama, metrics, current),
        };
      }

      return {
        ...prev,
        assessments: nextAssessments,
      };
    });
  };

  const handleUpdateStudentExtra = (
    studentId: string,
    extra: StudentReportExtra
  ) => {
    setDb((prev) => {
      const current =
        prev.assessments[studentId] ?? createEmptyAssessment();
      return {
        ...prev,
        assessments: {
          ...prev.assessments,
          [studentId]: {
            ...current,
            extra,
          },
        },
      };
    });
  };

  const handleRestoreDatabase = (newDb: AppDatabase) => {
    const normalizedDb: AppDatabase = {
      ...newDb,
      assessments: normalizeAssessments(newDb.assessments),
    };
    setDb(normalizedDb);
    saveDatabase(normalizedDb);
  };

  const handleResetAllData = () => {
    const fresh = resetDatabase();
    setDb(fresh);
  };

  const navigateTo = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAF9] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-[264px] shrink-0 bg-emerald-950 text-emerald-50 flex flex-col border-r border-emerald-900 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-emerald-900/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-white truncate">
                E-RAPORT PAI SD
              </div>
              <div className="text-[11px] text-amber-300/90 font-medium truncate">
                CP 020 Tahun 2026 · Berbasis TP
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="lg:hidden rounded-lg p-1 text-emerald-200 hover:bg-emerald-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-800 text-white shadow-xs ring-1 ring-amber-400/40'
                    : 'text-emerald-100/80 hover:bg-emerald-900/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-amber-300' : 'text-emerald-300/80'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-emerald-900/80 px-5 py-4 text-[11px] text-emerald-200/70 space-y-1">
          <p className="font-medium text-emerald-100/90 truncate">
            {db.settings.namaGuruPAI}
          </p>
          <p>Penyimpanan Lokal Browser (Offline Ready)</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Institutional Header */}
        <header className="no-print sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {db.settings.namaSekolah}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                  <span>TA {db.settings.tahunAjaran}</span>
                  <span aria-hidden="true">·</span>
                  <span>Semester {db.settings.semester}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-emerald-800">
                    {db.selectedKelas
                      ? `Kelas ${db.selectedKelas}`
                      : 'Kelas Belum Dipilih'}
                  </span>
                </div>
              </div>
            </div>

            {/* Active Class Quick Switcher */}
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="header-kelas-select"
                className="text-xs font-semibold text-slate-600 whitespace-nowrap hidden sm:inline"
              >
                Kelas Aktif:
              </label>
              <div className="w-36">
                <Select
                  id="header-kelas-select"
                  value={db.selectedKelas ? String(db.selectedKelas) : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    handleSelectKelas(
                      val === '' ? null : (Number(val) as KelasLevel)
                    );
                  }}
                  className="h-9 text-xs font-semibold text-emerald-900 border-emerald-200 bg-emerald-50/50"
                >
                  <option value="">-- Pilih Kelas --</option>
                  <option value="1">Kelas 1</option>
                  <option value="2">Kelas 2</option>
                  <option value="3">Kelas 3</option>
                  <option value="4">Kelas 4</option>
                  <option value="5">Kelas 5</option>
                  <option value="6">Kelas 6</option>
                </Select>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DashboardView
              db={db}
              onSelectKelas={handleSelectKelas}
              onNavigate={navigateTo}
            />
          )}

          {activeNav === 'tp' && (
            <DataTPView
              db={db}
              onSelectKelas={handleSelectKelas}
              onAddTP={handleAddTP}
              onUpdateTP={handleUpdateTP}
              onDeleteTP={handleDeleteTP}
              onResetClassTPs={handleResetClassTPs}
            />
          )}

          {activeNav === 'siswa' && (
            <DataSiswaView
              db={db}
              onSelectKelas={handleSelectKelas}
              onAddStudent={handleAddStudent}
              onAddStudentsBatch={handleAddStudentsBatch}
              onUpdateStudent={handleUpdateStudent}
              onDeleteStudent={handleDeleteStudent}
            />
          )}

          {activeNav === 'penilaian' && (
            <PenilaianTPView
              db={db}
              onSelectKelas={handleSelectKelas}
              onChangeMode={handleChangeMode}
              onToggleTPChecklist={handleToggleTPChecklist}
              onChangeTPScore={handleChangeTPScore}
              onMarkAllAchieved={handleMarkAllAchieved}
              onChangeSumatif={handleChangeSumatif}
              onUpdateDescription={handleUpdateDescription}
              onGenerateAllDescriptions={handleGenerateAllDescriptions}
            />
          )}

          {activeNav === 'rekap' && (
            <RekapNilaiView
              db={db}
              onSelectKelas={handleSelectKelas}
              onRestoreDatabase={handleRestoreDatabase}
              onResetAllData={handleResetAllData}
            />
          )}

          {activeNav === 'raport' && (
            <CetakRaportView
              db={db}
              onSelectKelas={handleSelectKelas}
              onUpdateStudentExtra={handleUpdateStudentExtra}
            />
          )}

          {activeNav === 'pengaturan' && (
            <PengaturanView
              db={db}
              onSelectKelas={handleSelectKelas}
              onSaveSettings={handleSaveSettings}
              onRestoreDatabase={handleRestoreDatabase}
              onResetAllData={handleResetAllData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
