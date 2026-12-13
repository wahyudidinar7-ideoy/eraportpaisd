import type {
  ElemenPAI,
  PenilaianMode,
  PredikatType,
  StudentAssessmentRecord,
  StudentComputedMetrics,
  StudentDescription,
  StudentReportExtra,
  TujuanPembelajaran,
} from '@/src/types/raport';

export function createEmptyExtra(): StudentReportExtra {
  return {
    attendance: { sakit: 0, izin: 0, alpa: 0 },
    ekstrakurikuler: [
      {
        id: 'eks-default-1',
        kegiatan: "Baca Tulis Al Qur'an (BTA)",
        predikat: 'Baik',
        keterangan: 'Mengikuti kegiatan dengan tertib.',
      },
    ],
    catatanGuruPAI: '',
    catatanWaliKelas: '',
  };
}

export function createEmptyAssessment(): StudentAssessmentRecord {
  return {
    tpResults: {},
    sumatif: { sts: null, sas: null },
    deskripsi: {
      capaianTertinggi: '',
      perluDitingkatkan: '',
    },
    extra: createEmptyExtra(),
  };
}

export function resolveUnifiedSumatif(
  assessment: Partial<StudentAssessmentRecord> | undefined,
  activeElemen?: ElemenPAI[]
): { sts: number | null; sas: number | null } {
  if (assessment?.sumatif) {
    const sts =
      assessment.sumatif.sts !== null &&
      assessment.sumatif.sts !== undefined &&
      !Number.isNaN(assessment.sumatif.sts)
        ? assessment.sumatif.sts
        : null;
    const sas =
      assessment.sumatif.sas !== null &&
      assessment.sumatif.sas !== undefined &&
      !Number.isNaN(assessment.sumatif.sas)
        ? assessment.sumatif.sas
        : null;
    return { sts, sas };
  }

  // Fallback migrasi dari data lama per elemen jika masih ada
  if (assessment?.sumatifByElemen) {
    const entries = activeElemen
      ? activeElemen.map((el) => assessment.sumatifByElemen?.[el]).filter(Boolean)
      : Object.values(assessment.sumatifByElemen).filter(Boolean);

    const stsVals: number[] = [];
    const sasVals: number[] = [];
    for (const item of entries) {
      if (!item) continue;
      if (item.sts !== null && item.sts !== undefined && !Number.isNaN(item.sts)) {
        stsVals.push(item.sts);
      }
      if (item.sas !== null && item.sas !== undefined && !Number.isNaN(item.sas)) {
        sasVals.push(item.sas);
      }
    }
    return {
      sts:
        stsVals.length > 0
          ? Math.round(stsVals.reduce((a, b) => a + b, 0) / stsVals.length)
          : null,
      sas:
        sasVals.length > 0
          ? Math.round(sasVals.reduce((a, b) => a + b, 0) / sasVals.length)
          : null,
    };
  }

  return { sts: null, sas: null };
}

export function getPredikat(score: number): PredikatType {
  if (score >= 90) return 'Sangat Baik';
  if (score >= 80) return 'Baik';
  if (score >= 70) return 'Cukup';
  return 'Perlu Bimbingan';
}

export function isTPAchieved(
  tp: TujuanPembelajaran,
  assessment: StudentAssessmentRecord | undefined,
  mode: PenilaianMode
): boolean {
  const item = assessment?.tpResults[tp.id];
  if (!item) return false;
  if (mode === 'angka') {
    if (item.score !== null && item.score !== undefined && !Number.isNaN(item.score)) {
      return item.score >= tp.kktp;
    }
    return Boolean(item.achieved);
  }
  return Boolean(item.achieved);
}

export function calculateStudentMetrics(
  classTPs: TujuanPembelajaran[],
  activeElemen: ElemenPAI[],
  assessment: StudentAssessmentRecord | undefined,
  mode: PenilaianMode
): StudentComputedMetrics {
  const totalTP = classTPs.length;
  const achievedTPs: TujuanPembelajaran[] = [];
  const unachievedTPs: TujuanPembelajaran[] = [];
  const enteredScores: number[] = [];

  for (const tp of classTPs) {
    const achieved = isTPAchieved(tp, assessment, mode);
    if (achieved) {
      achievedTPs.push(tp);
    } else {
      unachievedTPs.push(tp);
    }
    const rawScore = assessment?.tpResults[tp.id]?.score;
    if (rawScore !== null && rawScore !== undefined && !Number.isNaN(rawScore)) {
      enteredScores.push(rawScore);
    }
  }

  const achievedCount = achievedTPs.length;
  const percentage = totalTP > 0 ? Math.round((achievedCount / totalTP) * 100) : 0;

  const avgTPScore =
    enteredScores.length > 0
      ? Math.round(
          (enteredScores.reduce((acc, val) => acc + val, 0) / enteredScores.length) * 10
        ) / 10
      : null;

  const { sts, sas } = resolveUnifiedSumatif(assessment, activeElemen);
  const hasSts = sts !== null;
  const hasSas = sas !== null;

  let avgSumatifScore: number | null = null;
  if (hasSts && hasSas) {
    avgSumatifScore = Math.round((((sts as number) + (sas as number)) / 2) * 10) / 10;
  } else if (hasSts) {
    avgSumatifScore = sts;
  } else if (hasSas) {
    avgSumatifScore = sas;
  }

  let finalScore = 0;
  if (mode === 'checklist') {
    finalScore = percentage;
  } else {
    if (avgTPScore !== null && avgSumatifScore !== null) {
      finalScore = Math.round((avgTPScore + avgSumatifScore) / 2);
    } else if (avgTPScore !== null) {
      finalScore = Math.round(avgTPScore);
    } else if (avgSumatifScore !== null) {
      finalScore = Math.round(avgSumatifScore);
    } else {
      finalScore = percentage;
    }
  }

  const predikat = getPredikat(finalScore);
  const avgKktp =
    totalTP > 0
      ? classTPs.reduce((sum, tp) => sum + tp.kktp, 0) / totalTP
      : 75;
  const isTuntas =
    totalTP > 0 && achievedCount === totalTP && finalScore >= avgKktp;

  return {
    totalTP,
    achievedCount,
    percentage,
    avgTPScore,
    avgSumatifScore,
    finalScore,
    predikat,
    isTuntas,
    achievedTPs,
    unachievedTPs,
  };
}

export function cleanTPPhrase(bunyi: string): string {
  let cleaned = bunyi.trim();
  cleaned = cleaned.replace(/^peserta didik (dapat|mampu)\s+/i, '');
  cleaned = cleaned.replace(/\.+$/, '');
  if (cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toLowerCase() + cleaned.slice(1);
  }
  return cleaned;
}

function joinIndonesianList(items: string[], connector: 'dan' | 'serta' | 'maupun' = 'dan'): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${connector} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, ${connector} ${items[items.length - 1]}`;
}

function getStudentSeed(name: string, score: number): number {
  let hash = Math.abs(Math.round(score)) + 7;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getTPNumericScore(
  tp: TujuanPembelajaran,
  assessment?: StudentAssessmentRecord
): number | null {
  const val = assessment?.tpResults[tp.id]?.score;
  return val !== null && val !== undefined && !Number.isNaN(val) ? val : null;
}

export function generateAutoDescription(
  studentName: string,
  metrics: StudentComputedMetrics,
  assessment?: StudentAssessmentRecord
): StudentDescription {
  const { totalTP, achievedTPs, unachievedTPs, finalScore } = metrics;

  if (totalTP === 0) {
    return {
      capaianTertinggi: 'Belum ada Tujuan Pembelajaran yang ditetapkan untuk kelas ini.',
      perluDitingkatkan: '',
      isManual: false,
    };
  }

  const seed = getStudentSeed(studentName, finalScore);
  const connectors: Array<'dan' | 'serta' | 'maupun'> = ['serta', 'dan', 'maupun'];
  const connectorTop = connectors[seed % connectors.length];
  const connectorLow = connectors[(seed + 1) % connectors.length];

  // Urutkan TP tercapai berdasarkan nilai tertinggi (jika ada nilai angka), atau rotasi unik per siswa
  const rankedAchieved = [...achievedTPs].sort((a, b) => {
    const scoreA = getTPNumericScore(a, assessment);
    const scoreB = getTPNumericScore(b, assessment);
    if (scoreA !== null && scoreB !== null && scoreA !== scoreB) {
      return scoreB - scoreA;
    }
    return 0;
  });

  // Jika semua skor sama atau mode checklist, rotasi urutan agar sorotan TP antar siswa tidak seragam
  if (
    rankedAchieved.length > 2 &&
    rankedAchieved.every(
      (tp) => getTPNumericScore(tp, assessment) === getTPNumericScore(rankedAchieved[0], assessment)
    )
  ) {
    const shift = seed % rankedAchieved.length;
    const rotated = [
      ...rankedAchieved.slice(shift),
      ...rankedAchieved.slice(0, shift),
    ];
    rankedAchieved.splice(0, rankedAchieved.length, ...rotated);
  }

  // Urutkan TP belum tercapai berdasarkan nilai terendah terlebih dahulu
  const rankedUnachieved = [...unachievedTPs].sort((a, b) => {
    const scoreA = getTPNumericScore(a, assessment) ?? 0;
    const scoreB = getTPNumericScore(b, assessment) ?? 0;
    return scoreA - scoreB;
  });

  // Pilih 2 TP teratas dari elemen berbeda jika tersedia agar lebih kaya dan variatif
  const selectedTopTPs: TujuanPembelajaran[] = [];
  const usedElements = new Set<string>();
  for (const tp of rankedAchieved) {
    if (!usedElements.has(tp.elemen)) {
      selectedTopTPs.push(tp);
      usedElements.add(tp.elemen);
    }
    if (selectedTopTPs.length >= 2) break;
  }
  for (const tp of rankedAchieved) {
    if (selectedTopTPs.length >= 2) break;
    if (!selectedTopTPs.some((item) => item.id === tp.id)) {
      selectedTopTPs.push(tp);
    }
  }

  const topPhrases = joinIndonesianList(
    selectedTopTPs.map((tp) => cleanTPPhrase(tp.bunyi)),
    connectorTop
  );
  const topElemens = joinIndonesianList(
    Array.from(new Set(selectedTopTPs.map((tp) => tp.elemen))),
    'dan'
  );

  // Tentukan capaian tertinggi sesuai rentang nilai (90-100, 80-89, 70-79, <70)
  let capaianTertinggi = '';
  if (achievedTPs.length === 0) {
    capaianTertinggi = `Ananda ${studentName} masih memerlukan pendampingan awal untuk mulai menguasai kompetensi dasar PAI & BP.`;
  } else if (finalScore >= 90) {
    const templates = [
      `Menunjukkan penguasaan yang sangat baik dalam ${topPhrases} pada elemen ${topElemens}.`,
      `Ananda ${studentName} tampil menonjol dan sangat cakap dalam ${topPhrases} (elemen ${topElemens}).`,
      `Mencapai ketuntasan optimal dengan hasil sangat baik dalam ${topPhrases} serta konsisten mengamalkannya.`,
      `Menunjukkan pemahaman mendalam dan keterampilan yang sangat baik dalam ${topPhrases}.`,
    ];
    capaianTertinggi = templates[seed % templates.length];
  } else if (finalScore >= 80) {
    const templates = [
      `Menunjukkan penguasaan yang baik dan mantap dalam ${topPhrases} pada elemen ${topElemens}.`,
      `Ananda ${studentName} mampu menguasai dengan baik kompetensi dalam ${topPhrases}.`,
      `Memiliki capaian yang baik serta konsisten dalam ${topPhrases} pada elemen ${topElemens}.`,
      `Menunjukkan perkembangan positif dan penguasaan yang baik dalam ${topPhrases}.`,
    ];
    capaianTertinggi = templates[seed % templates.length];
  } else if (finalScore >= 70) {
    const templates = [
      `Menunjukkan capaian yang cukup baik dalam ${topPhrases}, khususnya pada elemen ${topElemens}.`,
      `Ananda ${studentName} telah memenuhi ketuntasan cukup baik dalam ${topPhrases}.`,
      `Mulai menguasai kompetensi dasar secara cukup baik dalam ${topPhrases}.`,
    ];
    capaianTertinggi = templates[seed % templates.length];
  } else {
    const templates = [
      `Menunjukkan kemampuan awal yang positif dalam ${topPhrases}, meski masih memerlukan bimbingan berkelanjutan.`,
      `Ananda ${studentName} mulai memahami sebagian materi dalam ${topPhrases} dan perlu terus didampingi.`,
    ];
    capaianTertinggi = templates[seed % templates.length];
  }

  // Tentukan aspek yang perlu ditingkatkan sesuai kondisi TP & rentang nilai
  let perluDitingkatkan = '';
  if (rankedUnachieved.length > 0) {
    const focusLow = rankedUnachieved.slice(0, 2);
    const lowPhrases = joinIndonesianList(
      focusLow.map((tp) => cleanTPPhrase(tp.bunyi)),
      connectorLow
    );
    const lowElemen = joinIndonesianList(
      Array.from(new Set(focusLow.map((tp) => tp.elemen))),
      'dan'
    );

    if (finalScore >= 80) {
      const templates = [
        `Perlu latihan terarah dan penguatan lanjutan dalam ${lowPhrases} pada elemen ${lowElemen}.`,
        `Masih perlu pendampingan khusus agar lebih terampil dalam ${lowPhrases} (elemen ${lowElemen}).`,
      ];
      perluDitingkatkan = templates[(seed + 1) % templates.length];
    } else if (finalScore >= 70) {
      const templates = [
        `Perlu bimbingan dan latihan rutin dalam ${lowPhrases} pada elemen ${lowElemen}.`,
        `Memerlukan pendampingan bertahap serta pembiasaan praktik dalam ${lowPhrases}.`,
        `Perlu pengulangan materi dan latihan terstruktur dalam ${lowPhrases} agar mencapai ketuntasan penuh.`,
      ];
      perluDitingkatkan = templates[(seed + 2) % templates.length];
    } else {
      const templates = [
        `Perlu bimbingan intensif dan latihan rutin dalam ${lowPhrases} pada elemen ${lowElemen}.`,
        `Sangat memerlukan pendampingan berkala bersama guru dan orang tua dalam ${lowPhrases}.`,
      ];
      perluDitingkatkan = templates[(seed + 1) % templates.length];
    }
  } else {
    // Semua TP tercapai: cari TP/elemen dengan nilai paling rendah di antara miliknya untuk penguatan/pengayaan spesifik
    const allSortedLow = [...achievedTPs].sort((a, b) => {
      const scoreA = getTPNumericScore(a, assessment) ?? 100;
      const scoreB = getTPNumericScore(b, assessment) ?? 100;
      return scoreA - scoreB;
    });
    const pickIdx =
      allSortedLow.length > 1 &&
      getTPNumericScore(allSortedLow[0], assessment) ===
        getTPNumericScore(allSortedLow[1], assessment)
        ? seed % allSortedLow.length
        : 0;
    const focusTP = allSortedLow[pickIdx] ?? achievedTPs[achievedTPs.length - 1];
    const focusPhrase = cleanTPPhrase(focusTP.bunyi);

    if (finalScore >= 90) {
      const templates = [
        `Pertahankan prestasi serta terus perkaya pemahaman pada elemen ${focusTP.elemen}, khususnya dalam ${focusPhrase}.`,
        `Perlu pembiasaan berkelanjutan dan pendalaman materi lanjutan dalam ${focusPhrase} agar capaian tetap unggul.`,
        `Terus kembangkan keteladanan serta pengayaan mandiri pada elemen ${focusTP.elemen} terkait ${focusPhrase}.`,
      ];
      perluDitingkatkan = templates[seed % templates.length];
    } else if (finalScore >= 80) {
      const templates = [
        `Perlu latihan penguatan dan ketelitian lebih lanjut dalam ${focusPhrase} pada elemen ${focusTP.elemen} agar meraih hasil sangat baik.`,
        `Perlu pemantapan rutin dalam ${focusPhrase} supaya penguasaan pada elemen ${focusTP.elemen} semakin optimal.`,
        `Disarankan memperbanyak latihan mandiri terkait ${focusPhrase} agar capaian meningkat ke kategori sangat baik.`,
      ];
      perluDitingkatkan = templates[seed % templates.length];
    } else {
      const templates = [
        `Perlu bimbingan dan latihan rutin dalam ${focusPhrase} pada elemen ${focusTP.elemen} agar pemahaman semakin mantap.`,
        `Memerlukan pengulangan dan pendampingan berkala terkait ${focusPhrase} untuk memperkuat ketuntasan belajar.`,
      ];
      perluDitingkatkan = templates[seed % templates.length];
    }
  }

  return {
    capaianTertinggi,
    perluDitingkatkan,
    isManual: false,
  };
}
