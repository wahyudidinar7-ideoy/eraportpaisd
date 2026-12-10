import type {
  AppDatabase,
  ElemenPAI,
  KelasLevel,
  SchoolSettings,
  Student,
  StudentAssessmentRecord,
  TujuanPembelajaran,
} from '@/src/types/raport';

// 5 Elemen Utama PAI & BP SD berdasarkan CP Nomor 020 Tahun 2026 (BKPDM)
export const ALL_ELEMEN: ElemenPAI[] = [
  "Al-Qur'an-Hadis",
  'Akidah',
  'Akhlak',
  'Fikih',
  'Sejarah Peradaban Islam',
];

export function getActiveElemenForKelas(_kelas: KelasLevel): ElemenPAI[] {
  // Pada CP 020 Tahun 2026, kelima elemen berlaku menyeluruh pada Fase A (1-2), Fase B (3-4), dan Fase C (5-6)
  return ALL_ELEMEN;
}

export const DEFAULT_SETTINGS: SchoolSettings = {
  namaSekolah: 'SD Negeri 01 Cendekia Nusantara',
  npsn: '20104589',
  alamat: 'Jl. Pendidikan No. 45, Kec. Sukamaju, Kota Bandung',
  namaKepalaSekolah: 'H. Ahmad Hidayat, S.Pd., M.Pd.',
  nipKepalaSekolah: '19690512 199303 1 004',
  namaGuruPAI: 'Ustadz Muhammad Ridwan, S.Pd.I.',
  nipGuruPAI: '19860817 201402 1 002',
  waliKelasPerKelas: {
    1: 'Siti Aminah, S.Pd.',
    2: 'Rina Kusuma, S.Pd.',
    3: 'Dedi Setiawan, S.Pd.',
    4: 'Nurhayati, S.Pd.SD.',
    5: 'Budi Santoso, S.Pd.',
    6: 'Hj. Rahmawati, S.Pd., M.M.',
  },
  tahunAjaran: '2026/2027',
  semester: 'Ganjil',
  kotaRaport: 'Bandung',
  tanggalRaport: '19 Desember 2026',
  logoSekolah: '',
};

// Database TP PAI & BP SD Mengacu Keputusan Kepala BKPDM No. 020 Tahun 2026
export const DEFAULT_TPS: TujuanPembelajaran[] = [
  // ========================
  // KELAS 1 (Fase A)
  // ========================
  {
    id: 'tp-1-1',
    kelas: 1,
    kode: 'TP 1.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat mengenal dan melafalkan huruf hijaiah berharakat dengan benar sesuai makhārijul huruf.',
    kktp: 75,
  },
  {
    id: 'tp-1-2',
    kelas: 1,
    kode: 'TP 1.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat menghafal Surah al-Fātiḥah dan hadis tentang kebersihan dengan lancar.',
    kktp: 75,
  },
  {
    id: 'tp-1-3',
    kelas: 1,
    kode: 'TP 1.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat mengenal dan menyebutkan enam rukun iman serta wujud cinta kepada Allah SWT.',
    kktp: 75,
  },
  {
    id: 'tp-1-4',
    kelas: 1,
    kode: 'TP 1.4',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat mengenal beberapa Asmaulhusna (ar-Raḥmān, ar-Raḥīm) sebagai bukti kasih sayang Allah SWT.',
    kktp: 75,
  },
  {
    id: 'tp-1-5',
    kelas: 1,
    kode: 'TP 1.5',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat menerapkan akhlak terpuji kepada Allah SWT, diri sendiri, serta bersikap jujur dan santun kepada guru dan teman.',
    kktp: 75,
  },
  {
    id: 'tp-1-6',
    kelas: 1,
    kode: 'TP 1.6',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menyebutkan rukun Islam, melafalkan syahadatain, dan mempraktikkan tata cara bersuci (wudu) dengan tertib.',
    kktp: 75,
  },
  {
    id: 'tp-1-7',
    kelas: 1,
    kode: 'TP 1.7',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat mempraktikkan gerakan dan bacaan salat fardu secara sederhana.',
    kktp: 75,
  },
  {
    id: 'tp-1-8',
    kelas: 1,
    kode: 'TP 1.8',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat menceritakan kisah keteladanan Nabi Adam AS dan Nabi Nuh AS.',
    kktp: 75,
  },

  // ========================
  // KELAS 2 (Fase A)
  // ========================
  {
    id: 'tp-2-1',
    kelas: 2,
    kode: 'TP 2.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat membaca dan membedakan huruf hijaiah bersambung (2–3 huruf atau lebih) dengan tepat.',
    kktp: 75,
  },
  {
    id: 'tp-2-2',
    kelas: 2,
    kode: 'TP 2.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat menghafal dan memahami pesan pokok Surah an-Nās, al-Falaq, dan al-Ikhlāṣ.',
    kktp: 75,
  },
  {
    id: 'tp-2-3',
    kelas: 2,
    kode: 'TP 2.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat mengenal Asmaulhusna al-Ḥafīẓ, al-Walī, al-‘Alīm, serta meyakini keberadaan malaikat Allah SWT.',
    kktp: 75,
  },
  {
    id: 'tp-2-4',
    kelas: 2,
    kode: 'TP 2.4',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat membiasakan akhlak menyayangi sesama, cinta lingkungan, dan berbakti kepada kedua orang tua.',
    kktp: 75,
  },
  {
    id: 'tp-2-5',
    kelas: 2,
    kode: 'TP 2.5',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menyebutkan ketentuan azan dan ikamah serta mempraktikkan salat fardu, zikir, dan doa setelah salat.',
    kktp: 75,
  },
  {
    id: 'tp-2-6',
    kelas: 2,
    kode: 'TP 2.6',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat menceritakan kisah keteladanan Nabi Ibrahim AS dan Nabi Ismail AS.',
    kktp: 75,
  },

  // ========================
  // KELAS 3 (Fase B)
  // ========================
  {
    id: 'tp-3-1',
    kelas: 3,
    kode: 'TP 3.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat membaca, menulis, dan menghafal Q.S. al-‘Alaq ayat 1–5 sesuai kaidah makhārijul huruf.',
    kktp: 75,
  },
  {
    id: 'tp-3-2',
    kelas: 3,
    kode: 'TP 3.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat memahami pesan pokok hadis tentang kewajiban salat dan menuntut ilmu.',
    kktp: 75,
  },
  {
    id: 'tp-3-3',
    kelas: 3,
    kode: 'TP 3.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat memahami sifat wajib Allah SWT dan beriman kepada kitab-kitab suci yang diturunkan Allah SWT.',
    kktp: 75,
  },
  {
    id: 'tp-3-4',
    kelas: 3,
    kode: 'TP 3.4',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat menunjukkan perilaku amanah, ikhlas, cinta ilmu, dan peduli terhadap kebersihan lingkungan.',
    kktp: 75,
  },
  {
    id: 'tp-3-5',
    kelas: 3,
    kode: 'TP 3.5',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menjelaskan ketentuan dan hikmah puasa Ramadan serta mempraktikkan salat sunah rawatib.',
    kktp: 75,
  },
  {
    id: 'tp-3-6',
    kelas: 3,
    kode: 'TP 3.6',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat menceritakan kisah masa kanak-kanak dan remaja Nabi Muhammad SAW serta meneladani sifat al-Amīn.',
    kktp: 75,
  },

  // ========================
  // KELAS 4 (Fase B - Lengkap 8 TP pada 5 Elemen CP 020)
  // ========================
  {
    id: 'tp-4-1',
    kelas: 4,
    kode: 'TP 4.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat membaca dan menghafal Q.S. al-Ḥujurāt ayat 13 dengan tartil.',
    kktp: 75,
  },
  {
    id: 'tp-4-2',
    kelas: 4,
    kode: 'TP 4.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat menjelaskan pesan pokok Q.S. al-Ḥujurāt ayat 13 dan hadis tentang keragaman serta menjaga ukhuwah.',
    kktp: 75,
  },
  {
    id: 'tp-4-3',
    kelas: 4,
    kode: 'TP 4.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat menjelaskan makna Asmaulhusna al-Mālik, al-‘Azīz, al-Quddūs, as-Salām, dan al-Mu’min.',
    kktp: 75,
  },
  {
    id: 'tp-4-4',
    kelas: 4,
    kode: 'TP 4.4',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat memahami makna iman kepada rasul-rasul Allah SWT dan sifat-sifatnya.',
    kktp: 75,
  },
  {
    id: 'tp-4-5',
    kelas: 4,
    kode: 'TP 4.5',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat menunjukkan sikap rendah hati, saling menghormati keragaman, dan cinta tanah air.',
    kktp: 75,
  },
  {
    id: 'tp-4-6',
    kelas: 4,
    kode: 'TP 4.6',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menjelaskan ketentuan tanda-tanda balig dan kewajiban salat fardu secara mandiri.',
    kktp: 75,
  },
  {
    id: 'tp-4-7',
    kelas: 4,
    kode: 'TP 4.7',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat mempraktikkan salat fardu, salat Jumat, dan salat sunah Duha dengan benar.',
    kktp: 75,
  },
  {
    id: 'tp-4-8',
    kelas: 4,
    kode: 'TP 4.8',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat menceritakan peristiwa hijrah Nabi Muhammad SAW ke Madinah serta hikmah persaudaraan kaum Muhajirin dan Ansar.',
    kktp: 75,
  },

  // ========================
  // KELAS 5 (Fase C)
  // ========================
  {
    id: 'tp-5-1',
    kelas: 5,
    kode: 'TP 5.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat membaca Q.S. al-Mā‘ūn dan Āli ‘Imrān ayat 64 dengan menerapkan hukum bacaan mim sukun dan nun sukun/tanwin.',
    kktp: 75,
  },
  {
    id: 'tp-5-2',
    kelas: 5,
    kode: 'TP 5.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat menjelaskan kandungan Q.S. al-Mā‘ūn serta hadis tentang kepedulian terhadap anak yatim dan sesama.',
    kktp: 75,
  },
  {
    id: 'tp-5-3',
    kelas: 5,
    kode: 'TP 5.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat menjelaskan makna Asmaulhusna al-Qawiyyu, al-Qayyūm, al-Muḥyī, dan al-Mumīt dalam kehidupan sehari-hari.',
    kktp: 75,
  },
  {
    id: 'tp-5-4',
    kelas: 5,
    kode: 'TP 5.4',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat membiasakan perilaku hidup rukun, moderat (al-samḥah), dan saling menghargai dalam keberagaman.',
    kktp: 75,
  },
  {
    id: 'tp-5-5',
    kelas: 5,
    kode: 'TP 5.5',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menjelaskan ketentuan zakat fitrah, infak, sedekah, serta ibadah kurban dan haji.',
    kktp: 75,
  },
  {
    id: 'tp-5-6',
    kelas: 5,
    kode: 'TP 5.6',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat menceritakan peristiwa Fathu Makkah, Haji Wada, dan keteladanan Khulafaur Rasyidin Abu Bakar dan Umar bin Khattab.',
    kktp: 75,
  },

  // ========================
  // KELAS 6 (Fase C)
  // ========================
  {
    id: 'tp-6-1',
    kelas: 6,
    kode: 'TP 6.1',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat membaca dan menghafal Q.S. aḍ-Ḍuḥā dan al-A‘lā sesuai kaidah hukum bacaan mad dengan tartil.',
    kktp: 75,
  },
  {
    id: 'tp-6-2',
    kelas: 6,
    kode: 'TP 6.2',
    elemen: "Al-Qur'an-Hadis",
    bunyi: 'Peserta didik dapat memahami dan mengamalkan kandungan hadis tentang amal jariyah dan kepedulian sosial.',
    kktp: 75,
  },
  {
    id: 'tp-6-3',
    kelas: 6,
    kode: 'TP 6.3',
    elemen: 'Akidah',
    bunyi: 'Peserta didik dapat memahami makna iman kepada hari akhir serta qada dan qadar dengan penuh kesadaran beramal saleh.',
    kktp: 75,
  },
  {
    id: 'tp-6-4',
    kelas: 6,
    kode: 'TP 6.4',
    elemen: 'Akhlak',
    bunyi: 'Peserta didik dapat menunjukkan sikap tanggung jawab, pemaaf, cinta lingkungan, dan rahmatan lil ‘ālamīn di masyarakat.',
    kktp: 75,
  },
  {
    id: 'tp-6-5',
    kelas: 6,
    kode: 'TP 6.5',
    elemen: 'Fikih',
    bunyi: 'Peserta didik dapat menjelaskan ketentuan makanan/minuman halal dan haram serta tata cara salat tarawih, witir, atau jenazah.',
    kktp: 75,
  },
  {
    id: 'tp-6-6',
    kelas: 6,
    kode: 'TP 6.6',
    elemen: 'Sejarah Peradaban Islam',
    bunyi: 'Peserta didik dapat meneladani perjuangan dan kepemimpinan khalifah Utsman bin Affan dan Ali bin Abi Thalib.',
    kktp: 75,
  },
];

export const SAMPLE_CLASS4_STUDENTS: Student[] = [
  {
    id: 'stu-4-1',
    kelas: 4,
    nisn: '0154829101',
    nis: '222304001',
    nama: 'Ahmad Fauzan Pratama',
    jenisKelamin: 'L',
    ttl: 'Bandung, 14 Maret 2016',
  },
  {
    id: 'stu-4-2',
    kelas: 4,
    nisn: '0154829102',
    nis: '222304002',
    nama: 'Siti Aisyah Rahmawati',
    jenisKelamin: 'P',
    ttl: 'Bandung, 22 Juli 2016',
  },
  {
    id: 'stu-4-3',
    kelas: 4,
    nisn: '0154829103',
    nis: '222304003',
    nama: 'Muhammad Rizky Maulana',
    jenisKelamin: 'L',
    ttl: 'Cimahi, 09 November 2016',
  },
  {
    id: 'stu-4-4',
    kelas: 4,
    nisn: '0154829104',
    nis: '222304004',
    nama: 'Zahra Putri Khairunnisa',
    jenisKelamin: 'P',
    ttl: 'Bandung, 03 Januari 2017',
  },
  {
    id: 'stu-4-5',
    kelas: 4,
    nisn: '0154829105',
    nis: '222304005',
    nama: 'Bima Aditya Nugroho',
    jenisKelamin: 'L',
    ttl: 'Sumedang, 18 Agustus 2016',
  },
];

export const SAMPLE_CLASS4_ASSESSMENTS: Record<string, StudentAssessmentRecord> = {
  'stu-4-1': {
    tpResults: {
      'tp-4-1': { achieved: true, score: 92 },
      'tp-4-2': { achieved: true, score: 90 },
      'tp-4-3': { achieved: true, score: 89 },
      'tp-4-4': { achieved: true, score: 91 },
      'tp-4-5': { achieved: true, score: 94 },
      'tp-4-6': { achieved: true, score: 89 },
      'tp-4-7': { achieved: true, score: 92 },
      'tp-4-8': { achieved: true, score: 90 },
    },
    sumatifByElemen: {
      "Al-Qur'an-Hadis": { sts: 90, sas: 92 },
      Akidah: { sts: 91, sas: 93 },
      Akhlak: { sts: 93, sas: 95 },
      Fikih: { sts: 88, sas: 91 },
      'Sejarah Peradaban Islam': { sts: 89, sas: 91 },
    },
    deskripsi: {
      capaianTertinggi:
        'Ananda Ahmad Fauzan Pratama telah mencapai semua Tujuan Pembelajaran dengan sangat baik. Pertahankan.',
      perluDitingkatkan:
        'Pertahankan seluruh capaian pembelajaran pada semua elemen PAI & BP.',
    },
    extra: {
      attendance: { sakit: 1, izin: 0, alpa: 0 },
      ekstrakurikuler: [
        {
          id: 'eks-1',
          kegiatan: 'Tahfidz Al-Qur’an',
          predikat: 'Sangat Baik',
          keterangan: 'Hafal Juz 30 dengan lancar dan makhraj yang baik.',
        },
        {
          id: 'eks-2',
          kegiatan: 'Pramuka',
          predikat: 'Baik',
          keterangan: 'Aktif dan disiplin dalam kegiatan latihan mingguan.',
        },
      ],
      catatanGuruPAI:
        'Ananda menunjukkan ketekunan luar biasa dalam membaca Al-Qur’an dan menjadi teladan akhlak mulia di kelas.',
      catatanWaliKelas:
        'Pertahankan prestasi akademik dan sikap santun yang telah ditunjukkan sepanjang semester ini.',
    },
  },
  'stu-4-2': {
    tpResults: {
      'tp-4-1': { achieved: true, score: 88 },
      'tp-4-2': { achieved: true, score: 86 },
      'tp-4-3': { achieved: true, score: 85 },
      'tp-4-4': { achieved: true, score: 84 },
      'tp-4-5': { achieved: true, score: 90 },
      'tp-4-6': { achieved: true, score: 82 },
      'tp-4-7': { achieved: true, score: 87 },
      'tp-4-8': { achieved: true, score: 85 },
    },
    sumatifByElemen: {
      "Al-Qur'an-Hadis": { sts: 86, sas: 88 },
      Akidah: { sts: 85, sas: 87 },
      Akhlak: { sts: 88, sas: 91 },
      Fikih: { sts: 83, sas: 86 },
      'Sejarah Peradaban Islam': { sts: 84, sas: 87 },
    },
    deskripsi: {
      capaianTertinggi:
        'Ananda Siti Aisyah Rahmawati telah mencapai semua Tujuan Pembelajaran dengan sangat baik. Pertahankan.',
      perluDitingkatkan:
        'Pertahankan seluruh capaian pembelajaran pada semua elemen PAI & BP.',
    },
    extra: {
      attendance: { sakit: 0, izin: 1, alpa: 0 },
      ekstrakurikuler: [
        {
          id: 'eks-1',
          kegiatan: 'Seni Kaligrafi & Marawis',
          predikat: 'Sangat Baik',
          keterangan: 'Kreatif dan aktif mengikuti latihan rutin.',
        },
      ],
      catatanGuruPAI:
        'Sangat santun kepada guru dan teman, serta konsisten mempraktikkan adab islami di sekolah.',
      catatanWaliKelas:
        'Ananda berkembang sangat baik dalam kemandirian dan kerja sama kelompok.',
    },
  },
  'stu-4-3': {
    tpResults: {
      'tp-4-1': { achieved: true, score: 82 },
      'tp-4-2': { achieved: false, score: 68 },
      'tp-4-3': { achieved: true, score: 80 },
      'tp-4-4': { achieved: true, score: 78 },
      'tp-4-5': { achieved: true, score: 84 },
      'tp-4-6': { achieved: false, score: 70 },
      'tp-4-7': { achieved: true, score: 79 },
      'tp-4-8': { achieved: true, score: 81 },
    },
    sumatifByElemen: {
      "Al-Qur'an-Hadis": { sts: 76, sas: 78 },
      Akidah: { sts: 79, sas: 81 },
      Akhlak: { sts: 82, sas: 84 },
      Fikih: { sts: 74, sas: 76 },
      'Sejarah Peradaban Islam': { sts: 79, sas: 81 },
    },
    deskripsi: {
      capaianTertinggi:
        'Ananda Muhammad Rizky Maulana telah menunjukkan capaian yang Cukup dalam mata pelajaran PAI & BP. Ananda telah tercapai dalam membaca dan menghafal Q.S. al-Ḥujurāt ayat 13 dengan tartil, menjelaskan makna Asmaulhusna al-Mālik, al-‘Azīz, al-Quddūs, as-Salām, dan al-Mu’min, dan menunjukkan sikap rendah hati, saling menghormati keragaman, dan cinta tanah air.',
      perluDitingkatkan:
        'Ananda perlu meningkatkan capaian pada menjelaskan pesan pokok Q.S. al-Ḥujurāt ayat 13 dan hadis tentang keragaman serta menjaga ukhuwah dan menjelaskan ketentuan tanda-tanda balig dan kewajiban salat fardu secara mandiri.',
    },
    extra: {
      attendance: { sakit: 2, izin: 1, alpa: 0 },
      ekstrakurikuler: [
        {
          id: 'eks-1',
          kegiatan: 'Pramuka',
          predikat: 'Baik',
          keterangan: 'Berpartisipasi aktif dalam kegiatan kepramukaan.',
        },
      ],
      catatanGuruPAI:
        'Ananda memiliki semangat belajar yang baik; perlu mengulang pemahaman makna ayat dan fikih ibadah secara rutin di rumah.',
      catatanWaliKelas:
        'Terus tingkatkan fokus belajar dan kedisiplinan dalam menyelesaikan tugas harian.',
    },
  },
  'stu-4-4': {
    tpResults: {
      'tp-4-1': { achieved: true, score: 95 },
      'tp-4-2': { achieved: true, score: 94 },
      'tp-4-3': { achieved: true, score: 92 },
      'tp-4-4': { achieved: true, score: 90 },
      'tp-4-5': { achieved: true, score: 93 },
      'tp-4-6': { achieved: true, score: 91 },
      'tp-4-7': { achieved: true, score: 94 },
      'tp-4-8': { achieved: false, score: 71 },
    },
    sumatifByElemen: {
      "Al-Qur'an-Hadis": { sts: 93, sas: 95 },
      Akidah: { sts: 90, sas: 92 },
      Akhlak: { sts: 92, sas: 94 },
      Fikih: { sts: 91, sas: 93 },
      'Sejarah Peradaban Islam': { sts: 74, sas: 76 },
    },
    deskripsi: {
      capaianTertinggi:
        'Ananda Zahra Putri Khairunnisa telah menunjukkan capaian yang Baik dalam mata pelajaran PAI & BP. Ananda telah tercapai dalam membaca dan menghafal Q.S. al-Ḥujurāt ayat 13 dengan tartil, menjelaskan pesan pokok Q.S. al-Ḥujurāt ayat 13 dan hadis tentang keragaman serta menjaga ukhuwah, dan menjelaskan makna Asmaulhusna al-Mālik, al-‘Azīz, al-Quddūs, as-Salām, dan al-Mu’min.',
      perluDitingkatkan:
        'Ananda perlu meningkatkan capaian pada menceritakan peristiwa hijrah Nabi Muhammad SAW ke Madinah serta hikmah persaudaraan kaum Muhajirin dan Ansar.',
    },
    extra: {
      attendance: { sakit: 0, izin: 0, alpa: 0 },
      ekstrakurikuler: [
        {
          id: 'eks-1',
          kegiatan: 'Tahfidz Al-Qur’an',
          predikat: 'Sangat Baik',
          keterangan: 'Memiliki kefasihan bacaan tajwid yang sangat baik.',
        },
      ],
      catatanGuruPAI:
        'Sangat menonjol pada materi Al-Qur’an-Hadis dan Fikih; perlu memperbanyak literasi kisah keteladanan Nabi.',
      catatanWaliKelas:
        'Kehadiran sempurna sepanjang semester. Pertahankan semangat belajarnya.',
    },
  },
  'stu-4-5': {
    tpResults: {
      'tp-4-1': { achieved: false, score: 65 },
      'tp-4-2': { achieved: false, score: 62 },
      'tp-4-3': { achieved: true, score: 76 },
      'tp-4-4': { achieved: true, score: 78 },
      'tp-4-5': { achieved: true, score: 80 },
      'tp-4-6': { achieved: false, score: 68 },
      'tp-4-7': { achieved: false, score: 70 },
      'tp-4-8': { achieved: true, score: 77 },
    },
    sumatifByElemen: {
      "Al-Qur'an-Hadis": { sts: 66, sas: 68 },
      Akidah: { sts: 76, sas: 79 },
      Akhlak: { sts: 79, sas: 81 },
      Fikih: { sts: 68, sas: 71 },
      'Sejarah Peradaban Islam': { sts: 75, sas: 78 },
    },
    deskripsi: {
      capaianTertinggi:
        'Ananda Bima Aditya Nugroho telah menunjukkan capaian yang Cukup dalam mata pelajaran PAI & BP. Ananda telah tercapai dalam menjelaskan makna Asmaulhusna al-Mālik, al-‘Azīz, al-Quddūs, as-Salām, dan al-Mu’min, memahami makna iman kepada rasul-rasul Allah SWT dan sifat-sifatnya, dan menunjukkan sikap rendah hati, saling menghormati keragaman, dan cinta tanah air.',
      perluDitingkatkan:
        'Ananda perlu meningkatkan capaian pada membaca dan menghafal Q.S. al-Ḥujurāt ayat 13 dengan tartil, menjelaskan pesan pokok Q.S. al-Ḥujurāt ayat 13 dan hadis tentang keragaman serta menjaga ukhuwah, menjelaskan ketentuan tanda-tanda balig dan kewajiban salat fardu secara mandiri, dan mempraktikkan salat fardu, salat Jumat, dan salat sunah Duha dengan benar.',
    },
    extra: {
      attendance: { sakit: 1, izin: 2, alpa: 1 },
      ekstrakurikuler: [
        {
          id: 'eks-1',
          kegiatan: 'Olahraga / Futsal',
          predikat: 'Baik',
          keterangan: 'Bersemangat dan sportif dalam setiap latihan.',
        },
      ],
      catatanGuruPAI:
        'Memerlukan bimbingan intensif dalam kelancaran membaca Al-Qur’an dan praktik gerakan serta bacaan salat fardu.',
      catatanWaliKelas:
        'Mohon dukungan orang tua untuk mendampingi pembiasaan ibadah dan mengaji di rumah.',
    },
  },
};

export function createSampleStudentsForKelas(kelas: KelasLevel): Student[] {
  const baseNames: Array<{ nama: string; jk: 'L' | 'P'; kota: string }> = [
    { nama: 'Ahmad Fauzan Pratama', jk: 'L', kota: 'Bandung' },
    { nama: 'Siti Aisyah Rahmawati', jk: 'P', kota: 'Bandung' },
    { nama: 'Muhammad Rizky Maulana', jk: 'L', kota: 'Cimahi' },
    { nama: 'Zahra Putri Khairunnisa', jk: 'P', kota: 'Bandung' },
    { nama: 'Bima Aditya Nugroho', jk: 'L', kota: 'Sumedang' },
  ];
  const birthYear = 2026 - (6 + kelas);
  return baseNames.map((item, idx) => ({
    id: `stu-${kelas}-${Date.now()}-${idx + 1}`,
    kelas,
    nisn: `01${birthYear % 10}482${kelas}${idx + 1}0`,
    nis: `24250${kelas}00${idx + 1}`,
    nama: item.nama,
    jenisKelamin: item.jk,
    ttl: `${item.kota}, ${10 + idx * 3} Mei ${birthYear}`,
  }));
}

export function createInitialDatabase(): AppDatabase {
  return {
    selectedKelas: 4,
    penilaianMode: 'angka',
    settings: DEFAULT_SETTINGS,
    tps: DEFAULT_TPS,
    students: SAMPLE_CLASS4_STUDENTS,
    assessments: SAMPLE_CLASS4_ASSESSMENTS,
  };
}
