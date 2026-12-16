import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import type {
  KelasLevel,
  SchoolSettings,
  Student,
  TujuanPembelajaran,
} from '@/src/types/raport';
import { isTPAchieved } from '@/src/lib/calculations';
import {
  buildIdentitasRows,
  exportAllRaportToWord,
  exportDataSiswaToWord,
  exportDataTPToWord,
  exportIdentitasToWord,
  exportRaportToWord,
  exportRekapToWord,
  type DataSiswaExportPayload,
  type DataTPExportPayload,
  type RekapExportPayload,
  type RekapExportRow,
  type WordExportPayload,
} from '@/src/lib/wordExport';

export {
  buildIdentitasRows,
  exportAllRaportToWord,
  exportDataSiswaToWord,
  exportDataTPToWord,
  exportIdentitasToWord,
  exportRaportToWord,
  exportRekapToWord,
  type DataSiswaExportPayload,
  type DataTPExportPayload,
  type RekapExportPayload,
  type RekapExportRow,
  type WordExportPayload,
};

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

async function captureElementToPng(paperElement: HTMLElement): Promise<string> {
  try {
    return await toPng(paperElement, {
      quality: 1,
      pixelRatio: 2.2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });
  } catch {
    return await toPng(paperElement, {
      quality: 1,
      pixelRatio: 2.2,
      backgroundColor: '#ffffff',
      skipFonts: true,
    });
  }
}

function addCapturedPageToPdf(
  pdf: jsPDF,
  dataUrl: string,
  pageWidthMm: number,
  pageHeightMm: number
): void {
  const imgProps = pdf.getImageProperties(dataUrl);
  const ratio = imgProps.width / imgProps.height;

  let renderWidth = pageWidthMm;
  let renderHeight = renderWidth / ratio;

  if (renderHeight > pageHeightMm) {
    renderHeight = pageHeightMm;
    renderWidth = renderHeight * ratio;
  }

  const offsetX = (pageWidthMm - renderWidth) / 2;
  pdf.addImage(dataUrl, 'PNG', offsetX, 0, renderWidth, renderHeight, undefined, 'FAST');
}

export async function exportRaportToPDF(
  paperElement: HTMLElement,
  studentName: string,
  kelas: KelasLevel
): Promise<void> {
  const filename = `Raport_PAI_${sanitizeFilename(studentName)}_Kelas_${kelas}_F4.pdf`;
  const dataUrl = await captureElementToPng(paperElement);

  const pageWidthMm = 215;
  const pageHeightMm = 330;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });

  addCapturedPageToPdf(pdf, dataUrl, pageWidthMm, pageHeightMm);
  pdf.save(filename);
}

export async function exportAllRaportToPDF(
  paperElements: HTMLElement[],
  kelas: KelasLevel
): Promise<void> {
  if (paperElements.length === 0) return;

  const filename = `Raport_PAI_Semua_Siswa_Kelas_${kelas}_F4.pdf`;
  const pageWidthMm = 215;
  const pageHeightMm = 330;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidthMm, pageHeightMm],
    compress: true,
  });

  for (let i = 0; i < paperElements.length; i++) {
    if (i > 0) {
      pdf.addPage([pageWidthMm, pageHeightMm], 'portrait');
    }
    const dataUrl = await captureElementToPng(paperElements[i]);
    addCapturedPageToPdf(pdf, dataUrl, pageWidthMm, pageHeightMm);
  }

  pdf.save(filename);
}



export function exportRekapToPDF(payload: RekapExportPayload): void {
  const { settings, kelas, penilaianMode, tps, rows } = payload;
  const pageWidth = 330;
  const pageHeight = 215;
  const marginX = 11;
  const contentWidth = pageWidth - marginX * 2; // 308mm

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  let y = 10;

  if (settings.logoSekolah) {
    try {
      const fmt = settings.logoSekolah.startsWith('data:image/jpeg')
        ? 'JPEG'
        : 'PNG';
      pdf.addImage(settings.logoSekolah, fmt, marginX, y, 13, 13);
    } catch {
      // Abaikan jika format logo tidak didukung jsPDF
    }
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(6, 78, 59);
  pdf.text(
    'REKAPITULASI NILAI PAI & BUDI PEKERTI · CP 020 TAHUN 2026',
    pageWidth / 2,
    y + 3.5,
    { align: 'center' }
  );

  pdf.setFontSize(12);
  pdf.setTextColor(15, 23, 42);
  pdf.text(settings.namaSekolah.toUpperCase(), pageWidth / 2, y + 8.5, {
    align: 'center',
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    `NPSN: ${settings.npsn} · ${settings.alamat}`,
    pageWidth / 2,
    y + 13,
    { align: 'center' }
  );

  y += 16;
  pdf.setDrawColor(6, 78, 59);
  pdf.setLineWidth(0.6);
  pdf.line(marginX, y, pageWidth - marginX, y);
  pdf.setLineWidth(0.2);
  pdf.line(marginX, y + 0.9, pageWidth - marginX, y + 0.9);

  y += 5.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(
    `DAFTAR REKAPITULASI NILAI KELAS ${kelas} (TP, SUMATIF & HASIL AKHIR)`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );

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

  y += 4;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Rata-rata Kelas: ${classAvgFinal} · Ketuntasan: ${tuntasCount}/${rows.length} Siswa`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  y += 4.5;

  const tpCount = Math.max(1, tps.length);
  const identityCols = [
    { label: 'No', width: 7, align: 'center' as const },
    { label: 'NISN', width: 20, align: 'left' as const },
    { label: 'Nama Siswa', width: 39, align: 'left' as const },
    { label: 'L/P', width: 7, align: 'center' as const },
  ];
  const summaryTailCols = [
    { label: 'Capaian', width: 17, align: 'center' as const },
    { label: 'Rata TP', width: 13, align: 'center' as const },
    { label: 'STS', width: 10, align: 'center' as const },
    { label: 'SAS', width: 10, align: 'center' as const },
    { label: 'Rata Sum', width: 14, align: 'center' as const },
    { label: 'Akhir', width: 12, align: 'center' as const },
    { label: 'Predikat', width: 21, align: 'left' as const },
    { label: 'Status', width: 20, align: 'left' as const },
    { label: 'Ranking', width: 12, align: 'center' as const },
  ];

  const fixedWidth =
    identityCols.reduce((s, c) => s + c.width, 0) +
    summaryTailCols.reduce((s, c) => s + c.width, 0); // 202mm
  const tpTotalWidth = contentWidth - fixedWidth; // 106mm
  const eachTpWidth = tpTotalWidth / tpCount;

  const tpCols =
    tps.length === 0
      ? [{ label: 'TP', width: eachTpWidth, align: 'center' as const }]
      : tps.map((tp) => ({
          label: tp.kode.replace(/^TP\s+/i, ''),
          width: eachTpWidth,
          align: 'center' as const,
        }));

  const cols = [
    ...identityCols,
    ...tpCols,
    ...summaryTailCols.slice(0, 2),
    ...summaryTailCols.slice(2, 5),
    ...summaryTailCols.slice(5),
  ];

  const identityW = identityCols.reduce((s, c) => s + c.width, 0);
  const tpGroupW =
    tpCols.reduce((s, c) => s + c.width, 0) +
    summaryTailCols[0].width +
    summaryTailCols[1].width;
  const sumatifGroupW =
    summaryTailCols[2].width +
    summaryTailCols[3].width +
    summaryTailCols[4].width;
  const finalGroupW =
    summaryTailCols[5].width +
    summaryTailCols[6].width +
    summaryTailCols[7].width +
    summaryTailCols[8].width;

  const drawTableHeader = (startY: number): number => {
    const groupH = 6;
    const subH = 6.5;

    // Baris 1: Grup
    const groups = [
      { label: 'IDENTITAS SISWA', w: identityW, fill: [226, 232, 240] as const, text: [30, 41, 59] as const },
      { label: '1. PROSES PENILAIAN TP', w: tpGroupW, fill: [209, 250, 229] as const, text: [6, 78, 59] as const },
      { label: '2. SUMATIF', w: sumatifGroupW, fill: [254, 243, 199] as const, text: [120, 53, 15] as const },
      { label: '3. HASIL AKHIR', w: finalGroupW, fill: [6, 78, 59] as const, text: [255, 255, 255] as const },
    ];

    let gx = marginX;
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.2);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    for (const grp of groups) {
      pdf.setFillColor(grp.fill[0], grp.fill[1], grp.fill[2]);
      pdf.rect(gx, startY, grp.w, groupH, 'FD');
      pdf.setTextColor(grp.text[0], grp.text[1], grp.text[2]);
      pdf.text(grp.label, gx + grp.w / 2, startY + 4.1, { align: 'center' });
      gx += grp.w;
    }

    // Baris 2: Sub-header kolom
    const subY = startY + groupH;
    pdf.setFillColor(6, 95, 70);
    pdf.rect(marginX, subY, contentWidth, subH, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(7);

    let x = marginX;
    for (const col of cols) {
      pdf.rect(x, subY, col.width, subH, 'S');
      const textX = col.align === 'center' ? x + col.width / 2 : x + 1.5;
      pdf.text(col.label, textX, subY + 4.4, { align: col.align });
      x += col.width;
    }
    return subY + subH;
  };

  y = drawTableHeader(y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);

  if (rows.length === 0) {
    pdf.setTextColor(100, 116, 139);
    pdf.rect(marginX, y, contentWidth, 9, 'S');
    pdf.text('Belum ada data siswa terdaftar.', pageWidth / 2, y + 6, {
      align: 'center',
    });
    y += 9;
  } else {
    const tpStartIdx = 4;
    const tpEndIdx = 4 + tpCols.length - 1;
    const finalScoreIdx = cols.length - 4;
    const statusIdx = cols.length - 2;
    const rankIdx = cols.length - 1;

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

    rows.forEach(({ student, assessment, metrics, sumatif, rank }, idx) => {
      const computedRank = rank ?? fallbackRankMap.get(student.id) ?? idx + 1;
      const nameLines = pdf.splitTextToSize(student.nama, cols[2].width - 2.5);
      const rowH = Math.max(6.8, nameLines.length * 3.6 + 2.6);

      if (y + rowH > pageHeight - 38) {
        pdf.addPage([pageWidth, pageHeight], 'landscape');
        y = 12;
        y = drawTableHeader(y);
      }

      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(marginX, y, contentWidth, rowH, 'F');
      }

      const tpValues =
        tps.length === 0
          ? ['-']
          : tps.map((tp) => {
              const achieved = isTPAchieved(tp, assessment, penilaianMode);
              if (penilaianMode === 'checklist') {
                return achieved ? 'Ya' : 'Blm';
              }
              const raw = assessment?.tpResults[tp.id]?.score;
              return raw !== null && raw !== undefined ? String(raw) : '-';
            });

      const values = [
        String(idx + 1),
        student.nisn,
        nameLines,
        student.jenisKelamin,
        ...tpValues,
        `${metrics.achievedCount}/${metrics.totalTP} (${metrics.percentage}%)`,
        metrics.avgTPScore !== null ? String(metrics.avgTPScore) : '-',
        sumatif.sts !== null ? String(sumatif.sts) : '-',
        sumatif.sas !== null ? String(sumatif.sas) : '-',
        metrics.avgSumatifScore !== null ? String(metrics.avgSumatifScore) : '-',
        String(metrics.finalScore),
        metrics.predikat,
        metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas',
        String(computedRank),
      ];

      let x = marginX;
      cols.forEach((col, cIdx) => {
        pdf.setDrawColor(148, 163, 184);
        pdf.rect(x, y, col.width, rowH, 'S');

        if (cIdx >= tpStartIdx && cIdx <= tpEndIdx && tps.length > 0) {
          const tp = tps[cIdx - tpStartIdx];
          const achieved = isTPAchieved(tp, assessment, penilaianMode);
          const valStr = String(values[cIdx]);
          if (valStr === '-') {
            pdf.setFont('helvetica', 'normal');
            pdf.setTextColor(148, 163, 184);
          } else {
            pdf.setFont('helvetica', 'bold');
            if (achieved) {
              pdf.setTextColor(6, 95, 70);
            } else {
              pdf.setTextColor(185, 28, 28);
            }
          }
        } else if (cIdx === statusIdx) {
          pdf.setFont('helvetica', 'bold');
          if (metrics.isTuntas) {
            pdf.setTextColor(6, 95, 70);
          } else {
            pdf.setTextColor(185, 28, 28);
          }
        } else if (cIdx === finalScoreIdx) {
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(6, 78, 59);
        } else if (cIdx === rankIdx) {
          pdf.setFont('helvetica', 'bold');
          if (computedRank <= 3) {
            pdf.setTextColor(146, 64, 14);
          } else {
            pdf.setTextColor(15, 23, 42);
          }
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(15, 23, 42);
        }

        const val = values[cIdx];
        const textX = col.align === 'center' ? x + col.width / 2 : x + 1.5;
        if (Array.isArray(val)) {
          pdf.text(val, textX, y + 4.3);
        } else {
          pdf.text(val, textX, y + 4.5, { align: col.align });
        }
        x += col.width;
      });

      y += rowH;
    });

    // Baris Ringkasan Rata-rata Kelas
    const avgRowH = 7.4;
    if (y + avgRowH > pageHeight - 38) {
      pdf.addPage([pageWidth, pageHeight], 'landscape');
      y = 12;
      y = drawTableHeader(y);
    }

    const leftSpanW = identityW + tpCols.reduce((s, c) => s + c.width, 0);
    const tailStart = identityCols.length + tpCols.length;
    const rightSpanW =
      cols[tailStart + 6].width +
      cols[tailStart + 7].width +
      cols[tailStart + 8].width;

    pdf.setFillColor(236, 253, 245);
    pdf.rect(marginX, y, contentWidth, avgRowH, 'F');
    pdf.setDrawColor(100, 116, 139);

    let ax = marginX;
    pdf.rect(ax, y, leftSpanW, avgRowH, 'S');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.4);
    pdf.setTextColor(6, 78, 59);
    pdf.text('RATA-RATA KELAS', ax + leftSpanW - 2.5, y + 4.9, {
      align: 'right',
    });
    ax += leftSpanW;

    const avgCells = [
      { label: `${classAvgPct}%`, col: cols[tailStart], color: [6, 78, 59] as const },
      { label: classAvgTP, col: cols[tailStart + 1], color: [15, 23, 42] as const },
      { label: classAvgSTS, col: cols[tailStart + 2], color: [15, 23, 42] as const },
      { label: classAvgSAS, col: cols[tailStart + 3], color: [15, 23, 42] as const },
      { label: classAvgSum, col: cols[tailStart + 4], color: [146, 64, 14] as const },
      { label: String(classAvgFinal), col: cols[tailStart + 5], color: [6, 78, 59] as const },
    ];

    for (const ac of avgCells) {
      pdf.rect(ax, y, ac.col.width, avgRowH, 'S');
      pdf.setTextColor(ac.color[0], ac.color[1], ac.color[2]);
      pdf.text(ac.label, ax + ac.col.width / 2, y + 4.9, { align: 'center' });
      ax += ac.col.width;
    }

    pdf.rect(ax, y, rightSpanW, avgRowH, 'S');
    pdf.setTextColor(6, 95, 70);
    pdf.text(
      `Ketuntasan: ${tuntasCount}/${rows.length} Siswa`,
      ax + rightSpanW / 2,
      y + 4.9,
      { align: 'center' }
    );

    y += avgRowH;
  }

  // Pengesahan Kepala Sekolah & Guru PAI
  if (y + 32 > pageHeight - 8) {
    pdf.addPage([pageWidth, pageHeight], 'landscape');
    y = 14;
  } else {
    y += 7;
  }

  const leftSignX = marginX + contentWidth * 0.25;
  const rightSignX = marginX + contentWidth * 0.75;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Mengetahui,', leftSignX, y, { align: 'center' });
  pdf.text(`${settings.kotaRaport}, ${settings.tanggalRaport}`, rightSignX, y, {
    align: 'center',
  });

  pdf.setFont('helvetica', 'bold');
  pdf.text('Kepala Sekolah', leftSignX, y + 4, { align: 'center' });
  pdf.text('Guru PAI & Budi Pekerti', rightSignX, y + 4, { align: 'center' });

  const nameY = y + 18;
  pdf.text(settings.namaKepalaSekolah, leftSignX, nameY, { align: 'center' });
  pdf.text(settings.namaGuruPAI, rightSignX, nameY, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`NIP. ${settings.nipKepalaSekolah || '-'}`, leftSignX, nameY + 3.8, {
    align: 'center',
  });
  pdf.text(`NIP. ${settings.nipGuruPAI || '-'}`, rightSignX, nameY + 3.8, {
    align: 'center',
  });

  pdf.save(
    `Rekap_Nilai_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.pdf`
  );
}



function renderPortraitF4PdfHeader(
  pdf: jsPDF,
  settings: SchoolSettings,
  subtitleTop: string,
  docTitle: string,
  docSubtitle: string
): number {
  const pageWidth = 215;
  const marginX = 12;
  let y = 12;

  if (settings.logoSekolah) {
    try {
      const fmt = settings.logoSekolah.startsWith('data:image/jpeg')
        ? 'JPEG'
        : 'PNG';
      pdf.addImage(settings.logoSekolah, fmt, marginX, y, 15, 15);
    } catch {
      // Abaikan jika format logo tidak didukung jsPDF
    }
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(6, 78, 59);
  pdf.text(subtitleTop, pageWidth / 2, y + 4, { align: 'center' });

  pdf.setFontSize(13);
  pdf.setTextColor(15, 23, 42);
  pdf.text(settings.namaSekolah.toUpperCase(), pageWidth / 2, y + 10, {
    align: 'center',
  });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    `NPSN: ${settings.npsn} · ${settings.alamat}`,
    pageWidth / 2,
    y + 15,
    { align: 'center' }
  );

  y += 19;
  pdf.setDrawColor(6, 78, 59);
  pdf.setLineWidth(0.7);
  pdf.line(marginX, y, pageWidth - marginX, y);
  pdf.setLineWidth(0.25);
  pdf.line(marginX, y + 1, pageWidth - marginX, y + 1);

  y += 7;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(docTitle, pageWidth / 2, y, { align: 'center' });

  y += 4.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(docSubtitle, pageWidth / 2, y, { align: 'center' });

  return y + 6;
}

function renderPortraitF4PdfSignatures(
  pdf: jsPDF,
  settings: SchoolSettings,
  currentY: number
): void {
  const pageWidth = 215;
  const pageHeight = 330;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;
  let y = currentY;

  if (y + 38 > pageHeight - 10) {
    pdf.addPage([pageWidth, pageHeight], 'portrait');
    y = 18;
  } else {
    y += 10;
  }

  const leftSignX = marginX + contentWidth * 0.25;
  const rightSignX = marginX + contentWidth * 0.75;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text('Mengetahui,', leftSignX, y, { align: 'center' });
  pdf.text(`${settings.kotaRaport}, ${settings.tanggalRaport}`, rightSignX, y, {
    align: 'center',
  });

  pdf.setFont('helvetica', 'bold');
  pdf.text('Kepala Sekolah', leftSignX, y + 4.5, { align: 'center' });
  pdf.text('Guru PAI & Budi Pekerti', rightSignX, y + 4.5, { align: 'center' });

  const nameY = y + 22;
  pdf.text(settings.namaKepalaSekolah, leftSignX, nameY, { align: 'center' });
  pdf.text(settings.namaGuruPAI, rightSignX, nameY, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(51, 65, 85);
  pdf.text(`NIP. ${settings.nipKepalaSekolah || '-'}`, leftSignX, nameY + 4, {
    align: 'center',
  });
  pdf.text(`NIP. ${settings.nipGuruPAI || '-'}`, rightSignX, nameY + 4, {
    align: 'center',
  });
}

// ==========================================
// EKSPOR DATA TUJUAN PEMBELAJARAN (TP)
// ==========================================

export function exportDataTPToPDF(payload: DataTPExportPayload): void {
  const { settings, kelas, filterLabel, tps } = payload;
  const pageWidth = 215;
  const pageHeight = 330;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 191mm

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  let y = renderPortraitF4PdfHeader(
    pdf,
    settings,
    'DAFTAR TUJUAN PEMBELAJARAN (TP) · CP 020 TAHUN 2026',
    `DATA TUJUAN PEMBELAJARAN PAI & BP — KELAS ${kelas}`,
    `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Filter: ${filterLabel}`
  );

  const cols = [
    { label: 'No', width: 9, align: 'center' as const },
    { label: 'Kode TP', width: 20, align: 'left' as const },
    { label: 'Elemen', width: 38, align: 'left' as const },
    { label: 'Rumusan Tujuan Pembelajaran (TP)', width: 108, align: 'left' as const },
    { label: 'KKTP', width: 16, align: 'center' as const },
  ];

  const drawHeader = (startY: number): number => {
    const headerH = 8;
    pdf.setFillColor(6, 95, 70);
    pdf.rect(marginX, startY, contentWidth, headerH, 'F');
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.2);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);

    let x = marginX;
    for (const col of cols) {
      pdf.rect(x, startY, col.width, headerH, 'S');
      const textX = col.align === 'center' ? x + col.width / 2 : x + 2;
      pdf.text(col.label, textX, startY + 5.2, { align: col.align });
      x += col.width;
    }
    return startY + headerH;
  };

  y = drawHeader(y);
  pdf.setFontSize(8);

  if (tps.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(100, 116, 139);
    pdf.rect(marginX, y, contentWidth, 10, 'S');
    pdf.text('Belum ada data Tujuan Pembelajaran.', pageWidth / 2, y + 6.5, {
      align: 'center',
    });
    y += 10;
  } else {
    tps.forEach((tp, idx) => {
      const elemenLines = pdf.splitTextToSize(tp.elemen, cols[2].width - 3.5);
      const bunyiLines = pdf.splitTextToSize(tp.bunyi, cols[3].width - 3.5);
      const lineCount = Math.max(elemenLines.length, bunyiLines.length, 1);
      const rowH = Math.max(7.5, lineCount * 4 + 3);

      if (y + rowH > pageHeight - 48) {
        pdf.addPage([pageWidth, pageHeight], 'portrait');
        y = 14;
        y = drawHeader(y);
      }

      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(marginX, y, contentWidth, rowH, 'F');
      }

      const values: Array<string | string[]> = [
        String(idx + 1),
        tp.kode,
        elemenLines,
        bunyiLines,
        String(tp.kktp),
      ];

      let x = marginX;
      cols.forEach((col, cIdx) => {
        pdf.setDrawColor(148, 163, 184);
        pdf.rect(x, y, col.width, rowH, 'S');

        if (cIdx === 1) {
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(6, 95, 70);
        } else if (cIdx === 4) {
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(15, 23, 42);
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(15, 23, 42);
        }

        const val = values[cIdx];
        const textX = col.align === 'center' ? x + col.width / 2 : x + 1.8;
        if (Array.isArray(val)) {
          pdf.text(val, textX, y + 4.7);
        } else {
          pdf.text(val, textX, y + 5, { align: col.align });
        }
        x += col.width;
      });

      y += rowH;
    });
  }

  renderPortraitF4PdfSignatures(pdf, settings, y);
  pdf.save(
    `Data_TP_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.pdf`
  );
}

// ==========================================
// EKSPOR DATA SISWA
// ==========================================

export function exportDataSiswaToPDF(payload: DataSiswaExportPayload): void {
  const { settings, kelas, students } = payload;
  const pageWidth = 215;
  const pageHeight = 330;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 191mm

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  let y = renderPortraitF4PdfHeader(
    pdf,
    settings,
    'DAFTAR PESERTA DIDIK · PAI & BUDI PEKERTI',
    `DATA PESERTA DIDIK KELAS ${kelas}`,
    `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Jumlah: ${students.length} Siswa`
  );

  const cols = [
    { label: 'No', width: 10, align: 'center' as const },
    { label: 'NISN', width: 28, align: 'left' as const },
    { label: 'NIS', width: 24, align: 'left' as const },
    { label: 'Nama Lengkap', width: 65, align: 'left' as const },
    { label: 'L/P', width: 12, align: 'center' as const },
    { label: 'Tempat, Tanggal Lahir', width: 52, align: 'left' as const },
  ];

  const drawHeader = (startY: number): number => {
    const headerH = 8;
    pdf.setFillColor(6, 95, 70);
    pdf.rect(marginX, startY, contentWidth, headerH, 'F');
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.2);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);

    let x = marginX;
    for (const col of cols) {
      pdf.rect(x, startY, col.width, headerH, 'S');
      const textX = col.align === 'center' ? x + col.width / 2 : x + 2;
      pdf.text(col.label, textX, startY + 5.2, { align: col.align });
      x += col.width;
    }
    return startY + headerH;
  };

  y = drawHeader(y);
  pdf.setFontSize(8);

  if (students.length === 0) {
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(100, 116, 139);
    pdf.rect(marginX, y, contentWidth, 10, 'S');
    pdf.text('Belum ada data siswa terdaftar.', pageWidth / 2, y + 6.5, {
      align: 'center',
    });
    y += 10;
  } else {
    students.forEach((stu, idx) => {
      const nameLines = pdf.splitTextToSize(stu.nama, cols[3].width - 3);
      const ttlLines = pdf.splitTextToSize(stu.ttl || '-', cols[5].width - 3);
      const rowH = Math.max(7.5, Math.max(nameLines.length, ttlLines.length) * 4 + 3);

      if (y + rowH > pageHeight - 48) {
        pdf.addPage([pageWidth, pageHeight], 'portrait');
        y = 14;
        y = drawHeader(y);
      }

      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(marginX, y, contentWidth, rowH, 'F');
      }

      const values: Array<string | string[]> = [
        String(idx + 1),
        stu.nisn,
        stu.nis,
        nameLines,
        stu.jenisKelamin,
        ttlLines,
      ];

      let x = marginX;
      cols.forEach((col, cIdx) => {
        pdf.setDrawColor(148, 163, 184);
        pdf.rect(x, y, col.width, rowH, 'S');

        if (cIdx === 3) {
          pdf.setFont('helvetica', 'bold');
        } else {
          pdf.setFont('helvetica', 'normal');
        }
        pdf.setTextColor(15, 23, 42);

        const val = values[cIdx];
        const textX = col.align === 'center' ? x + col.width / 2 : x + 1.8;
        if (Array.isArray(val)) {
          pdf.text(val, textX, y + 4.8);
        } else {
          pdf.text(val, textX, y + 5, { align: col.align });
        }
        x += col.width;
      });

      y += rowH;
    });
  }

  renderPortraitF4PdfSignatures(pdf, settings, y);
  pdf.save(
    `Data_Siswa_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.pdf`
  );
}

// ==========================================
// EKSPOR IDENTITAS SATUAN PENDIDIKAN & PENANDATANGAN
// ==========================================

export function exportIdentitasToPDF(settings: SchoolSettings): void {
  const items = buildIdentitasRows(settings);
  const pageWidth = 215;
  const pageHeight = 330;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 191mm

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  let y = renderPortraitF4PdfHeader(
    pdf,
    settings,
    'IDENTITAS SATUAN PENDIDIKAN & PENANDATANGAN · E-RAPORT PAI SD',
    'DATA IDENTITAS SATUAN PENDIDIKAN & PENANDATANGAN',
    `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester}`
  );

  const cols = [
    { label: 'No', width: 11, align: 'center' as const },
    { label: 'Komponen Identitas', width: 68, align: 'left' as const },
    { label: 'Keterangan / Data', width: 112, align: 'left' as const },
  ];

  const drawHeader = (startY: number): number => {
    const headerH = 8;
    pdf.setFillColor(6, 95, 70);
    pdf.rect(marginX, startY, contentWidth, headerH, 'F');
    pdf.setDrawColor(100, 116, 139);
    pdf.setLineWidth(0.2);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(255, 255, 255);

    let x = marginX;
    for (const col of cols) {
      pdf.rect(x, startY, col.width, headerH, 'S');
      const textX = col.align === 'center' ? x + col.width / 2 : x + 2.5;
      pdf.text(col.label, textX, startY + 5.3, { align: col.align });
      x += col.width;
    }
    return startY + headerH;
  };

  y = drawHeader(y);
  pdf.setFontSize(8.5);

  items.forEach(([label, value], idx) => {
    const valLines = pdf.splitTextToSize(value, cols[2].width - 4);
    const rowH = Math.max(7.8, valLines.length * 4.2 + 3.2);

    if (y + rowH > pageHeight - 48) {
      pdf.addPage([pageWidth, pageHeight], 'portrait');
      y = 14;
      y = drawHeader(y);
    }

    if (idx % 2 === 1) {
      pdf.setFillColor(248, 250, 252);
      pdf.rect(marginX, y, contentWidth, rowH, 'F');
    }

    const rowValues: Array<string | string[]> = [
      String(idx + 1),
      label,
      valLines,
    ];

    let x = marginX;
    cols.forEach((col, cIdx) => {
      pdf.setDrawColor(148, 163, 184);
      pdf.rect(x, y, col.width, rowH, 'S');

      if (cIdx === 1) {
        pdf.setFont('helvetica', 'bold');
      } else {
        pdf.setFont('helvetica', 'normal');
      }
      pdf.setTextColor(15, 23, 42);

      const val = rowValues[cIdx];
      const textX = col.align === 'center' ? x + col.width / 2 : x + 2.5;
      if (Array.isArray(val)) {
        pdf.text(val, textX, y + 4.9);
      } else {
        pdf.text(val, textX, y + 5.2, { align: col.align });
      }
      x += col.width;
    });

    y += rowH;
  });

  renderPortraitF4PdfSignatures(pdf, settings, y);
  pdf.save(
    `Identitas_Sekolah_${sanitizeFilename(settings.namaSekolah || 'PAI_SD')}_F4.pdf`
  );
}
