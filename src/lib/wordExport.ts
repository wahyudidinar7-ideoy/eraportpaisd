import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
  type IBorderOptions,
  type ITableBordersOptions,
} from 'docx';
import { isTPAchieved } from '@/src/lib/calculations';
import type {
  KelasLevel,
  PenilaianMode,
  SchoolSettings,
  Student,
  StudentAssessmentRecord,
  StudentComputedMetrics,
  StudentDescription,
  StudentReportExtra,
  TujuanPembelajaran,
} from '@/src/types/raport';

export interface WordExportPayload {
  settings: SchoolSettings;
  kelas: KelasLevel;
  fase: string;
  waliKelas: string;
  student: Student;
  classTPs: TujuanPembelajaran[];
  assessment: StudentAssessmentRecord | undefined;
  penilaianMode: PenilaianMode;
  metrics: StudentComputedMetrics;
  deskripsi: StudentDescription;
  extra: StudentReportExtra;
  raportFormat: 'lengkap' | 'ringkas';
}

export interface RekapExportRow {
  student: Student;
  assessment: StudentAssessmentRecord | undefined;
  metrics: StudentComputedMetrics;
  sumatif: { sts: number | null; sas: number | null };
  rank?: number;
}

export interface RekapExportPayload {
  settings: SchoolSettings;
  kelas: KelasLevel;
  penilaianMode: PenilaianMode;
  tps: TujuanPembelajaran[];
  rows: RekapExportRow[];
}

export interface DataTPExportPayload {
  settings: SchoolSettings;
  kelas: KelasLevel;
  filterLabel: string;
  tps: TujuanPembelajaran[];
}

export interface DataSiswaExportPayload {
  settings: SchoolSettings;
  kelas: KelasLevel;
  students: Student[];
}

// Dimensi kertas F4 (215mm x 330mm) dalam twips (1 mm = 56.6929 twips)
const F4_PORTRAIT_WIDTH = 12189;
const F4_PORTRAIT_HEIGHT = 18709;
const MARGIN_PORTRAIT_LR = 680; // ~12mm
const MARGIN_PORTRAIT_TB = 567; // ~10mm
const PORTRAIT_CONTENT_WIDTH = F4_PORTRAIT_WIDTH - MARGIN_PORTRAIT_LR * 2; // 10829 twips

const MARGIN_LANDSCAPE_ALL = 567; // ~10mm
const LANDSCAPE_CONTENT_WIDTH = F4_PORTRAIT_HEIGHT - MARGIN_LANDSCAPE_ALL * 2; // 17575 twips

const FONT_FAMILY = 'Calibri';

const BORDER_THIN: IBorderOptions = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: '64748B',
};

const BORDER_SOFT: IBorderOptions = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: '94A3B8',
};

const BORDER_NONE: IBorderOptions = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const ALL_BORDERS_THIN: ITableBordersOptions = {
  top: BORDER_THIN,
  bottom: BORDER_THIN,
  left: BORDER_THIN,
  right: BORDER_THIN,
  insideHorizontal: BORDER_THIN,
  insideVertical: BORDER_THIN,
};

const ALL_BORDERS_NONE: ITableBordersOptions = {
  top: BORDER_NONE,
  bottom: BORDER_NONE,
  left: BORDER_NONE,
  right: BORDER_NONE,
  insideHorizontal: BORDER_NONE,
  insideVertical: BORDER_NONE,
};

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Dokumen';
}

function safeText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value);
}

interface ResolvedLogoImage {
  data: Uint8Array;
  type: 'png' | 'jpg';
}

function decodeBase64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function resolveLogoImage(
  logoDataUrl?: string
): Promise<ResolvedLogoImage | null> {
  if (!logoDataUrl || typeof logoDataUrl !== 'string') return null;
  const trimmed = logoDataUrl.trim();
  if (!trimmed) return null;

  try {
    const pngMatch = trimmed.match(/^data:image\/png;base64,(.+)$/i);
    if (pngMatch) {
      return { data: decodeBase64ToUint8Array(pngMatch[1]), type: 'png' };
    }

    const jpgMatch = trimmed.match(/^data:image\/jpe?g;base64,(.+)$/i);
    if (jpgMatch) {
      return { data: decodeBase64ToUint8Array(jpgMatch[1]), type: 'jpg' };
    }

    // Konversi format gambar lain (mis. SVG / WebP / GIF) ke PNG via Canvas
    if (typeof document !== 'undefined') {
      const pngDataUrl = await new Promise<string | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const size = 200;
            const ratio = Math.min(
              size / (img.width || size),
              size / (img.height || size)
            );
            const w = Math.max(1, Math.round((img.width || size) * ratio));
            const h = Math.max(1, Math.round((img.height || size) * ratio));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/png'));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = trimmed;
      });
      if (pngDataUrl) {
        const converted = pngDataUrl.match(/^data:image\/png;base64,(.+)$/i);
        if (converted) {
          return { data: decodeBase64ToUint8Array(converted[1]), type: 'png' };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function saveDocxDocument(doc: Document, filename: string): Promise<void> {
  const rawBlob = await Packer.toBlob(doc);
  const docxBlob = new Blob([rawBlob], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(docxBlob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
    URL.revokeObjectURL(url);
  }, 15000);
}

function makeRun(
  text: string,
  options?: {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    sizePt?: number;
    color?: string;
  }
): TextRun {
  return new TextRun({
    text: safeText(text),
    font: FONT_FAMILY,
    size: Math.round((options?.sizePt ?? 9) * 2),
    bold: options?.bold,
    italics: options?.italics,
    underline: options?.underline ? {} : undefined,
    color: options?.color ?? '0F172A',
  });
}

function makeParagraph(
  children: Array<TextRun | ImageRun> | string,
  options?: {
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
    line?: number;
    bold?: boolean;
    sizePt?: number;
    color?: string;
  }
): Paragraph {
  const runs =
    typeof children === 'string'
      ? [
          makeRun(children, {
            bold: options?.bold,
            sizePt: options?.sizePt,
            color: options?.color,
          }),
        ]
      : children;

  return new Paragraph({
    alignment: options?.alignment,
    spacing: {
      before: options?.spaceBefore ?? 0,
      after: options?.spaceAfter ?? 0,
      line: options?.line,
    },
    children: runs,
  });
}

function makeCell(
  children: Paragraph[],
  options: {
    widthTwips: number;
    columnSpan?: number;
    rowSpan?: number;
    fill?: string;
    borders?: {
      top?: IBorderOptions;
      bottom?: IBorderOptions;
      left?: IBorderOptions;
      right?: IBorderOptions;
    };
    verticalAlign?: (typeof VerticalAlignTable)[keyof typeof VerticalAlignTable];
    padding?: { top?: number; bottom?: number; left?: number; right?: number };
  }
): TableCell {
  return new TableCell({
    width: { size: options.widthTwips, type: WidthType.DXA },
    columnSpan: options.columnSpan,
    rowSpan: options.rowSpan,
    verticalAlign: options.verticalAlign ?? VerticalAlignTable.TOP,
    borders: options.borders,
    shading: options.fill
      ? {
          fill: options.fill,
          type: ShadingType.CLEAR,
          color: 'auto',
        }
      : undefined,
    margins: {
      top: options.padding?.top ?? 65,
      bottom: options.padding?.bottom ?? 65,
      left: options.padding?.left ?? 95,
      right: options.padding?.right ?? 95,
    },
    children,
  });
}

function makeFixedTable(
  rows: TableRow[],
  columnWidths: number[],
  totalWidth: number,
  borders: ITableBordersOptions = ALL_BORDERS_THIN
): Table {
  return new Table({
    width: { size: totalWidth, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths,
    borders,
    rows,
  });
}

function buildKopHeaderTable(
  settings: SchoolSettings,
  subtitleTop: string,
  logo: ResolvedLogoImage | null,
  totalWidth: number
): Table {
  const logoColWidth = 1050;
  const textColWidth = totalWidth - logoColWidth;

  const kopBottomBorder = {
    top: BORDER_NONE,
    left: BORDER_NONE,
    right: BORDER_NONE,
    bottom: {
      style: BorderStyle.DOUBLE,
      size: 12,
      color: '064E3B',
    },
  };

  const logoCellParagraph = logo
    ? makeParagraph(
        [
          new ImageRun({
            type: logo.type,
            data: logo.data,
            transformation: { width: 46, height: 46 },
          }),
        ],
        { alignment: AlignmentType.CENTER, spaceAfter: 40 }
      )
    : makeParagraph('PAI', {
        alignment: AlignmentType.CENTER,
        bold: true,
        sizePt: 11,
        color: '065F46',
      });

  return makeFixedTable(
    [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([logoCellParagraph], {
            widthTwips: logoColWidth,
            verticalAlign: VerticalAlignTable.CENTER,
            borders: kopBottomBorder,
            padding: { top: 40, bottom: 90, left: 40, right: 60 },
          }),
          makeCell(
            [
              makeParagraph(subtitleTop.toUpperCase(), {
                alignment: AlignmentType.CENTER,
                bold: true,
                sizePt: 8,
                color: '064E3B',
                spaceAfter: 30,
              }),
              makeParagraph((settings.namaSekolah || 'SEKOLAH DASAR').toUpperCase(), {
                alignment: AlignmentType.CENTER,
                bold: true,
                sizePt: 13,
                color: '0F172A',
                spaceAfter: 30,
              }),
              makeParagraph(
                `NPSN: ${settings.npsn || '-'} · ${settings.alamat || '-'}`,
                {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8,
                  color: '334155',
                }
              ),
            ],
            {
              widthTwips: textColWidth,
              verticalAlign: VerticalAlignTable.CENTER,
              borders: kopBottomBorder,
              padding: { top: 40, bottom: 90, left: 60, right: 60 },
            }
          ),
        ],
      }),
    ],
    [logoColWidth, textColWidth],
    totalWidth,
    ALL_BORDERS_NONE
  );
}

function buildTwoColumnSignatureTable(
  settings: SchoolSettings,
  totalWidth: number
): Table {
  const half = Math.floor(totalWidth / 2);
  const colWidths = [half, totalWidth - half];

  return makeFixedTable(
    [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              makeParagraph('Mengetahui,', {
                alignment: AlignmentType.CENTER,
                sizePt: 8.5,
              }),
              makeParagraph('Kepala Sekolah', {
                alignment: AlignmentType.CENTER,
                bold: true,
                sizePt: 8.5,
                spaceAfter: 580,
              }),
              makeParagraph(
                [
                  makeRun(settings.namaKepalaSekolah || '-', {
                    bold: true,
                    underline: true,
                    sizePt: 8.5,
                  }),
                ],
                { alignment: AlignmentType.CENTER, spaceAfter: 20 }
              ),
              makeParagraph(`NIP. ${settings.nipKepalaSekolah || '-'}`, {
                alignment: AlignmentType.CENTER,
                sizePt: 8,
                color: '334155',
              }),
            ],
            {
              widthTwips: colWidths[0],
              borders: ALL_BORDERS_NONE,
              padding: { top: 80, bottom: 40, left: 80, right: 80 },
            }
          ),
          makeCell(
            [
              makeParagraph(
                `${settings.kotaRaport || '-'}, ${settings.tanggalRaport || '-'}`,
                {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                }
              ),
              makeParagraph('Guru PAI & Budi Pekerti', {
                alignment: AlignmentType.CENTER,
                bold: true,
                sizePt: 8.5,
                spaceAfter: 580,
              }),
              makeParagraph(
                [
                  makeRun(settings.namaGuruPAI || '-', {
                    bold: true,
                    underline: true,
                    sizePt: 8.5,
                  }),
                ],
                { alignment: AlignmentType.CENTER, spaceAfter: 20 }
              ),
              makeParagraph(`NIP. ${settings.nipGuruPAI || '-'}`, {
                alignment: AlignmentType.CENTER,
                sizePt: 8,
                color: '334155',
              }),
            ],
            {
              widthTwips: colWidths[1],
              borders: ALL_BORDERS_NONE,
              padding: { top: 80, bottom: 40, left: 80, right: 80 },
            }
          ),
        ],
      }),
    ],
    colWidths,
    totalWidth,
    ALL_BORDERS_NONE
  );
}

function buildRaportSectionChildren(
  payload: WordExportPayload,
  logo: ResolvedLogoImage | null
): Array<Paragraph | Table> {
  const {
    settings,
    kelas,
    fase,
    waliKelas,
    student,
    classTPs,
    assessment,
    penilaianMode,
    metrics,
    deskripsi,
    extra,
    raportFormat,
  } = payload;

  const elements: Array<Paragraph | Table> = [];

  // 1. Kop Sekolah
  elements.push(
    buildKopHeaderTable(
      settings,
      'Laporan Capaian Hasil Belajar · Kurikulum Merdeka (CP 020 Tahun 2026)',
      logo,
      PORTRAIT_CONTENT_WIDTH
    )
  );

  // 2. Judul Dokumen
  elements.push(
    makeParagraph(
      'RAPORT MATA PELAJARAN PENDIDIKAN AGAMA ISLAM DAN BUDI PEKERTI',
      {
        alignment: AlignmentType.CENTER,
        bold: true,
        sizePt: 9.5,
        color: '0F172A',
        spaceBefore: 110,
        spaceAfter: 100,
      }
    )
  );

  // 3. Identitas Siswa (6 kolom = 10829 twips)
  const idCols = [1950, 220, 3459, 1650, 220, 3330];
  const makeIdRow = (
    l1: string,
    v1: string,
    l2: string,
    v2: string,
    boldV1 = false
  ) =>
    new TableRow({
      cantSplit: true,
      children: [
        makeCell(
          [makeParagraph(l1, { sizePt: 8.5, color: '475569' })],
          {
            widthTwips: idCols[0],
            fill: 'F8FAFC',
            padding: { top: 45, bottom: 45, left: 90, right: 40 },
          }
        ),
        makeCell([makeParagraph(':', { sizePt: 8.5 })], {
          widthTwips: idCols[1],
          fill: 'F8FAFC',
          padding: { top: 45, bottom: 45, left: 20, right: 20 },
        }),
        makeCell(
          [makeParagraph(v1, { sizePt: 8.5, bold: boldV1 })],
          {
            widthTwips: idCols[2],
            fill: 'F8FAFC',
            padding: { top: 45, bottom: 45, left: 40, right: 60 },
          }
        ),
        makeCell(
          [makeParagraph(l2, { sizePt: 8.5, color: '475569' })],
          {
            widthTwips: idCols[3],
            fill: 'F8FAFC',
            padding: { top: 45, bottom: 45, left: 60, right: 40 },
          }
        ),
        makeCell([makeParagraph(':', { sizePt: 8.5 })], {
          widthTwips: idCols[4],
          fill: 'F8FAFC',
          padding: { top: 45, bottom: 45, left: 20, right: 20 },
        }),
        makeCell(
          [makeParagraph(v2, { sizePt: 8.5, bold: true })],
          {
            widthTwips: idCols[5],
            fill: 'F8FAFC',
            padding: { top: 45, bottom: 45, left: 40, right: 90 },
          }
        ),
      ],
    });

  elements.push(
    makeFixedTable(
      [
        makeIdRow('Nama Peserta Didik', student.nama || '-', 'Kelas / Fase', `Kelas ${kelas} (${fase})`, true),
        makeIdRow('NIS / NISN', `${student.nis || '-'} / ${student.nisn || '-'}`, 'Semester', settings.semester, true),
        makeIdRow('Tempat, Tgl Lahir', student.ttl || '-', 'Tahun Ajaran', settings.tahunAjaran, false),
      ],
      idCols,
      PORTRAIT_CONTENT_WIDTH,
      {
        top: BORDER_SOFT,
        bottom: BORDER_SOFT,
        left: BORDER_SOFT,
        right: BORDER_SOFT,
        insideHorizontal: BORDER_NONE,
        insideVertical: BORDER_NONE,
      }
    )
  );

  // 4. Bagian A: Nilai Akhir & Deskripsi
  elements.push(
    makeParagraph('A. CAPAIAN KOMPETENSI & NILAI AKHIR PAI & BP', {
      bold: true,
      sizePt: 8.5,
      color: '064E3B',
      spaceBefore: 120,
      spaceAfter: 60,
    })
  );

  const nilaiCols = [2600, 1150, 1550, 5529]; // sum = 10829
  const deskripsiParagraphs: Paragraph[] = [
    makeParagraph(
      [
        makeRun('Capaian Tertinggi: ', {
          bold: true,
          sizePt: 8.5,
          color: '064E3B',
        }),
        makeRun(deskripsi.capaianTertinggi || '-', { sizePt: 8.5 }),
      ],
      { line: 260, spaceAfter: deskripsi.perluDitingkatkan ? 60 : 0 }
    ),
  ];
  if (deskripsi.perluDitingkatkan) {
    deskripsiParagraphs.push(
      makeParagraph(
        [
          makeRun('Perlu Ditingkatkan: ', {
            bold: true,
            sizePt: 8.5,
            color: '92400E',
          }),
          makeRun(deskripsi.perluDitingkatkan, { sizePt: 8.5 }),
        ],
        { line: 260 }
      )
    );
  }

  elements.push(
    makeFixedTable(
      [
        new TableRow({
          tableHeader: true,
          cantSplit: true,
          children: [
            makeCell(
              [makeParagraph('Mata Pelajaran', { bold: true, sizePt: 8.5, color: 'FFFFFF' })],
              { widthTwips: nilaiCols[0], fill: '065F46' }
            ),
            makeCell(
              [
                makeParagraph('Nilai Akhir', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  color: 'FFFFFF',
                }),
              ],
              { widthTwips: nilaiCols[1], fill: '065F46' }
            ),
            makeCell(
              [
                makeParagraph('Predikat', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  color: 'FFFFFF',
                }),
              ],
              { widthTwips: nilaiCols[2], fill: '065F46' }
            ),
            makeCell(
              [
                makeParagraph('Deskripsi Capaian Kompetensi', {
                  bold: true,
                  sizePt: 8.5,
                  color: 'FFFFFF',
                }),
              ],
              { widthTwips: nilaiCols[3], fill: '065F46' }
            ),
          ],
        }),
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph('Pendidikan Agama Islam dan Budi Pekerti', {
                  bold: true,
                  sizePt: 8.5,
                  spaceAfter: 50,
                }),
                makeParagraph(
                  `Ketuntasan TP: ${metrics.achievedCount} dari ${metrics.totalTP} TP (${metrics.percentage}%)`,
                  { sizePt: 8, color: '475569' }
                ),
              ],
              { widthTwips: nilaiCols[0] }
            ),
            makeCell(
              [
                makeParagraph(String(metrics.finalScore), {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 13,
                }),
              ],
              { widthTwips: nilaiCols[1], verticalAlign: VerticalAlignTable.CENTER }
            ),
            makeCell(
              [
                makeParagraph(metrics.predikat, {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  color: '064E3B',
                }),
              ],
              { widthTwips: nilaiCols[2], verticalAlign: VerticalAlignTable.CENTER }
            ),
            makeCell(deskripsiParagraphs, { widthTwips: nilaiCols[3] }),
          ],
        }),
      ],
      nilaiCols,
      PORTRAIT_CONTENT_WIDTH
    )
  );

  // 5. Bagian B: Rincian TP (hanya format lengkap)
  if (raportFormat === 'lengkap') {
    elements.push(
      makeParagraph('B. RINCIAN KETERCAPAIAN TUJUAN PEMBELAJARAN (TP)', {
        bold: true,
        sizePt: 8.5,
        color: '064E3B',
        spaceBefore: 120,
        spaceAfter: 60,
      })
    );

    const tpCols = [2150, 4879, 1550, 2250]; // sum = 10829
    const tpTableRows: TableRow[] = [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell(
            [makeParagraph('Elemen', { bold: true, sizePt: 8.5, color: '0F172A' })],
            { widthTwips: tpCols[0], fill: 'ECFDF5' }
          ),
          makeCell(
            [
              makeParagraph('Tujuan Pembelajaran (TP)', {
                bold: true,
                sizePt: 8.5,
                color: '0F172A',
              }),
            ],
            { widthTwips: tpCols[1], fill: 'ECFDF5' }
          ),
          makeCell(
            [
              makeParagraph('Status Capaian', {
                alignment: AlignmentType.CENTER,
                bold: true,
                sizePt: 8.5,
                color: '0F172A',
              }),
            ],
            { widthTwips: tpCols[2], fill: 'ECFDF5' }
          ),
          makeCell(
            [
              makeParagraph('Keterangan / Nilai', {
                bold: true,
                sizePt: 8.5,
                color: '0F172A',
              }),
            ],
            { widthTwips: tpCols[3], fill: 'ECFDF5' }
          ),
        ],
      }),
    ];

    if (classTPs.length === 0) {
      tpTableRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph('Belum ada Tujuan Pembelajaran untuk kelas ini.', {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                  color: '64748B',
                }),
              ],
              { widthTwips: PORTRAIT_CONTENT_WIDTH, columnSpan: 4 }
            ),
          ],
        })
      );
    } else {
      for (const tp of classTPs) {
        const achieved = isTPAchieved(tp, assessment, penilaianMode);
        const rawScore = assessment?.tpResults[tp.id]?.score;
        const ketRuns: TextRun[] =
          penilaianMode === 'angka' && rawScore !== null && rawScore !== undefined
            ? [
                makeRun('Nilai: ', { sizePt: 8.5, color: '334155' }),
                makeRun(String(rawScore), {
                  bold: true,
                  sizePt: 8.5,
                  color: '0F172A',
                }),
                makeRun(` (KKTP ${tp.kktp})`, { sizePt: 8.5, color: '334155' }),
              ]
            : [
                makeRun(
                  achieved
                    ? 'Sudah menguasai tujuan pembelajaran.'
                    : 'Perlu bimbingan dan penguatan.',
                  { sizePt: 8.5, color: '334155' }
                ),
              ];

        tpTableRows.push(
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [makeParagraph(tp.elemen, { bold: true, sizePt: 8.5 })],
                { widthTwips: tpCols[0] }
              ),
              makeCell(
                [
                  makeParagraph(
                    [
                      makeRun(`${tp.kode}: `, { bold: true, sizePt: 8.5 }),
                      makeRun(tp.bunyi, { sizePt: 8.5 }),
                    ],
                    { line: 245 }
                  ),
                ],
                { widthTwips: tpCols[1] }
              ),
              makeCell(
                [
                  makeParagraph(achieved ? 'Tercapai' : 'Belum Tercapai', {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 8.5,
                    color: achieved ? '065F46' : 'B91C1C',
                  }),
                ],
                { widthTwips: tpCols[2] }
              ),
              makeCell([makeParagraph(ketRuns, { line: 245 })], {
                widthTwips: tpCols[3],
              }),
            ],
          })
        );
      }
    }

    elements.push(makeFixedTable(tpTableRows, tpCols, PORTRAIT_CONTENT_WIDTH));
  }

  // 6. Bagian C (atau B): Ekstrakurikuler
  const sectionLetterEkskul = raportFormat === 'lengkap' ? 'C.' : 'B.';
  const sectionLetterAbsen = raportFormat === 'lengkap' ? 'D.' : 'C.';

  elements.push(
    makeParagraph(`${sectionLetterEkskul} EKSTRAKURIKULER`, {
      bold: true,
      sizePt: 8.5,
      color: '064E3B',
      spaceBefore: 110,
      spaceAfter: 55,
    })
  );

  const ekskulCols = [700, 3400, 2000, 4729]; // sum = 10829
  const ekskulRows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      cantSplit: true,
      children: [
        makeCell(
          [
            makeParagraph('No', {
              alignment: AlignmentType.CENTER,
              bold: true,
              sizePt: 8.5,
            }),
          ],
          { widthTwips: ekskulCols[0], fill: 'ECFDF5' }
        ),
        makeCell(
          [makeParagraph('Kegiatan Ekstrakurikuler', { bold: true, sizePt: 8.5 })],
          { widthTwips: ekskulCols[1], fill: 'ECFDF5' }
        ),
        makeCell(
          [
            makeParagraph('Predikat', {
              alignment: AlignmentType.CENTER,
              bold: true,
              sizePt: 8.5,
            }),
          ],
          { widthTwips: ekskulCols[2], fill: 'ECFDF5' }
        ),
        makeCell(
          [makeParagraph('Keterangan', { bold: true, sizePt: 8.5 })],
          { widthTwips: ekskulCols[3], fill: 'ECFDF5' }
        ),
      ],
    }),
  ];

  if (extra.ekstrakurikuler.length === 0) {
    ekskulRows.push(
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              makeParagraph('-', {
                alignment: AlignmentType.CENTER,
                sizePt: 8.5,
                color: '64748B',
              }),
            ],
            { widthTwips: PORTRAIT_CONTENT_WIDTH, columnSpan: 4 }
          ),
        ],
      })
    );
  } else {
    extra.ekstrakurikuler.forEach((eks, idx) => {
      ekskulRows.push(
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph(String(idx + 1), {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                }),
              ],
              { widthTwips: ekskulCols[0] }
            ),
            makeCell(
              [makeParagraph(eks.kegiatan || '-', { bold: true, sizePt: 8.5 })],
              { widthTwips: ekskulCols[1] }
            ),
            makeCell(
              [
                makeParagraph(eks.predikat || '-', {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                }),
              ],
              { widthTwips: ekskulCols[2] }
            ),
            makeCell(
              [makeParagraph(eks.keterangan || '-', { sizePt: 8.5 })],
              { widthTwips: ekskulCols[3] }
            ),
          ],
        })
      );
    });
  }

  elements.push(makeFixedTable(ekskulRows, ekskulCols, PORTRAIT_CONTENT_WIDTH));

  // 7. Bagian D (atau C): Ketidakhadiran
  elements.push(
    makeParagraph(`${sectionLetterAbsen} KETIDAKHADIRAN`, {
      bold: true,
      sizePt: 8.5,
      color: '064E3B',
      spaceBefore: 110,
      spaceAfter: 55,
    })
  );

  const absenCols = [3610, 3610, 3609]; // sum = 10829
  elements.push(
    makeFixedTable(
      [
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph(
                  [
                    makeRun('Sakit: ', { sizePt: 8.5, color: '334155' }),
                    makeRun(`${extra.attendance.sakit} hari`, {
                      bold: true,
                      sizePt: 8.5,
                    }),
                  ],
                  { alignment: AlignmentType.CENTER }
                ),
              ],
              { widthTwips: absenCols[0], fill: 'F8FAFC' }
            ),
            makeCell(
              [
                makeParagraph(
                  [
                    makeRun('Izin: ', { sizePt: 8.5, color: '334155' }),
                    makeRun(`${extra.attendance.izin} hari`, {
                      bold: true,
                      sizePt: 8.5,
                    }),
                  ],
                  { alignment: AlignmentType.CENTER }
                ),
              ],
              { widthTwips: absenCols[1], fill: 'F8FAFC' }
            ),
            makeCell(
              [
                makeParagraph(
                  [
                    makeRun('Tanpa Keterangan: ', {
                      sizePt: 8.5,
                      color: '334155',
                    }),
                    makeRun(`${extra.attendance.alpa} hari`, {
                      bold: true,
                      sizePt: 8.5,
                    }),
                  ],
                  { alignment: AlignmentType.CENTER }
                ),
              ],
              { widthTwips: absenCols[2], fill: 'F8FAFC' }
            ),
          ],
        }),
      ],
      absenCols,
      PORTRAIT_CONTENT_WIDTH
    )
  );

  // Spacer paragraph between tables (mencegah Word menggabungkan dua tabel berurutan)
  elements.push(makeParagraph('', { spaceBefore: 80, spaceAfter: 0, sizePt: 4 }));

  // 8. Catatan Guru PAI & Wali Kelas
  const noteCols = [5289, 250, 5290]; // sum = 10829
  elements.push(
    makeFixedTable(
      [
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph('Catatan Guru PAI & Budi Pekerti', {
                  bold: true,
                  sizePt: 8.5,
                  color: '064E3B',
                  spaceAfter: 40,
                }),
                makeParagraph(
                  extra.catatanGuruPAI ||
                    'Terus tingkatkan semangat belajar dan pembiasaan ibadah sehari-hari.',
                  { sizePt: 8.5, line: 250 }
                ),
              ],
              { widthTwips: noteCols[0], borders: ALL_BORDERS_THIN }
            ),
            makeCell([makeParagraph('', { sizePt: 6 })], {
              widthTwips: noteCols[1],
              borders: ALL_BORDERS_NONE,
              padding: { top: 0, bottom: 0, left: 0, right: 0 },
            }),
            makeCell(
              [
                makeParagraph(`Catatan Wali Kelas (${waliKelas || '-'})`, {
                  bold: true,
                  sizePt: 8.5,
                  color: '064E3B',
                  spaceAfter: 40,
                }),
                makeParagraph(
                  extra.catatanWaliKelas ||
                    'Pertahankan sikap disiplin dan kerja sama yang baik di sekolah.',
                  { sizePt: 8.5, line: 250 }
                ),
              ],
              { widthTwips: noteCols[2], borders: ALL_BORDERS_THIN }
            ),
          ],
        }),
      ],
      noteCols,
      PORTRAIT_CONTENT_WIDTH,
      ALL_BORDERS_NONE
    )
  );

  // Spacer paragraph
  elements.push(makeParagraph('', { spaceBefore: 90, spaceAfter: 0, sizePt: 4 }));

  // 9. Tanda Tangan 3 Kolom
  const signCols = [3609, 3611, 3609]; // sum = 10829
  elements.push(
    makeFixedTable(
      [
        new TableRow({
          cantSplit: true,
          children: [
            makeCell(
              [
                makeParagraph('Mengetahui,', {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                }),
                makeParagraph('Orang Tua / Wali', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  spaceAfter: 540,
                }),
                makeParagraph('........................................', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                }),
              ],
              {
                widthTwips: signCols[0],
                borders: ALL_BORDERS_NONE,
                padding: { top: 60, bottom: 30, left: 40, right: 40 },
              }
            ),
            makeCell(
              [
                makeParagraph('Mengetahui,', {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8.5,
                }),
                makeParagraph('Kepala Sekolah', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  spaceAfter: 540,
                }),
                makeParagraph(
                  [
                    makeRun(settings.namaKepalaSekolah || '-', {
                      bold: true,
                      underline: true,
                      sizePt: 8.5,
                    }),
                  ],
                  { alignment: AlignmentType.CENTER, spaceAfter: 20 }
                ),
                makeParagraph(`NIP. ${settings.nipKepalaSekolah || '-'}`, {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8,
                  color: '334155',
                }),
              ],
              {
                widthTwips: signCols[1],
                borders: ALL_BORDERS_NONE,
                padding: { top: 60, bottom: 30, left: 40, right: 40 },
              }
            ),
            makeCell(
              [
                makeParagraph(
                  `${settings.kotaRaport || '-'}, ${settings.tanggalRaport || '-'}`,
                  {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                  }
                ),
                makeParagraph('Guru PAI & Budi Pekerti', {
                  alignment: AlignmentType.CENTER,
                  bold: true,
                  sizePt: 8.5,
                  spaceAfter: 540,
                }),
                makeParagraph(
                  [
                    makeRun(settings.namaGuruPAI || '-', {
                      bold: true,
                      underline: true,
                      sizePt: 8.5,
                    }),
                  ],
                  { alignment: AlignmentType.CENTER, spaceAfter: 20 }
                ),
                makeParagraph(`NIP. ${settings.nipGuruPAI || '-'}`, {
                  alignment: AlignmentType.CENTER,
                  sizePt: 8,
                  color: '334155',
                }),
              ],
              {
                widthTwips: signCols[2],
                borders: ALL_BORDERS_NONE,
                padding: { top: 60, bottom: 30, left: 40, right: 40 },
              }
            ),
          ],
        }),
      ],
      signCols,
      PORTRAIT_CONTENT_WIDTH,
      ALL_BORDERS_NONE
    )
  );

  return elements;
}

const PORTRAIT_F4_PAGE_PROPERTIES = {
  page: {
    size: {
      width: F4_PORTRAIT_WIDTH,
      height: F4_PORTRAIT_HEIGHT,
      orientation: PageOrientation.PORTRAIT,
    },
    margin: {
      top: MARGIN_PORTRAIT_TB,
      bottom: MARGIN_PORTRAIT_TB,
      left: MARGIN_PORTRAIT_LR,
      right: MARGIN_PORTRAIT_LR,
    },
  },
};

export async function exportRaportToWord(
  payload: WordExportPayload
): Promise<void> {
  const logo = await resolveLogoImage(payload.settings.logoSekolah);
  const doc = new Document({
    title: `Raport PAI - ${payload.student.nama}`,
    creator: 'E-Raport PAI SD',
    sections: [
      {
        properties: PORTRAIT_F4_PAGE_PROPERTIES,
        children: buildRaportSectionChildren(payload, logo),
      },
    ],
  });

  await saveDocxDocument(
    doc,
    `Raport_PAI_${sanitizeFilename(payload.student.nama)}_Kelas_${payload.kelas}_F4.docx`
  );
}

export async function exportAllRaportToWord(
  payloads: WordExportPayload[],
  kelas: KelasLevel
): Promise<void> {
  if (payloads.length === 0) return;
  const logo = await resolveLogoImage(payloads[0].settings.logoSekolah);
  const doc = new Document({
    title: `Raport PAI Semua Siswa Kelas ${kelas}`,
    creator: 'E-Raport PAI SD',
    sections: payloads.map((payload) => ({
      properties: PORTRAIT_F4_PAGE_PROPERTIES,
      children: buildRaportSectionChildren(payload, logo),
    })),
  });

  await saveDocxDocument(
    doc,
    `Raport_PAI_Semua_Siswa_Kelas_${kelas}_F4.docx`
  );
}

export async function exportRekapToWord(
  payload: RekapExportPayload
): Promise<void> {
  const { settings, kelas, penilaianMode, tps, rows } = payload;
  const logo = await resolveLogoImage(settings.logoSekolah);

  const tpColsCount = Math.max(1, tps.length);
  const identityWidths = [420, 1180, 2200, 440]; // sum = 4240
  const tailWidths = [940, 720, 560, 560, 760, 670, 1220, 1120, 685]; // sum = 7235
  const fixedSum =
    identityWidths.reduce((s, w) => s + w, 0) +
    tailWidths.reduce((s, w) => s + w, 0); // 11475
  const remainingForTPs = LANDSCAPE_CONTENT_WIDTH - fixedSum; // 6100
  const baseTpWidth = Math.floor(remainingForTPs / tpColsCount);
  const tpWidths = Array.from({ length: tpColsCount }, (_, idx) =>
    idx === tpColsCount - 1
      ? remainingForTPs - baseTpWidth * (tpColsCount - 1)
      : baseTpWidth
  );

  const allColWidths = [
    ...identityWidths,
    ...tpWidths,
    ...tailWidths,
  ]; // sum = 17575

  const identitySpanW = identityWidths.reduce((s, w) => s + w, 0);
  const tpGroupSpanW =
    tpWidths.reduce((s, w) => s + w, 0) + tailWidths[0] + tailWidths[1];
  const sumatifGroupSpanW = tailWidths[2] + tailWidths[3] + tailWidths[4];
  const finalGroupSpanW =
    tailWidths[5] + tailWidths[6] + tailWidths[7] + tailWidths[8];

  const groupHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell(
        [
          makeParagraph('IDENTITAS SISWA', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 7.5,
            color: '1E293B',
          }),
        ],
        { widthTwips: identitySpanW, columnSpan: 4, fill: 'E2E8F0' }
      ),
      makeCell(
        [
          makeParagraph('1. PROSES PENILAIAN TUJUAN PEMBELAJARAN (TP)', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 7.5,
            color: '064E3B',
          }),
        ],
        {
          widthTwips: tpGroupSpanW,
          columnSpan: tpColsCount + 2,
          fill: 'D1FAE5',
        }
      ),
      makeCell(
        [
          makeParagraph('2. PENILAIAN SUMATIF', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 7.5,
            color: '78350F',
          }),
        ],
        { widthTwips: sumatifGroupSpanW, columnSpan: 3, fill: 'FEF3C7' }
      ),
      makeCell(
        [
          makeParagraph('3. SIMPULAN HASIL AKHIR', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 7.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: finalGroupSpanW, columnSpan: 4, fill: '064E3B' }
      ),
    ],
  });

  const subLabels: Array<{
    label: string;
    align: (typeof AlignmentType)[keyof typeof AlignmentType];
  }> = [
    { label: 'No', align: AlignmentType.CENTER },
    { label: 'NISN', align: AlignmentType.LEFT },
    { label: 'Nama Siswa', align: AlignmentType.LEFT },
    { label: 'L/P', align: AlignmentType.CENTER },
    ...(tps.length === 0
      ? [{ label: 'TP', align: AlignmentType.CENTER }]
      : tps.map((tp) => ({
          label: tp.kode.replace(/^TP\s+/i, ''),
          align: AlignmentType.CENTER,
        }))),
    { label: 'Capaian', align: AlignmentType.CENTER },
    { label: 'Rata TP', align: AlignmentType.CENTER },
    { label: 'STS', align: AlignmentType.CENTER },
    { label: 'SAS', align: AlignmentType.CENTER },
    { label: 'Rata Sum', align: AlignmentType.CENTER },
    { label: 'Akhir', align: AlignmentType.CENTER },
    { label: 'Predikat', align: AlignmentType.LEFT },
    { label: 'Status', align: AlignmentType.LEFT },
    { label: 'Ranking', align: AlignmentType.CENTER },
  ];

  const subHeaderRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: subLabels.map((col, idx) =>
      makeCell(
        [
          makeParagraph(col.label, {
            alignment: col.align,
            bold: true,
            sizePt: 7.5,
            color: 'FFFFFF',
          }),
        ],
        {
          widthTwips: allColWidths[idx],
          fill: '065F46',
          padding: { top: 55, bottom: 55, left: 45, right: 45 },
        }
      )
    ),
  });

  const avgNullable = (values: Array<number | null>): string => {
    const nums = values.filter((v): v is number => v !== null);
    if (nums.length === 0) return '-';
    const avg = nums.reduce((s, n) => s + n, 0) / nums.length;
    return String(Math.round(avg * 10) / 10);
  };

  const classAvgFinal =
    rows.length > 0
      ? Math.round(
          (rows.reduce((s, r) => s + r.metrics.finalScore, 0) / rows.length) * 10
        ) / 10
      : 0;
  const classAvgPct =
    rows.length > 0
      ? Math.round(
          rows.reduce((s, r) => s + r.metrics.percentage, 0) / rows.length
        )
      : 0;
  const classAvgTP = avgNullable(rows.map((r) => r.metrics.avgTPScore));
  const classAvgSTS = avgNullable(rows.map((r) => r.sumatif.sts));
  const classAvgSAS = avgNullable(rows.map((r) => r.sumatif.sas));
  const classAvgSum = avgNullable(rows.map((r) => r.metrics.avgSumatifScore));
  const tuntasCount = rows.filter((r) => r.metrics.isTuntas).length;

  const fallbackSorted = rows
    .map((item, origIdx) => ({ item, origIdx }))
    .sort((a, b) => {
      if (b.item.metrics.finalScore !== a.item.metrics.finalScore) {
        return b.item.metrics.finalScore - a.item.metrics.finalScore;
      }
      const sasDiff = (b.item.sumatif.sas ?? -1) - (a.item.sumatif.sas ?? -1);
      if (sasDiff !== 0) return sasDiff;
      const avgSumDiff =
        (b.item.metrics.avgSumatifScore ?? -1) -
        (a.item.metrics.avgSumatifScore ?? -1);
      if (avgSumDiff !== 0) return avgSumDiff;
      const avgTPDiff =
        (b.item.metrics.avgTPScore ?? -1) - (a.item.metrics.avgTPScore ?? -1);
      if (avgTPDiff !== 0) return avgTPDiff;
      if (b.item.metrics.achievedCount !== a.item.metrics.achievedCount) {
        return b.item.metrics.achievedCount - a.item.metrics.achievedCount;
      }
      return a.origIdx - b.origIdx;
    });
  const fallbackRankMap = new Map<string, number>();
  fallbackSorted.forEach(({ item }, sIdx) => {
    fallbackRankMap.set(item.student.id, sIdx + 1);
  });

  const dataRows: TableRow[] =
    rows.length === 0
      ? [
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph('Belum ada data siswa terdaftar.', {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8,
                    color: '64748B',
                  }),
                ],
                {
                  widthTwips: LANDSCAPE_CONTENT_WIDTH,
                  columnSpan: allColWidths.length,
                }
              ),
            ],
          }),
        ]
      : rows.map(({ student, assessment, metrics, sumatif, rank }, rowIdx) => {
          const computedRank =
            rank ?? fallbackRankMap.get(student.id) ?? rowIdx + 1;
          const stripe = rowIdx % 2 === 1 ? 'F8FAFC' : undefined;
          const tpCells =
            tps.length === 0
              ? [
                  makeCell(
                    [
                      makeParagraph('-', {
                        alignment: AlignmentType.CENTER,
                        sizePt: 7.5,
                        color: '94A3B8',
                      }),
                    ],
                    {
                      widthTwips: tpWidths[0],
                      fill: stripe,
                      padding: { top: 50, bottom: 50, left: 35, right: 35 },
                    }
                  ),
                ]
              : tps.map((tp, tIdx) => {
                  const achieved = isTPAchieved(tp, assessment, penilaianMode);
                  const raw = assessment?.tpResults[tp.id]?.score;
                  if (penilaianMode === 'checklist') {
                    return makeCell(
                      [
                        makeParagraph(achieved ? '✓' : '✗', {
                          alignment: AlignmentType.CENTER,
                          bold: true,
                          sizePt: 8,
                          color: achieved ? '065F46' : 'B91C1C',
                        }),
                      ],
                      {
                        widthTwips: tpWidths[tIdx],
                        fill: stripe,
                        padding: { top: 50, bottom: 50, left: 35, right: 35 },
                      }
                    );
                  }
                  const hasScore = raw !== null && raw !== undefined;
                  return makeCell(
                    [
                      makeParagraph(hasScore ? String(raw) : '-', {
                        alignment: AlignmentType.CENTER,
                        bold: hasScore,
                        sizePt: 7.5,
                        color: hasScore
                          ? achieved
                            ? '065F46'
                            : 'B91C1C'
                          : '94A3B8',
                      }),
                    ],
                    {
                      widthTwips: tpWidths[tIdx],
                      fill: stripe,
                      padding: { top: 50, bottom: 50, left: 35, right: 35 },
                    }
                  );
                });

          const cellPad = { top: 50, bottom: 50, left: 45, right: 45 };
          const tailStartIdx = 4 + tpColsCount;

          return new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph(String(rowIdx + 1), {
                    alignment: AlignmentType.CENTER,
                    sizePt: 7.5,
                  }),
                ],
                { widthTwips: allColWidths[0], fill: stripe, padding: cellPad }
              ),
              makeCell(
                [makeParagraph(student.nisn || '-', { sizePt: 7.5 })],
                { widthTwips: allColWidths[1], fill: stripe, padding: cellPad }
              ),
              makeCell(
                [makeParagraph(student.nama || '-', { bold: true, sizePt: 7.5 })],
                { widthTwips: allColWidths[2], fill: stripe, padding: cellPad }
              ),
              makeCell(
                [
                  makeParagraph(student.jenisKelamin, {
                    alignment: AlignmentType.CENTER,
                    sizePt: 7.5,
                  }),
                ],
                { widthTwips: allColWidths[3], fill: stripe, padding: cellPad }
              ),
              ...tpCells,
              makeCell(
                [
                  makeParagraph(
                    `${metrics.achievedCount}/${metrics.totalTP} (${metrics.percentage}%)`,
                    { alignment: AlignmentType.CENTER, sizePt: 7.5 }
                  ),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(
                    metrics.avgTPScore !== null ? String(metrics.avgTPScore) : '-',
                    {
                      alignment: AlignmentType.CENTER,
                      bold: true,
                      sizePt: 7.5,
                    }
                  ),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 1],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(sumatif.sts !== null ? String(sumatif.sts) : '-', {
                    alignment: AlignmentType.CENTER,
                    sizePt: 7.5,
                  }),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 2],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(sumatif.sas !== null ? String(sumatif.sas) : '-', {
                    alignment: AlignmentType.CENTER,
                    sizePt: 7.5,
                  }),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 3],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(
                    metrics.avgSumatifScore !== null
                      ? String(metrics.avgSumatifScore)
                      : '-',
                    {
                      alignment: AlignmentType.CENTER,
                      bold: true,
                      sizePt: 7.5,
                      color: '92400E',
                    }
                  ),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 4],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(String(metrics.finalScore), {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 8,
                    color: '064E3B',
                  }),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 5],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [makeParagraph(metrics.predikat, { sizePt: 7.5 })],
                {
                  widthTwips: allColWidths[tailStartIdx + 6],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas', {
                    bold: true,
                    sizePt: 7.5,
                    color: metrics.isTuntas ? '065F46' : 'B91C1C',
                  }),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 7],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
              makeCell(
                [
                  makeParagraph(String(computedRank), {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 8,
                    color: computedRank <= 3 ? '92400E' : '0F172A',
                  }),
                ],
                {
                  widthTwips: allColWidths[tailStartIdx + 8],
                  fill: stripe,
                  padding: cellPad,
                }
              ),
            ],
          });
        });

  const summaryRows: TableRow[] =
    rows.length === 0
      ? []
      : [
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph('RATA-RATA KELAS', {
                    alignment: AlignmentType.RIGHT,
                    bold: true,
                    sizePt: 7.5,
                    color: '064E3B',
                  }),
                ],
                {
                  widthTwips: identitySpanW + tpWidths.reduce((s, w) => s + w, 0),
                  columnSpan: 4 + tpColsCount,
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 60, right: 60 },
                }
              ),
              makeCell(
                [
                  makeParagraph(`${classAvgPct}%`, {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 7.5,
                    color: '064E3B',
                  }),
                ],
                {
                  widthTwips: tailWidths[0],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(classAvgTP, {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 7.5,
                    color: '0F172A',
                  }),
                ],
                {
                  widthTwips: tailWidths[1],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(classAvgSTS, {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 7.5,
                    color: '0F172A',
                  }),
                ],
                {
                  widthTwips: tailWidths[2],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(classAvgSAS, {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 7.5,
                    color: '0F172A',
                  }),
                ],
                {
                  widthTwips: tailWidths[3],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(classAvgSum, {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 7.5,
                    color: '92400E',
                  }),
                ],
                {
                  widthTwips: tailWidths[4],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(String(classAvgFinal), {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 8,
                    color: '064E3B',
                  }),
                ],
                {
                  widthTwips: tailWidths[5],
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
              makeCell(
                [
                  makeParagraph(
                    `Ketuntasan: ${tuntasCount}/${rows.length} Siswa`,
                    {
                      alignment: AlignmentType.CENTER,
                      bold: true,
                      sizePt: 7.5,
                      color: '065F46',
                    }
                  ),
                ],
                {
                  widthTwips: tailWidths[6] + tailWidths[7] + tailWidths[8],
                  columnSpan: 3,
                  fill: 'ECFDF5',
                  padding: { top: 55, bottom: 55, left: 45, right: 45 },
                }
              ),
            ],
          }),
        ];

  const doc = new Document({
    title: `Rekap Nilai PAI Kelas ${kelas}`,
    creator: 'E-Raport PAI SD',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: F4_PORTRAIT_WIDTH,
              height: F4_PORTRAIT_HEIGHT,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: MARGIN_LANDSCAPE_ALL,
              bottom: MARGIN_LANDSCAPE_ALL,
              left: MARGIN_LANDSCAPE_ALL,
              right: MARGIN_LANDSCAPE_ALL,
            },
          },
        },
        children: [
          buildKopHeaderTable(
            settings,
            'Rekapitulasi Nilai PAI & Budi Pekerti · CP 020 Tahun 2026',
            logo,
            LANDSCAPE_CONTENT_WIDTH
          ),
          makeParagraph(
            `DAFTAR REKAPITULASI NILAI KELAS ${kelas} (TP, SUMATIF & HASIL AKHIR)`,
            {
              alignment: AlignmentType.CENTER,
              bold: true,
              sizePt: 9.5,
              spaceBefore: 100,
              spaceAfter: 30,
            }
          ),
          makeParagraph(
            `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Rata-rata Kelas: ${classAvgFinal} · Ketuntasan: ${tuntasCount}/${rows.length} Siswa`,
            {
              alignment: AlignmentType.CENTER,
              sizePt: 8,
              color: '475569',
              spaceAfter: 100,
            }
          ),
          makeFixedTable(
            [groupHeaderRow, subHeaderRow, ...dataRows, ...summaryRows],
            allColWidths,
            LANDSCAPE_CONTENT_WIDTH
          ),
          makeParagraph('', { spaceBefore: 100, spaceAfter: 0, sizePt: 4 }),
          buildTwoColumnSignatureTable(settings, LANDSCAPE_CONTENT_WIDTH),
        ],
      },
    ],
  });

  await saveDocxDocument(
    doc,
    `Rekap_Nilai_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.docx`
  );
}

export async function exportDataTPToWord(
  payload: DataTPExportPayload
): Promise<void> {
  const { settings, kelas, filterLabel, tps } = payload;
  const logo = await resolveLogoImage(settings.logoSekolah);

  const cols = [650, 1250, 2300, 5629, 1000]; // sum = 10829
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell(
        [
          makeParagraph('No', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[0], fill: '065F46' }
      ),
      makeCell(
        [makeParagraph('Kode TP', { bold: true, sizePt: 8.5, color: 'FFFFFF' })],
        { widthTwips: cols[1], fill: '065F46' }
      ),
      makeCell(
        [makeParagraph('Elemen', { bold: true, sizePt: 8.5, color: 'FFFFFF' })],
        { widthTwips: cols[2], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('Rumusan Tujuan Pembelajaran', {
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[3], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('KKTP', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[4], fill: '065F46' }
      ),
    ],
  });

  const dataRows: TableRow[] =
    tps.length === 0
      ? [
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph('Belum ada data Tujuan Pembelajaran.', {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                    color: '64748B',
                  }),
                ],
                { widthTwips: PORTRAIT_CONTENT_WIDTH, columnSpan: 5 }
              ),
            ],
          }),
        ]
      : tps.map((tp, idx) => {
          const stripe = idx % 2 === 1 ? 'F8FAFC' : undefined;
          return new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph(String(idx + 1), {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                  }),
                ],
                { widthTwips: cols[0], fill: stripe }
              ),
              makeCell(
                [
                  makeParagraph(tp.kode, {
                    bold: true,
                    sizePt: 8.5,
                    color: '065F46',
                  }),
                ],
                { widthTwips: cols[1], fill: stripe }
              ),
              makeCell(
                [makeParagraph(tp.elemen, { sizePt: 8.5 })],
                { widthTwips: cols[2], fill: stripe }
              ),
              makeCell(
                [makeParagraph(tp.bunyi, { sizePt: 8.5, line: 250 })],
                { widthTwips: cols[3], fill: stripe }
              ),
              makeCell(
                [
                  makeParagraph(String(tp.kktp), {
                    alignment: AlignmentType.CENTER,
                    bold: true,
                    sizePt: 8.5,
                  }),
                ],
                { widthTwips: cols[4], fill: stripe }
              ),
            ],
          });
        });

  const doc = new Document({
    title: `Data TP PAI Kelas ${kelas}`,
    creator: 'E-Raport PAI SD',
    sections: [
      {
        properties: PORTRAIT_F4_PAGE_PROPERTIES,
        children: [
          buildKopHeaderTable(
            settings,
            'Daftar Tujuan Pembelajaran (TP) · CP 020 Tahun 2026',
            logo,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph(`DATA TUJUAN PEMBELAJARAN (TP) PAI & BP — KELAS ${kelas}`, {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 10,
            spaceBefore: 110,
            spaceAfter: 35,
          }),
          makeParagraph(
            `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Filter: ${filterLabel}`,
            {
              alignment: AlignmentType.CENTER,
              sizePt: 8.5,
              color: '475569',
              spaceAfter: 110,
            }
          ),
          makeFixedTable(
            [headerRow, ...dataRows],
            cols,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph('', { spaceBefore: 120, spaceAfter: 0, sizePt: 4 }),
          buildTwoColumnSignatureTable(settings, PORTRAIT_CONTENT_WIDTH),
        ],
      },
    ],
  });

  await saveDocxDocument(
    doc,
    `Data_TP_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.docx`
  );
}

export async function exportDataSiswaToWord(
  payload: DataSiswaExportPayload
): Promise<void> {
  const { settings, kelas, students } = payload;
  const logo = await resolveLogoImage(settings.logoSekolah);

  const cols = [620, 1650, 1450, 3459, 750, 2900]; // sum = 10829
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell(
        [
          makeParagraph('No', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[0], fill: '065F46' }
      ),
      makeCell(
        [makeParagraph('NISN', { bold: true, sizePt: 8.5, color: 'FFFFFF' })],
        { widthTwips: cols[1], fill: '065F46' }
      ),
      makeCell(
        [makeParagraph('NIS', { bold: true, sizePt: 8.5, color: 'FFFFFF' })],
        { widthTwips: cols[2], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('Nama Lengkap', {
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[3], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('L/P', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[4], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('Tempat, Tanggal Lahir', {
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[5], fill: '065F46' }
      ),
    ],
  });

  const dataRows: TableRow[] =
    students.length === 0
      ? [
          new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph('Belum ada data peserta didik.', {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                    color: '64748B',
                  }),
                ],
                { widthTwips: PORTRAIT_CONTENT_WIDTH, columnSpan: 6 }
              ),
            ],
          }),
        ]
      : students.map((stu, idx) => {
          const stripe = idx % 2 === 1 ? 'F8FAFC' : undefined;
          return new TableRow({
            cantSplit: true,
            children: [
              makeCell(
                [
                  makeParagraph(String(idx + 1), {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                  }),
                ],
                { widthTwips: cols[0], fill: stripe }
              ),
              makeCell(
                [makeParagraph(stu.nisn || '-', { sizePt: 8.5 })],
                { widthTwips: cols[1], fill: stripe }
              ),
              makeCell(
                [makeParagraph(stu.nis || '-', { sizePt: 8.5 })],
                { widthTwips: cols[2], fill: stripe }
              ),
              makeCell(
                [makeParagraph(stu.nama || '-', { bold: true, sizePt: 8.5 })],
                { widthTwips: cols[3], fill: stripe }
              ),
              makeCell(
                [
                  makeParagraph(stu.jenisKelamin, {
                    alignment: AlignmentType.CENTER,
                    sizePt: 8.5,
                  }),
                ],
                { widthTwips: cols[4], fill: stripe }
              ),
              makeCell(
                [makeParagraph(stu.ttl || '-', { sizePt: 8.5 })],
                { widthTwips: cols[5], fill: stripe }
              ),
            ],
          });
        });

  const doc = new Document({
    title: `Data Siswa Kelas ${kelas}`,
    creator: 'E-Raport PAI SD',
    sections: [
      {
        properties: PORTRAIT_F4_PAGE_PROPERTIES,
        children: [
          buildKopHeaderTable(
            settings,
            'Daftar Peserta Didik · PAI & Budi Pekerti',
            logo,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph(`DATA PESERTA DIDIK KELAS ${kelas}`, {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 10,
            spaceBefore: 110,
            spaceAfter: 35,
          }),
          makeParagraph(
            `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Jumlah: ${students.length} Siswa`,
            {
              alignment: AlignmentType.CENTER,
              sizePt: 8.5,
              color: '475569',
              spaceAfter: 110,
            }
          ),
          makeFixedTable(
            [headerRow, ...dataRows],
            cols,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph('', { spaceBefore: 120, spaceAfter: 0, sizePt: 4 }),
          buildTwoColumnSignatureTable(settings, PORTRAIT_CONTENT_WIDTH),
        ],
      },
    ],
  });

  await saveDocxDocument(
    doc,
    `Data_Siswa_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.docx`
  );
}

export function buildIdentitasRows(
  settings: SchoolSettings
): Array<[string, string]> {
  return [
    ['Nama Sekolah', settings.namaSekolah || '-'],
    ['NPSN', settings.npsn || '-'],
    ['Alamat Sekolah', settings.alamat || '-'],
    ['Logo Sekolah', settings.logoSekolah ? 'Sudah Diunggah' : 'Belum Diunggah'],
    ['Nama Kepala Sekolah', settings.namaKepalaSekolah || '-'],
    ['NIP Kepala Sekolah', settings.nipKepalaSekolah || '-'],
    ['Nama Guru PAI & BP', settings.namaGuruPAI || '-'],
    ['NIP Guru PAI & BP', settings.nipGuruPAI || '-'],
    ['Wali Kelas 1', settings.waliKelasPerKelas[1] || '-'],
    ['Wali Kelas 2', settings.waliKelasPerKelas[2] || '-'],
    ['Wali Kelas 3', settings.waliKelasPerKelas[3] || '-'],
    ['Wali Kelas 4', settings.waliKelasPerKelas[4] || '-'],
    ['Wali Kelas 5', settings.waliKelasPerKelas[5] || '-'],
    ['Wali Kelas 6', settings.waliKelasPerKelas[6] || '-'],
    ['Tahun Ajaran', settings.tahunAjaran || '-'],
    ['Semester', settings.semester || '-'],
    ['Kota Penerbitan Raport', settings.kotaRaport || '-'],
    ['Tanggal Raport', settings.tanggalRaport || '-'],
  ];
}

export async function exportIdentitasToWord(
  settings: SchoolSettings
): Promise<void> {
  const items = buildIdentitasRows(settings);
  const logo = await resolveLogoImage(settings.logoSekolah);

  const cols = [720, 3850, 6259]; // sum = 10829
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: [
      makeCell(
        [
          makeParagraph('No', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[0], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('Komponen Identitas', {
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[1], fill: '065F46' }
      ),
      makeCell(
        [
          makeParagraph('Keterangan / Data', {
            bold: true,
            sizePt: 8.5,
            color: 'FFFFFF',
          }),
        ],
        { widthTwips: cols[2], fill: '065F46' }
      ),
    ],
  });

  const dataRows = items.map(([label, value], idx) => {
    const stripe = idx % 2 === 1 ? 'F8FAFC' : undefined;
    return new TableRow({
      cantSplit: true,
      children: [
        makeCell(
          [
            makeParagraph(String(idx + 1), {
              alignment: AlignmentType.CENTER,
              sizePt: 8.5,
            }),
          ],
          { widthTwips: cols[0], fill: stripe }
        ),
        makeCell(
          [makeParagraph(label, { bold: true, sizePt: 8.5 })],
          { widthTwips: cols[1], fill: 'F8FAFC' }
        ),
        makeCell(
          [makeParagraph(value, { sizePt: 8.5 })],
          { widthTwips: cols[2], fill: stripe }
        ),
      ],
    });
  });

  const doc = new Document({
    title: `Identitas Sekolah - ${settings.namaSekolah}`,
    creator: 'E-Raport PAI SD',
    sections: [
      {
        properties: PORTRAIT_F4_PAGE_PROPERTIES,
        children: [
          buildKopHeaderTable(
            settings,
            'Identitas Satuan Pendidikan & Penandatangan · E-Raport PAI SD',
            logo,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph('DATA IDENTITAS SATUAN PENDIDIKAN & PENANDATANGAN', {
            alignment: AlignmentType.CENTER,
            bold: true,
            sizePt: 10,
            spaceBefore: 110,
            spaceAfter: 35,
          }),
          makeParagraph(
            `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester}`,
            {
              alignment: AlignmentType.CENTER,
              sizePt: 8.5,
              color: '475569',
              spaceAfter: 110,
            }
          ),
          makeFixedTable(
            [headerRow, ...dataRows],
            cols,
            PORTRAIT_CONTENT_WIDTH
          ),
          makeParagraph('', { spaceBefore: 120, spaceAfter: 0, sizePt: 4 }),
          buildTwoColumnSignatureTable(settings, PORTRAIT_CONTENT_WIDTH),
        ],
      },
    ],
  });

  await saveDocxDocument(
    doc,
    `Identitas_Sekolah_${sanitizeFilename(settings.namaSekolah || 'PAI_SD')}_F4.docx`
  );
}
