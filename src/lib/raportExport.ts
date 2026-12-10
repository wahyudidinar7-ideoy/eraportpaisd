import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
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
import { isTPAchieved } from '@/src/lib/calculations';

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

const WORD_RAPORT_STYLES = `
  <style>
    @page Section1 {
      size: 215mm 330mm;
      margin: 10mm 12mm 10mm 12mm;
      mso-header-margin: 5mm;
      mso-footer-margin: 5mm;
      mso-paper-source: 0;
    }
    div.Section1 {
      page: Section1;
    }
    body {
      font-family: "Calibri", "Arial", sans-serif;
      font-size: 9pt;
      color: #0f172a;
      margin: 0;
      padding: 0;
    }
    table {
      border-collapse: collapse;
      width: 100%;
    }
    .cell {
      border: 1px solid #64748b;
      padding: 4px 6px;
      font-size: 8.5pt;
      line-height: 1.3;
    }
    .th-emerald {
      border: 1px solid #64748b;
      background-color: #065f46;
      color: #ffffff;
      font-weight: 700;
      padding: 5px 6px;
      font-size: 8.5pt;
    }
    .th-soft {
      border: 1px solid #64748b;
      background-color: #ecfdf5;
      color: #0f172a;
      font-weight: 700;
      padding: 4px 6px;
      font-size: 8.5pt;
    }
    .section-title {
      font-size: 8.5pt;
      font-weight: 700;
      color: #064e3b;
      text-transform: uppercase;
      margin: 8px 0 4px 0;
    }
  </style>
`;

function buildRaportSectionHtml(payload: WordExportPayload): string {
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

  const tpRowsHtml = classTPs
    .map((tp) => {
      const achieved = isTPAchieved(tp, assessment, penilaianMode);
      const rawScore = assessment?.tpResults[tp.id]?.score;
      const keterangan =
        penilaianMode === 'angka' && rawScore !== null && rawScore !== undefined
          ? `Nilai: <b>${rawScore}</b> (KKTP ${tp.kktp})`
          : achieved
          ? 'Sudah menguasai tujuan pembelajaran.'
          : 'Perlu bimbingan dan penguatan.';
      return `
        <tr>
          <td class="cell" style="width:21%; font-weight:600; vertical-align:top;">${escapeHtml(tp.elemen)}</td>
          <td class="cell" style="vertical-align:top;"><b>${escapeHtml(tp.kode)}:</b> ${escapeHtml(tp.bunyi)}</td>
          <td class="cell" style="width:15%; text-align:center; font-weight:700; color:${achieved ? '#065f46' : '#b91c1c'}; vertical-align:top;">
            ${achieved ? 'Tercapai' : 'Belum Tercapai'}
          </td>
          <td class="cell" style="width:22%; vertical-align:top; color:#334155;">${keterangan}</td>
        </tr>
      `;
    })
    .join('');

  const ekskulRowsHtml =
    extra.ekstrakurikuler.length === 0
      ? `<tr><td colspan="4" class="cell" style="text-align:center; color:#64748b;">-</td></tr>`
      : extra.ekstrakurikuler
          .map(
            (eks, idx) => `
          <tr>
            <td class="cell" style="text-align:center; width:8%;">${idx + 1}</td>
            <td class="cell" style="font-weight:600;">${escapeHtml(eks.kegiatan || '-')}</td>
            <td class="cell" style="text-align:center; width:22%;">${escapeHtml(eks.predikat || '-')}</td>
            <td class="cell">${escapeHtml(eks.keterangan || '-')}</td>
          </tr>
        `
          )
          .join('');

  const sectionLetterEkskul = raportFormat === 'lengkap' ? 'C.' : 'B.';
  const sectionLetterAbsen = raportFormat === 'lengkap' ? 'D.' : 'C.';

  return `
  <div class="Section1">
    <!-- KOP SEKOLAH -->
    <table style="border-bottom: 3px double #064e3b; margin-bottom: 8px;">
      <tr>
        <td style="width:54px; padding-bottom:6px; vertical-align:middle;">
          ${
            settings.logoSekolah
              ? `<img src="${settings.logoSekolah}" width="46" height="46" style="width:46px; height:46px; object-fit:contain;" />`
              : `<div style="width:46px; height:46px; border:2px solid #065f46; background:#ecfdf5; text-align:center; line-height:46px; font-weight:700; font-size:12pt; color:#065f46;">
                  PAI
                </div>`
          }
        </td>
        <td style="text-align:center; padding-bottom:6px; vertical-align:middle;">
          <div style="font-size:8pt; font-weight:700; color:#064e3b; text-transform:uppercase; letter-spacing:0.5px;">
            Laporan Capaian Hasil Belajar &middot; Kurikulum Merdeka (CP 020 Tahun 2026)
          </div>
          <div style="font-size:13.5pt; font-weight:700; color:#0f172a; margin:2px 0;">
            ${escapeHtml(settings.namaSekolah)}
          </div>
          <div style="font-size:8pt; color:#334155;">
            NPSN: ${escapeHtml(settings.npsn)} &middot; ${escapeHtml(settings.alamat)}
          </div>
        </td>
      </tr>
    </table>

    <!-- JUDUL -->
    <div style="text-align:center; font-size:9.5pt; font-weight:700; text-transform:uppercase; margin-bottom:8px;">
      Raport Mata Pelajaran Pendidikan Agama Islam dan Budi Pekerti
    </div>

    <!-- IDENTITAS SISWA -->
    <table style="border:1px solid #94a3b8; background-color:#f8fafc; margin-bottom:8px;">
      <tr>
        <td style="width:18%; padding:3px 6px; font-size:8.5pt; color:#475569;">Nama Peserta Didik</td>
        <td style="width:2%; padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="width:32%; padding:3px 6px; font-size:8.5pt; font-weight:700;">${escapeHtml(student.nama)}</td>
        <td style="width:15%; padding:3px 6px; font-size:8.5pt; color:#475569;">Kelas / Fase</td>
        <td style="width:2%; padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="width:31%; padding:3px 6px; font-size:8.5pt; font-weight:600;">Kelas ${kelas} (${escapeHtml(fase)})</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; font-size:8.5pt; color:#475569;">NIS / NISN</td>
        <td style="padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="padding:3px 6px; font-size:8.5pt; font-weight:600;">${escapeHtml(student.nis)} / ${escapeHtml(student.nisn)}</td>
        <td style="padding:3px 6px; font-size:8.5pt; color:#475569;">Semester</td>
        <td style="padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="padding:3px 6px; font-size:8.5pt; font-weight:600;">${escapeHtml(settings.semester)}</td>
      </tr>
      <tr>
        <td style="padding:3px 6px; font-size:8.5pt; color:#475569;">Tempat, Tgl Lahir</td>
        <td style="padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="padding:3px 6px; font-size:8.5pt;">${escapeHtml(student.ttl)}</td>
        <td style="padding:3px 6px; font-size:8.5pt; color:#475569;">Tahun Ajaran</td>
        <td style="padding:3px 2px; font-size:8.5pt;">:</td>
        <td style="padding:3px 6px; font-size:8.5pt; font-weight:600;">${escapeHtml(settings.tahunAjaran)}</td>
      </tr>
    </table>

    <!-- A. NILAI AKHIR & DESKRIPSI -->
    <div class="section-title">A. Capaian Kompetensi &amp; Nilai Akhir PAI &amp; BP</div>
    <table style="margin-bottom:8px;">
      <thead>
        <tr>
          <th class="th-emerald" style="text-align:left; width:24%;">Mata Pelajaran</th>
          <th class="th-emerald" style="text-align:center; width:10%;">Nilai Akhir</th>
          <th class="th-emerald" style="text-align:center; width:14%;">Predikat</th>
          <th class="th-emerald" style="text-align:left;">Deskripsi Capaian Kompetensi</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="cell" style="font-weight:600; vertical-align:top;">
            Pendidikan Agama Islam dan Budi Pekerti
            <div style="font-weight:400; font-size:8pt; color:#475569; margin-top:4px;">
              Ketuntasan TP: ${metrics.achievedCount} dari ${metrics.totalTP} TP (${metrics.percentage}%)
            </div>
          </td>
          <td class="cell" style="text-align:center; font-size:13pt; font-weight:700; vertical-align:top;">
            ${metrics.finalScore}
          </td>
          <td class="cell" style="text-align:center; font-weight:700; color:#064e3b; vertical-align:top;">
            ${escapeHtml(metrics.predikat)}
          </td>
          <td class="cell" style="vertical-align:top;">
            <div>
              <b style="color:#064e3b;">Capaian Tertinggi: </b>${escapeHtml(deskripsi.capaianTertinggi)}
            </div>
            ${
              deskripsi.perluDitingkatkan
                ? `<div style="margin-top:4px; padding-top:4px; border-top:1px solid #e2e8f0;">
                     <b style="color:#92400e;">Perlu Ditingkatkan: </b>${escapeHtml(deskripsi.perluDitingkatkan)}
                   </div>`
                : ''
            }
          </td>
        </tr>
      </tbody>
    </table>

    ${
      raportFormat === 'lengkap'
        ? `
    <!-- B. RINCIAN TP -->
    <div class="section-title">B. Rincian Ketercapaian Tujuan Pembelajaran (TP)</div>
    <table style="margin-bottom:8px;">
      <thead>
        <tr>
          <th class="th-soft" style="text-align:left; width:21%;">Elemen</th>
          <th class="th-soft" style="text-align:left;">Tujuan Pembelajaran (TP)</th>
          <th class="th-soft" style="text-align:center; width:15%;">Status Capaian</th>
          <th class="th-soft" style="text-align:left; width:22%;">Keterangan / Nilai</th>
        </tr>
      </thead>
      <tbody>
        ${tpRowsHtml}
      </tbody>
    </table>
    `
        : ''
    }

    <!-- C & D: EKSTRAKURIKULER & KETIDAKHADIRAN -->
    <table style="margin-bottom:8px;">
      <tr>
        <td style="width:66%; vertical-align:top; padding-right:8px;">
          <div class="section-title" style="margin-top:2px;">${sectionLetterEkskul} Ekstrakurikuler</div>
          <table>
            <thead>
              <tr>
                <th class="th-soft" style="text-align:center; width:8%;">No</th>
                <th class="th-soft" style="text-align:left;">Kegiatan</th>
                <th class="th-soft" style="text-align:center; width:22%;">Predikat</th>
                <th class="th-soft" style="text-align:left;">Keterangan</th>
              </tr>
            </thead>
            <tbody>
              ${ekskulRowsHtml}
            </tbody>
          </table>
        </td>
        <td style="width:34%; vertical-align:top;">
          <div class="section-title" style="margin-top:2px;">${sectionLetterAbsen} Ketidakhadiran</div>
          <table>
            <tbody>
              <tr>
                <td class="cell">Sakit</td>
                <td class="cell" style="text-align:right; font-weight:600; width:36%;">${extra.attendance.sakit} hari</td>
              </tr>
              <tr>
                <td class="cell">Izin</td>
                <td class="cell" style="text-align:right; font-weight:600;">${extra.attendance.izin} hari</td>
              </tr>
              <tr>
                <td class="cell">Tanpa Keterangan</td>
                <td class="cell" style="text-align:right; font-weight:600;">${extra.attendance.alpa} hari</td>
              </tr>
            </tbody>
          </table>
        </td>
      </tr>
    </table>

    <!-- CATATAN GURU & WALI KELAS -->
    <table style="margin-bottom:14px;">
      <tr>
        <td style="width:49%; border:1px solid #64748b; padding:6px 8px; vertical-align:top;">
          <div style="font-weight:700; color:#064e3b; font-size:8.5pt; margin-bottom:3px;">Catatan Guru PAI &amp; Budi Pekerti</div>
          <div style="font-size:8.5pt; line-height:1.35;">${escapeHtml(
            extra.catatanGuruPAI ||
              'Terus tingkatkan semangat belajar dan pembiasaan ibadah sehari-hari.'
          )}</div>
        </td>
        <td style="width:2%;"></td>
        <td style="width:49%; border:1px solid #64748b; padding:6px 8px; vertical-align:top;">
          <div style="font-weight:700; color:#064e3b; font-size:8.5pt; margin-bottom:3px;">Catatan Wali Kelas (${escapeHtml(waliKelas)})</div>
          <div style="font-size:8.5pt; line-height:1.35;">${escapeHtml(
            extra.catatanWaliKelas ||
              'Pertahankan sikap disiplin dan kerja sama yang baik di sekolah.'
          )}</div>
        </td>
      </tr>
    </table>

    <!-- TANDA TANGAN -->
    <table style="width:100%; text-align:center; font-size:8.5pt;">
      <tr>
        <td style="width:33%; vertical-align:top;">
          <div>Mengetahui,</div>
          <div style="font-weight:700;">Orang Tua / Wali</div>
          <div style="height:44px;"></div>
          <div style="font-weight:700;">........................................</div>
        </td>
        <td style="width:34%; vertical-align:top;">
          <div>Mengetahui,</div>
          <div style="font-weight:700;">Kepala Sekolah</div>
          <div style="height:44px;"></div>
          <div style="font-weight:700; text-decoration:underline;">${escapeHtml(settings.namaKepalaSekolah)}</div>
          <div style="font-size:8pt; color:#334155;">NIP. ${escapeHtml(settings.nipKepalaSekolah || '-')}</div>
        </td>
        <td style="width:33%; vertical-align:top;">
          <div>${escapeHtml(settings.kotaRaport)}, ${escapeHtml(settings.tanggalRaport)}</div>
          <div style="font-weight:700;">Guru PAI &amp; Budi Pekerti</div>
          <div style="height:44px;"></div>
          <div style="font-weight:700; text-decoration:underline;">${escapeHtml(settings.namaGuruPAI)}</div>
          <div style="font-size:8pt; color:#334155;">NIP. ${escapeHtml(settings.nipGuruPAI || '-')}</div>
        </td>
      </tr>
    </table>
  </div>`;
}

function wrapWordDocumentHtml(title: string, bodyContent: string): string {
  return `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  ${WORD_RAPORT_STYLES}
</head>
<body>
  ${bodyContent}
</body>
</html>`;
}

function triggerWordDownload(filename: string, html: string): void {
  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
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

export function exportRaportToWord(payload: WordExportPayload): void {
  const sectionHtml = buildRaportSectionHtml(payload);
  const html = wrapWordDocumentHtml(
    `Raport PAI - ${payload.student.nama}`,
    sectionHtml
  );
  triggerWordDownload(
    `Raport_PAI_${sanitizeFilename(payload.student.nama)}_Kelas_${payload.kelas}_F4.doc`,
    html
  );
}

export function exportAllRaportToWord(
  payloads: WordExportPayload[],
  kelas: KelasLevel
): void {
  if (payloads.length === 0) return;
  const combinedSections = payloads
    .map((p) => buildRaportSectionHtml(p))
    .join('\n<br clear="all" style="page-break-before:always;" />\n');
  const html = wrapWordDocumentHtml(
    `Raport PAI Semua Siswa Kelas ${kelas}`,
    combinedSections
  );
  triggerWordDownload(
    `Raport_PAI_Semua_Siswa_Kelas_${kelas}_F4.doc`,
    html
  );
}

export interface RekapExportRow {
  student: Student;
  metrics: StudentComputedMetrics;
}

export interface RekapExportPayload {
  settings: SchoolSettings;
  kelas: KelasLevel;
  penilaianMode: PenilaianMode;
  rows: RekapExportRow[];
}

export function exportRekapToWord(payload: RekapExportPayload): void {
  const { settings, kelas, penilaianMode, rows } = payload;

  const tableRowsHtml =
    rows.length === 0
      ? `<tr><td colspan="9" class="cell" style="text-align:center; color:#64748b;">Belum ada data siswa.</td></tr>`
      : rows
          .map(
            ({ student, metrics }, idx) => `
          <tr>
            <td class="cell" style="text-align:center; width:5%;">${idx + 1}</td>
            <td class="cell" style="width:13%;">${escapeHtml(student.nisn)}</td>
            <td class="cell" style="font-weight:600;">${escapeHtml(student.nama)}</td>
            <td class="cell" style="text-align:center; width:6%;">${escapeHtml(student.jenisKelamin)}</td>
            <td class="cell" style="text-align:center; width:11%;">${metrics.achievedCount} / ${metrics.totalTP}</td>
            <td class="cell" style="text-align:center; width:11%; font-weight:600; color:#065f46;">${metrics.percentage}%</td>
            <td class="cell" style="text-align:center; width:10%; font-weight:700;">${metrics.finalScore}</td>
            <td class="cell" style="width:14%;">${escapeHtml(metrics.predikat)}</td>
            <td class="cell" style="width:13%; font-weight:600; color:${metrics.isTuntas ? '#065f46' : '#b91c1c'};">
              ${metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas'}
            </td>
          </tr>
        `
          )
          .join('');

  const html = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>Rekap Nilai PAI Kelas ${kelas}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page Section1 {
      size: 215mm 330mm;
      margin: 12mm 12mm 12mm 12mm;
      mso-header-margin: 5mm;
      mso-footer-margin: 5mm;
      mso-paper-source: 0;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: "Calibri", "Arial", sans-serif;
      font-size: 9.5pt;
      color: #0f172a;
      margin: 0;
      padding: 0;
    }
    table { border-collapse: collapse; width: 100%; }
    .cell {
      border: 1px solid #64748b;
      padding: 5px 6px;
      font-size: 8.5pt;
      line-height: 1.3;
    }
    .th-emerald {
      border: 1px solid #64748b;
      background-color: #065f46;
      color: #ffffff;
      font-weight: 700;
      padding: 6px 6px;
      font-size: 8.5pt;
    }
  </style>
</head>
<body>
  <div class="Section1">
    <table style="border-bottom: 3px double #064e3b; margin-bottom: 10px;">
      <tr>
        <td style="width:54px; padding-bottom:6px; vertical-align:middle;">
          ${
            settings.logoSekolah
              ? `<img src="${settings.logoSekolah}" width="46" height="46" style="width:46px; height:46px; object-fit:contain;" />`
              : `<div style="width:46px; height:46px; border:2px solid #065f46; background:#ecfdf5; text-align:center; line-height:46px; font-weight:700; font-size:12pt; color:#065f46;">PAI</div>`
          }
        </td>
        <td style="text-align:center; padding-bottom:6px; vertical-align:middle;">
          <div style="font-size:8pt; font-weight:700; color:#064e3b; text-transform:uppercase;">
            Rekapitulasi Nilai PAI &amp; Budi Pekerti &middot; CP 020 Tahun 2026
          </div>
          <div style="font-size:13.5pt; font-weight:700; color:#0f172a; margin:2px 0;">
            ${escapeHtml(settings.namaSekolah)}
          </div>
          <div style="font-size:8pt; color:#334155;">
            NPSN: ${escapeHtml(settings.npsn)} &middot; ${escapeHtml(settings.alamat)}
          </div>
        </td>
      </tr>
    </table>

    <div style="text-align:center; font-size:10pt; font-weight:700; text-transform:uppercase; margin-bottom:4px;">
      Daftar Rekap Nilai Kelas ${kelas}
    </div>
    <div style="text-align:center; font-size:8.5pt; color:#475569; margin-bottom:10px;">
      Tahun Ajaran ${escapeHtml(settings.tahunAjaran)} &middot; Semester ${escapeHtml(settings.semester)} &middot; Mode: ${
        penilaianMode === 'checklist' ? 'Checklist TP' : 'Nilai Angka &amp; Sumatif'
      }
    </div>

    <table style="margin-bottom:16px;">
      <thead>
        <tr>
          <th class="th-emerald" style="text-align:center;">No</th>
          <th class="th-emerald" style="text-align:left;">NISN</th>
          <th class="th-emerald" style="text-align:left;">Nama Siswa</th>
          <th class="th-emerald" style="text-align:center;">L/P</th>
          <th class="th-emerald" style="text-align:center;">TP Tercapai</th>
          <th class="th-emerald" style="text-align:center;">Ketercapaian</th>
          <th class="th-emerald" style="text-align:center;">Nilai Akhir</th>
          <th class="th-emerald" style="text-align:left;">Predikat</th>
          <th class="th-emerald" style="text-align:left;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${tableRowsHtml}
      </tbody>
    </table>

    <table style="width:100%; text-align:center; font-size:9pt; margin-top:14px;">
      <tr>
        <td style="width:50%; vertical-align:top;">
          <div>Mengetahui,</div>
          <div style="font-weight:700;">Kepala Sekolah</div>
          <div style="height:48px;"></div>
          <div style="font-weight:700; text-decoration:underline;">${escapeHtml(settings.namaKepalaSekolah)}</div>
          <div style="font-size:8pt; color:#334155;">NIP. ${escapeHtml(settings.nipKepalaSekolah || '-')}</div>
        </td>
        <td style="width:50%; vertical-align:top;">
          <div>${escapeHtml(settings.kotaRaport)}, ${escapeHtml(settings.tanggalRaport)}</div>
          <div style="font-weight:700;">Guru PAI &amp; Budi Pekerti</div>
          <div style="height:48px;"></div>
          <div style="font-weight:700; text-decoration:underline;">${escapeHtml(settings.namaGuruPAI)}</div>
          <div style="font-size:8pt; color:#334155;">NIP. ${escapeHtml(settings.nipGuruPAI || '-')}</div>
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', html], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute(
    'download',
    `Rekap_Nilai_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.doc`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRekapToPDF(payload: RekapExportPayload): void {
  const { settings, kelas, penilaianMode, rows } = payload;
  const pageWidth = 215;
  const pageHeight = 330;
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  let y = 12;

  // Logo Sekolah jika ada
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

  // Kop Sekolah
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(6, 78, 59);
  pdf.text(
    'REKAPITULASI NILAI PAI & BUDI PEKERTI · CP 020 TAHUN 2026',
    pageWidth / 2,
    y + 4,
    { align: 'center' }
  );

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
  pdf.text(`DAFTAR REKAP NILAI KELAS ${kelas}`, pageWidth / 2, y, {
    align: 'center',
  });

  y += 4.5;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(
    `Tahun Ajaran ${settings.tahunAjaran} · Semester ${settings.semester} · Mode: ${
      penilaianMode === 'checklist' ? 'Checklist TP' : 'Nilai Angka & Sumatif'
    }`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );

  y += 6;

  // Definisi kolom total = 191mm
  const cols = [
    { label: 'No', width: 9, align: 'center' as const },
    { label: 'NISN', width: 24, align: 'left' as const },
    { label: 'Nama Siswa', width: 52, align: 'left' as const },
    { label: 'L/P', width: 10, align: 'center' as const },
    { label: 'TP', width: 18, align: 'center' as const },
    { label: 'Capaian', width: 18, align: 'center' as const },
    { label: 'Nilai', width: 14, align: 'center' as const },
    { label: 'Predikat', width: 24, align: 'left' as const },
    { label: 'Status', width: 22, align: 'left' as const },
  ];

  const drawTableHeader = (startY: number): number => {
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

  y = drawTableHeader(y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);

  if (rows.length === 0) {
    pdf.setTextColor(100, 116, 139);
    pdf.rect(marginX, y, contentWidth, 10, 'S');
    pdf.text('Belum ada data siswa terdaftar.', pageWidth / 2, y + 6.5, {
      align: 'center',
    });
    y += 10;
  } else {
    rows.forEach(({ student, metrics }, idx) => {
      const nameLines = pdf.splitTextToSize(student.nama, cols[2].width - 3);
      const rowH = Math.max(7.5, nameLines.length * 4 + 3);

      if (y + rowH > pageHeight - 48) {
        pdf.addPage([pageWidth, pageHeight], 'portrait');
        y = 14;
        y = drawTableHeader(y);
      }

      if (idx % 2 === 1) {
        pdf.setFillColor(248, 250, 252);
        pdf.rect(marginX, y, contentWidth, rowH, 'F');
      }

      const values = [
        String(idx + 1),
        student.nisn,
        nameLines,
        student.jenisKelamin,
        `${metrics.achievedCount}/${metrics.totalTP}`,
        `${metrics.percentage}%`,
        String(metrics.finalScore),
        metrics.predikat,
        metrics.isTuntas ? 'Tuntas' : 'Belum Tuntas',
      ];

      let x = marginX;
      cols.forEach((col, cIdx) => {
        pdf.setDrawColor(148, 163, 184);
        pdf.rect(x, y, col.width, rowH, 'S');

        if (cIdx === 8) {
          pdf.setFont('helvetica', 'bold');
          if (metrics.isTuntas) {
            pdf.setTextColor(6, 95, 70);
          } else {
            pdf.setTextColor(185, 28, 28);
          }
        } else if (cIdx === 6) {
          pdf.setFont('helvetica', 'bold');
          pdf.setTextColor(15, 23, 42);
        } else {
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(15, 23, 42);
        }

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

  // Pengesahan Kepala Sekolah & Guru PAI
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

  pdf.save(
    `Rekap_Nilai_PAI_Kelas_${kelas}_${sanitizeFilename(settings.semester)}_F4.pdf`
  );
}
