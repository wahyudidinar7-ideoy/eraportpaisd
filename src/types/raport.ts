export type KelasLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type ElemenPAI =
  | "Al-Qur'an-Hadis"
  | 'Akidah'
  | 'Akhlak'
  | 'Fikih'
  | 'Sejarah Peradaban Islam';

export type PenilaianMode = 'checklist' | 'angka';

export type SemesterType = 'Ganjil' | 'Genap';

export type NavSection =
  | 'dashboard'
  | 'tp'
  | 'siswa'
  | 'penilaian'
  | 'rekap'
  | 'raport'
  | 'pengaturan';

export type PredikatType =
  | 'Sangat Baik'
  | 'Baik'
  | 'Cukup'
  | 'Perlu Bimbingan';

export interface SchoolSettings {
  namaSekolah: string;
  npsn: string;
  alamat: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  namaGuruPAI: string;
  nipGuruPAI: string;
  waliKelasPerKelas: Record<KelasLevel, string>;
  tahunAjaran: string;
  semester: SemesterType;
  kotaRaport: string;
  tanggalRaport: string;
  logoSekolah?: string;
}

export interface TujuanPembelajaran {
  id: string;
  kelas: KelasLevel;
  kode: string;
  elemen: ElemenPAI;
  bunyi: string;
  kktp: number;
}

export interface Student {
  id: string;
  kelas: KelasLevel;
  nisn: string;
  nis: string;
  nama: string;
  jenisKelamin: 'L' | 'P';
  ttl: string;
}

export interface TPAssessmentItem {
  achieved: boolean;
  score: number | null;
}

export interface SumatifScore {
  sts: number | null;
  sas: number | null;
}

export type SumatifElemenScore = SumatifScore;

export interface StudentDescription {
  capaianTertinggi: string;
  perluDitingkatkan: string;
  isManual?: boolean;
}

export interface StudentAttendance {
  sakit: number;
  izin: number;
  alpa: number;
}

export interface ExtracurricularItem {
  id: string;
  kegiatan: string;
  predikat: string;
  keterangan: string;
}

export interface StudentReportExtra {
  attendance: StudentAttendance;
  ekstrakurikuler: ExtracurricularItem[];
  catatanGuruPAI: string;
  catatanWaliKelas: string;
}

export interface StudentAssessmentRecord {
  tpResults: Record<string, TPAssessmentItem>;
  sumatif: SumatifScore;
  sumatifByElemen?: Partial<Record<ElemenPAI, SumatifElemenScore>>;
  deskripsi: StudentDescription;
  extra: StudentReportExtra;
}

export interface AppDatabase {
  selectedKelas: KelasLevel | null;
  penilaianMode: PenilaianMode;
  settings: SchoolSettings;
  tps: TujuanPembelajaran[];
  students: Student[];
  assessments: Record<string, StudentAssessmentRecord>;
}

export interface StudentComputedMetrics {
  totalTP: number;
  achievedCount: number;
  percentage: number;
  avgTPScore: number | null;
  avgSumatifScore: number | null;
  finalScore: number;
  predikat: PredikatType;
  isTuntas: boolean;
  achievedTPs: TujuanPembelajaran[];
  unachievedTPs: TujuanPembelajaran[];
}
