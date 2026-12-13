import { createInitialDatabase } from '@/src/data/defaultCurriculum';
import { createEmptyAssessment, resolveUnifiedSumatif } from '@/src/lib/calculations';
import type { AppDatabase, StudentAssessmentRecord } from '@/src/types/raport';

const STORAGE_KEY = 'eraport_pai_sd_cp020_2026_v1';
const LEGACY_STORAGE_KEY = 'eraport_pai_sd_km_v1';

export function normalizeAssessments(
  rawAssessments: Record<string, Partial<StudentAssessmentRecord>> | undefined
): Record<string, StudentAssessmentRecord> {
  if (!rawAssessments || typeof rawAssessments !== 'object') {
    return {};
  }
  const normalized: Record<string, StudentAssessmentRecord> = {};
  for (const [studentId, item] of Object.entries(rawAssessments)) {
    if (!item || typeof item !== 'object') continue;
    const base = createEmptyAssessment();
    const unified = resolveUnifiedSumatif(item);
    const extra = item.extra ?? base.extra;
    const migratedExtra = {
      ...extra,
      ekstrakurikuler: Array.isArray(extra.ekstrakurikuler)
        ? extra.ekstrakurikuler.map((eks) =>
            eks.kegiatan.trim().toLowerCase() === 'pramuka'
              ? {
                  ...eks,
                  kegiatan: "Baca Tulis Al Qur'an (BTA)",
                  keterangan:
                    eks.keterangan === 'Berpartisipasi aktif dalam kegiatan kepramukaan.'
                      ? "Berpartisipasi aktif dalam kegiatan Baca Tulis Al Qur'an (BTA)."
                      : eks.keterangan,
                }
              : eks
          )
        : base.extra.ekstrakurikuler,
    };
    normalized[studentId] = {
      tpResults: item.tpResults ?? base.tpResults,
      sumatif: unified,
      deskripsi: item.deskripsi ?? base.deskripsi,
      extra: migratedExtra,
    };
  }
  return normalized;
}

export function loadDatabase(): AppDatabase {
  if (typeof window === 'undefined') {
    return createInitialDatabase();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialDatabase();
      const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        try {
          const legacyParsed = JSON.parse(legacyRaw) as Partial<AppDatabase>;
          if (legacyParsed.settings) {
            initial.settings = {
              ...initial.settings,
              ...legacyParsed.settings,
              waliKelasPerKelas: {
                ...initial.settings.waliKelasPerKelas,
                ...(legacyParsed.settings.waliKelasPerKelas ?? {}),
              },
            };
          }
        } catch {
          // Ignore legacy parse errors
        }
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const fallback = createInitialDatabase();
    return {
      selectedKelas:
        parsed.selectedKelas !== undefined
          ? parsed.selectedKelas
          : fallback.selectedKelas,
      penilaianMode: parsed.penilaianMode ?? fallback.penilaianMode,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        waliKelasPerKelas: {
          ...fallback.settings.waliKelasPerKelas,
          ...(parsed.settings?.waliKelasPerKelas ?? {}),
        },
      },
      tps: Array.isArray(parsed.tps) ? parsed.tps : fallback.tps,
      students: Array.isArray(parsed.students) ? parsed.students : fallback.students,
      assessments:
        parsed.assessments && typeof parsed.assessments === 'object'
          ? normalizeAssessments(parsed.assessments)
          : fallback.assessments,
    };
  } catch {
    return createInitialDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function resetDatabase(): AppDatabase {
  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}

export function downloadCSV(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escapeCell = (value: string | number): string => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadJSON(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
