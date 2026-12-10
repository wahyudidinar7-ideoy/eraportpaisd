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
        kegiatan: 'Pramuka',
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
    sumatifByElemen: {},
    deskripsi: {
      capaianTertinggi: '',
      perluDitingkatkan: '',
    },
    extra: createEmptyExtra(),
  };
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

  const elemenAverages: number[] = [];
  for (const el of activeElemen) {
    const sumatif = assessment?.sumatifByElemen?.[el];
    if (!sumatif) continue;
    const hasSts = sumatif.sts !== null && sumatif.sts !== undefined && !Number.isNaN(sumatif.sts);
    const hasSas = sumatif.sas !== null && sumatif.sas !== undefined && !Number.isNaN(sumatif.sas);
    if (hasSts && hasSas) {
      elemenAverages.push(((sumatif.sts as number) + (sumatif.sas as number)) / 2);
    } else if (hasSts) {
      elemenAverages.push(sumatif.sts as number);
    } else if (hasSas) {
      elemenAverages.push(sumatif.sas as number);
    }
  }

  const avgSumatifScore =
    elemenAverages.length > 0
      ? Math.round(
          (elemenAverages.reduce((acc, val) => acc + val, 0) / elemenAverages.length) * 10
        ) / 10
      : null;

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

function joinIndonesianList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`;
}

export function generateAutoDescription(
  studentName: string,
  metrics: StudentComputedMetrics
): StudentDescription {
  const { totalTP, achievedTPs, unachievedTPs, predikat } = metrics;

  if (totalTP === 0) {
    return {
      capaianTertinggi: `Belum ada Tujuan Pembelajaran yang ditetapkan untuk kelas ini.`,
      perluDitingkatkan: '',
      isManual: false,
    };
  }

  if (unachievedTPs.length === 0 && achievedTPs.length > 0) {
    return {
      capaianTertinggi: `Ananda ${studentName} telah mencapai semua Tujuan Pembelajaran dengan sangat baik. Pertahankan.`,
      perluDitingkatkan:
        'Pertahankan seluruh capaian pembelajaran pada semua elemen PAI & BP.',
      isManual: false,
    };
  }

  const predikatText =
    predikat === 'Perlu Bimbingan' ? 'Cukup' : predikat;

  const topAchieved = achievedTPs.slice(0, 3).map((tp) => cleanTPPhrase(tp.bunyi));
  const capaianTertinggi =
    achievedTPs.length > 0
      ? `Ananda ${studentName} telah menunjukkan capaian yang ${predikatText} dalam mata pelajaran PAI & BP. Ananda telah tercapai dalam ${joinIndonesianList(topAchieved)}.`
      : `Ananda ${studentName} masih memerlukan pendampingan awal dalam mata pelajaran PAI & BP.`;

  const unachievedPhrases = unachievedTPs
    .slice(0, 4)
    .map((tp) => cleanTPPhrase(tp.bunyi));
  const perluDitingkatkan = `Ananda perlu meningkatkan capaian pada ${joinIndonesianList(unachievedPhrases)}.`;

  return {
    capaianTertinggi,
    perluDitingkatkan,
    isManual: false,
  };
}
