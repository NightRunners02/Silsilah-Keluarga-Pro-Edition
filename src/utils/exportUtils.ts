import type { jsPDF } from 'jspdf';
import type { FamilyMarriage, FamilyMember, MemberKinship } from '../types/family';
import {
  calculateAge,
  formatDateId,
  genderLabel,
  marriageStatusLabel,
} from './formatters';
import {
  getGenerationLabel,
  getMemberMaritalStatusKey,
  type KinshipGraph,
} from './kinship';

const PDF_COLORS = {
  forest: [27, 59, 43] as const,
  bronze: [122, 92, 67] as const,
  ink: [26, 36, 30] as const,
  muted: [88, 102, 94] as const,
  paper: [248, 246, 241] as const,
  border: [216, 209, 196] as const,
  white: [255, 255, 255] as const,
  emeraldSoft: [236, 245, 240] as const,
  amberSoft: [251, 244, 232] as const,
};

const BRAND_TITLE = 'SILSILAH KELUARGA · PUSTAKA NASAB & POHON KELUARGA';

function pdfSafeText(value: string | null | undefined): string {
  if (!value) return '-';
  return value
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '\u00B7')
    .replace(/[^\x20-\xFF\n]/g, '')
    .trim() || '-';
}

function generateDocNumber(code: 'TREE' | 'PROF' | 'DIR' | 'MAR'): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const seq = String(Math.floor(1000 + (now.getTime() % 9000)));
  return `DOC-SK-${code}-${y}${m}${d}-${seq}`;
}

function formatPrintDate(): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
}

interface OfficialHeaderConfig {
  categoryLabel: string;
  docTitle: string;
  familyName: string;
  docNumber: string;
  printDate: string;
  margin?: number;
}

function drawOfficialHeader(pdf: jsPDF, cfg: OfficialHeaderConfig): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = cfg.margin ?? 40;
  const contentWidth = pageWidth - margin * 2;

  // Top formal double bar
  pdf.setFillColor(...PDF_COLORS.forest);
  pdf.rect(margin, 24, contentWidth, 3.5, 'F');
  pdf.setFillColor(...PDF_COLORS.bronze);
  pdf.rect(margin, 29.5, contentWidth, 1, 'F');

  const metaBoxW = 166;
  const titleMaxW = contentWidth - metaBoxW - 14;

  // Brand kicker
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...PDF_COLORS.bronze);
  pdf.text(pdfSafeText(BRAND_TITLE), margin, 44);

  // Document title
  pdf.setFont('times', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(...PDF_COLORS.forest);
  const titleLines = pdf.splitTextToSize(pdfSafeText(cfg.docTitle), titleMaxW);
  pdf.text(titleLines, margin, 62);

  const afterTitleY = 62 + (titleLines.length - 1) * 18;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...PDF_COLORS.muted);
  pdf.text(
    pdfSafeText(`${cfg.categoryLabel} · ${cfg.familyName}`),
    margin,
    afterTitleY + 15
  );

  // Right metadata box
  const metaBoxX = pageWidth - margin - metaBoxW;
  const metaBoxY = 38;
  const metaBoxH = 44;
  pdf.setFillColor(...PDF_COLORS.paper);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.7);
  pdf.roundedRect(metaBoxX, metaBoxY, metaBoxW, metaBoxH, 3, 3, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(...PDF_COLORS.muted);
  pdf.text('NOMOR DOKUMEN', metaBoxX + 9, metaBoxY + 13);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...PDF_COLORS.ink);
  pdf.text(pdfSafeText(cfg.docNumber), metaBoxX + 9, metaBoxY + 23);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(...PDF_COLORS.muted);
  pdf.text(pdfSafeText(`Dicetak: ${cfg.printDate}`), metaBoxX + 9, metaBoxY + 36);

  const headerBottomY = Math.max(afterTitleY + 26, metaBoxY + metaBoxH + 10);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.8);
  pdf.line(margin, headerBottomY, pageWidth - margin, headerBottomY);

  return headerBottomY + 16;
}

function drawContinuationHeader(
  pdf: jsPDF,
  docTitle: string,
  familyName: string,
  docNumber: string,
  margin = 40
): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(...PDF_COLORS.forest);
  pdf.rect(margin, 24, pageWidth - margin * 2, 2, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...PDF_COLORS.forest);
  pdf.text(pdfSafeText(`${docTitle} - ${familyName}`), margin, 40);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(...PDF_COLORS.muted);
  pdf.text(pdfSafeText(docNumber), pageWidth - margin, 40, { align: 'right' });

  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.6);
  pdf.line(margin, 47, pageWidth - margin, 47);

  return 64;
}

function finalizePdfFooters(
  pdf: jsPDF,
  docNumber: string,
  familyName: string,
  margin = 40
): void {
  const totalPages = pdf.getNumberOfPages();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const footerLineY = pageHeight - 36;

  for (let i = 1; i <= totalPages; i += 1) {
    pdf.setPage(i);
    pdf.setDrawColor(...PDF_COLORS.border);
    pdf.setLineWidth(0.7);
    pdf.line(margin, footerLineY, pageWidth - margin, footerLineY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(...PDF_COLORS.muted);
    pdf.text(
      pdfSafeText(
        `Silsilah Keluarga · ${familyName} | Ref: ${docNumber}`
      ),
      margin,
      footerLineY + 13
    );

    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...PDF_COLORS.forest);
    pdf.text(
      `Halaman ${i} dari ${totalPages}`,
      pageWidth - margin,
      footerLineY + 13,
      { align: 'right' }
    );
  }
}

function drawSectionHeading(
  pdf: jsPDF,
  title: string,
  y: number,
  margin = 40
): number {
  const pageWidth = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(...PDF_COLORS.forest);
  pdf.rect(margin, y - 9, 3, 12, 'F');

  pdf.setFont('times', 'bold');
  pdf.setFontSize(12);
  pdf.setTextColor(...PDF_COLORS.forest);
  pdf.text(pdfSafeText(title), margin + 9, y);

  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.5);
  pdf.line(margin, y + 5, pageWidth - margin, y + 5);

  return y + 18;
}

interface TableColumn<T> {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  getValue: (row: T, index: number) => string;
}

function drawStructuredTable<T>(
  pdf: jsPDF,
  rows: T[],
  columns: TableColumn<T>[],
  startY: number,
  options: {
    margin: number;
    docTitle: string;
    familyName: string;
    docNumber: string;
    fontSize?: number;
    rowPadY?: number;
  }
): number {
  const { margin, docTitle, familyName, docNumber, fontSize = 8.5, rowPadY = 6 } = options;
  const pageHeight = pdf.internal.pageSize.getHeight();
  const bottomLimit = pageHeight - 52;
  const totalWidth = columns.reduce((s, c) => s + c.width, 0);
  const lineH = fontSize + 3.5;

  const drawHeaderRow = (yPos: number): number => {
    const hdrH = 22;
    pdf.setFillColor(...PDF_COLORS.forest);
    pdf.rect(margin, yPos, totalWidth, hdrH, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(fontSize - 0.5);
    pdf.setTextColor(...PDF_COLORS.white);

    let x = margin;
    for (const col of columns) {
      const textX =
        col.align === 'center'
          ? x + col.width / 2
          : col.align === 'right'
          ? x + col.width - 6
          : x + 6;
      pdf.text(pdfSafeText(col.header), textX, yPos + 14, {
        align: col.align || 'left',
      });
      x += col.width;
    }
    return yPos + hdrH;
  };

  let y = drawHeaderRow(startY);

  rows.forEach((row, idx) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(fontSize);

    const cellLines = columns.map((col) =>
      pdf.splitTextToSize(pdfSafeText(col.getValue(row, idx)), Math.max(12, col.width - 12))
    );
    const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
    const rowH = maxLines * lineH + rowPadY * 2;

    if (y + rowH > bottomLimit) {
      pdf.addPage();
      y = drawContinuationHeader(pdf, docTitle, familyName, docNumber, margin);
      y = drawHeaderRow(y);
    }

    if (idx % 2 === 1) {
      pdf.setFillColor(...PDF_COLORS.paper);
      pdf.rect(margin, y, totalWidth, rowH, 'F');
    } else {
      pdf.setFillColor(...PDF_COLORS.white);
      pdf.rect(margin, y, totalWidth, rowH, 'F');
    }

    pdf.setDrawColor(...PDF_COLORS.border);
    pdf.setLineWidth(0.5);
    pdf.rect(margin, y, totalWidth, rowH, 'S');

    let x = margin;
    columns.forEach((col, cIdx) => {
      if (cIdx > 0) {
        pdf.line(x, y, x, y + rowH);
      }
      pdf.setFont('helvetica', cIdx === 1 ? 'bold' : 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(...PDF_COLORS.ink);

      const textX =
        col.align === 'center'
          ? x + col.width / 2
          : col.align === 'right'
          ? x + col.width - 6
          : x + 6;
      pdf.text(cellLines[cIdx], textX, y + rowPadY + fontSize, {
        align: col.align || 'left',
      });
      x += col.width;
    });

    y += rowH;
  });

  return y + 12;
}

// ============================================================================
// 1. EKSPOR TREE PNG & PDF RESMI
// ============================================================================

async function renderTreeToPngDataUrl(element: HTMLElement): Promise<string> {
  const { toPng } = await import('html-to-image');
  // Pastikan ekspor tetap terang dan bersih untuk cetak meski UI sedang mode gelap
  const htmlEl = document.documentElement;
  const wasDark = htmlEl.classList.contains('dark');
  if (wasDark) {
    htmlEl.classList.remove('dark');
    await new Promise((r) => setTimeout(r, 80));
  }
  try {
    return await toPng(element, {
      backgroundColor: '#F8F6F1',
      pixelRatio: 2,
      skipFonts: true,
      cacheBust: true,
      filter: (node) => {
        if (node instanceof HTMLElement) {
          return (
            !node.classList.contains('react-flow__controls') &&
            !node.classList.contains('no-export')
          );
        }
        return true;
      },
    });
  } finally {
    if (wasDark) {
      htmlEl.classList.add('dark');
    }
  }
}

export async function exportTreeToPng(
  element: HTMLElement,
  filename = 'silsilah-keluarga.png'
): Promise<void> {
  const dataUrl = await renderTreeToPngDataUrl(element);

  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

export interface ExportTreePdfOptions {
  familyName?: string;
  headName?: string | null;
  totalMembers?: number;
  totalGenerations?: number;
  filename?: string;
}

export async function exportTreeToPdf(
  element: HTMLElement,
  familyNameOrOptions: string | ExportTreePdfOptions = 'Silsilah Keluarga',
  legacyFilename = 'silsilah-keluarga.pdf'
): Promise<void> {
  const opts: ExportTreePdfOptions =
    typeof familyNameOrOptions === 'string'
      ? { familyName: familyNameOrOptions, filename: legacyFilename }
      : familyNameOrOptions;

  const familyName = opts.familyName || 'Silsilah Keluarga Besar';
  const filename = opts.filename || 'silsilah-keluarga.pdf';
  const docNumber = generateDocNumber('TREE');
  const printDate = formatPrintDate();

  const [{ jsPDF }, dataUrl] = await Promise.all([
    import('jspdf'),
    renderTreeToPngDataUrl(element),
  ]);

  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Gagal merender gambar pohon keluarga ke PDF.'));
  });

  const orientation = img.width >= img.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 32;
  const contentWidth = pageWidth - margin * 2;

  let y = drawOfficialHeader(pdf, {
    categoryLabel: 'Bagan Pohon Silsilah Resmi',
    docTitle: 'Bagan Pohon Keluarga Lintas Generasi',
    familyName,
    docNumber,
    printDate,
    margin,
  });

  // Strip Ringkasan Informasi Keluarga
  const stripH = 26;
  pdf.setFillColor(...PDF_COLORS.paper);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.7);
  pdf.roundedRect(margin, y, contentWidth, stripH, 3, 3, 'FD');

  const metaParts: string[] = [
    `Keluarga: ${familyName}`,
    opts.headName ? `Kepala Keluarga: ${opts.headName}` : 'Kepala Keluarga: Belum Ditetapkan',
  ];
  if (typeof opts.totalMembers === 'number') {
    metaParts.push(`Total Anggota: ${opts.totalMembers} jiwa`);
  }
  if (typeof opts.totalGenerations === 'number') {
    metaParts.push(`Rentang Generasi: ${opts.totalGenerations} tingkat`);
  }
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...PDF_COLORS.ink);
  pdf.text(pdfSafeText(metaParts.join('   |   ')), margin + 10, y + 16);
  y += stripH + 10;

  // Frame bagan visual
  const legendH = 24;
  const footerReserve = 46;
  const availH = pageHeight - y - legendH - footerReserve - 10;
  const availW = contentWidth;

  pdf.setFillColor(248, 246, 241);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.9);
  pdf.roundedRect(margin, y, availW, availH, 4, 4, 'FD');

  const innerPad = 8;
  const imgAvailW = availW - innerPad * 2;
  const imgAvailH = availH - innerPad * 2;
  const scale = Math.min(imgAvailW / img.width, imgAvailH / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  pdf.addImage(
    dataUrl,
    'PNG',
    margin + innerPad + (imgAvailW - drawW) / 2,
    y + innerPad + (imgAvailH - drawH) / 2,
    drawW,
    drawH
  );

  // Legenda ringkas di bawah bagan
  const legY = y + availH + 8;
  pdf.setFillColor(...PDF_COLORS.white);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.roundedRect(margin, legY, contentWidth, legendH, 3, 3, 'FD');

  const legendItems: Array<{ color: readonly [number, number, number]; label: string }> = [
    { color: PDF_COLORS.forest, label: 'Laki-laki' },
    { color: PDF_COLORS.bronze, label: 'Perempuan' },
    { color: [176, 122, 34], label: 'Kepala Keluarga' },
    { color: [115, 110, 100], label: 'Almarhum / Wafat' },
    { color: [166, 131, 100], label: 'Garis Pasangan / Pernikahan' },
  ];

  let lx = margin + 12;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  for (const item of legendItems) {
    pdf.setFillColor(...item.color);
    pdf.rect(lx, legY + 8, 8, 8, 'F');
    pdf.setTextColor(...PDF_COLORS.ink);
    pdf.text(pdfSafeText(item.label), lx + 12, legY + 14.5);
    lx += pdf.getTextWidth(item.label) + 30;
  }

  finalizePdfFooters(pdf, docNumber, familyName, margin);
  pdf.save(filename);
}

// ============================================================================
// 2. EKSPOR PROFIL LENGKAP ANGGOTA PDF RESMI
// ============================================================================

export interface ExportMemberPdfOptions {
  familyName?: string;
  headMemberId?: string | null;
}

export async function exportMemberProfileToPdf(
  kinship: MemberKinship,
  options: ExportMemberPdfOptions = {}
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { member } = kinship;
  const familyName = options.familyName || 'Silsilah Keluarga Besar';
  const isFamilyHead = Boolean(options.headMemberId && options.headMemberId === member.id);
  const docNumber = generateDocNumber('PROF');
  const printDate = formatPrintDate();

  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 40;
  const contentWidth = pageWidth - margin * 2;
  const bottomLimit = pageHeight - 54;

  let y = drawOfficialHeader(pdf, {
    categoryLabel: 'Dokumen Profil & Catatan Nasab',
    docTitle: 'Profil Lengkap Anggota Keluarga',
    familyName,
    docNumber,
    printDate,
    margin,
  });

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      pdf.addPage();
      y = drawContinuationHeader(
        pdf,
        `Profil Anggota: ${member.full_name}`,
        familyName,
        docNumber,
        margin
      );
    }
  };

  // Identitas Subjek Banner
  const maritalState =
    kinship.spouses.length === 0
      ? 'Belum Menikah'
      : kinship.spouses.some((s) => s.marriage?.marriage_status === 'married')
      ? 'Menikah'
      : kinship.spouses[0]?.marriage
      ? marriageStatusLabel(kinship.spouses[0].marriage.marriage_status)
      : 'Pasangan Tercatat';

  const bannerH = 66;
  pdf.setFillColor(...PDF_COLORS.paper);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.8);
  pdf.roundedRect(margin, y, contentWidth, bannerH, 4, 4, 'FD');

  // Accent bar kiri
  pdf.setFillColor(...PDF_COLORS.forest);
  pdf.rect(margin, y, 5, bannerH, 'F');

  pdf.setFont('times', 'bold');
  pdf.setFontSize(17);
  pdf.setTextColor(...PDF_COLORS.forest);
  pdf.text(pdfSafeText(member.full_name), margin + 16, y + 24);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9.5);
  pdf.setTextColor(...PDF_COLORS.bronze);
  const subtitleParts = [
    member.nickname ? `Panggilan: "${member.nickname}"` : null,
    kinship.generationLabel,
    genderLabel(member.gender),
    isFamilyHead ? 'Kepala Keluarga' : null,
  ].filter(Boolean);
  pdf.text(pdfSafeText(subtitleParts.join(' · ')), margin + 16, y + 40);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(...PDF_COLORS.ink);
  pdf.text(
    pdfSafeText(
      `Status Kehidupan: ${member.is_alive ? 'Masih Hidup' : 'Telah Meninggal'}   |   Status Pernikahan: ${maritalState}`
    ),
    margin + 16,
    y + 55
  );

  y += bannerH + 20;

  // Bagian A: Identitas Pribadi (Tabel 2-Kolom Terstruktur)
  ensureSpace(120);
  y = drawSectionHeading(pdf, 'A. Identitas Pribadi & Kontak', y, margin);

  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);
  const identityRows: Array<{ label: string; value: string }> = [
    { label: 'Nama Lengkap', value: member.full_name },
    { label: 'Nama Panggilan', value: member.nickname || '-' },
    { label: 'Jenis Kelamin', value: genderLabel(member.gender) },
    {
      label: 'Tempat & Tanggal Lahir',
      value: `${member.birth_place || '-'}, ${formatDateId(member.birth_date)}`,
    },
    { label: 'Usia', value: age !== null ? `${age} tahun` : '-' },
    {
      label: 'Status Kehidupan',
      value: member.is_alive ? 'Masih Hidup' : 'Telah Meninggal (Almarhum/Almarhumah)',
    },
  ];
  if (!member.is_alive) {
    identityRows.push({
      label: 'Tempat & Tanggal Wafat',
      value: `${member.death_place || '-'}, ${formatDateId(member.death_date)}`,
    });
  }
  identityRows.push(
    { label: 'Status Pernikahan', value: maritalState },
    { label: 'Pekerjaan', value: member.occupation || '-' },
    { label: 'Pendidikan', value: member.education || '-' },
    { label: 'Agama', value: member.religion || '-' },
    { label: 'Domisili / Alamat', value: member.address || '-' },
    {
      label: 'Kontak (Telepon / Email)',
      value: [member.phone, member.email].filter(Boolean).join(' · ') || '-',
    }
  );

  y = drawStructuredTable(
    pdf,
    identityRows,
    [
      { header: 'Atribut Identitas', width: 170, getValue: (r) => r.label },
      { header: 'Keterangan Resmi', width: contentWidth - 170, getValue: (r) => r.value },
    ],
    y,
    {
      margin,
      docTitle: `Profil Anggota: ${member.full_name}`,
      familyName,
      docNumber,
      fontSize: 8.5,
      rowPadY: 5,
    }
  );

  // Bagian B: Riwayat Pernikahan & Pasangan
  ensureSpace(90);
  y = drawSectionHeading(pdf, 'B. Riwayat Pernikahan & Pasangan', y, margin);

  if (kinship.spouses.length === 0) {
    pdf.setFillColor(...PDF_COLORS.paper);
    pdf.setDrawColor(...PDF_COLORS.border);
    pdf.roundedRect(margin, y, contentWidth, 26, 3, 3, 'FD');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8.5);
    pdf.setTextColor(...PDF_COLORS.muted);
    pdf.text('Belum ada pasangan atau pernikahan yang tercatat.', margin + 10, y + 16);
    y += 38;
  } else {
    y = drawStructuredTable(
      pdf,
      kinship.spouses,
      [
        { header: 'No', width: 32, align: 'center', getValue: (_, i) => String(i + 1) },
        { header: 'Nama Pasangan', width: 155, getValue: (s) => s.member.full_name },
        {
          header: 'Status',
          width: 95,
          getValue: (s) =>
            s.marriage
              ? marriageStatusLabel(s.marriage.marriage_status)
              : 'Pasangan Tercatat',
        },
        {
          header: 'Tanggal Nikah',
          width: 100,
          getValue: (s) => (s.marriage?.marriage_date ? formatDateId(s.marriage.marriage_date) : '-'),
        },
        {
          header: 'Catatan',
          width: contentWidth - 382,
          getValue: (s) =>
            s.marriage?.divorce_date
              ? `Pisah/Cerai: ${formatDateId(s.marriage.divorce_date)}${
                  s.marriage.notes ? ` · ${s.marriage.notes}` : ''
                }`
              : s.marriage?.notes || '-',
        },
      ],
      y,
      {
        margin,
        docTitle: `Profil Anggota: ${member.full_name}`,
        familyName,
        docNumber,
        fontSize: 8.5,
        rowPadY: 5,
      }
    );
  }

  // Bagian C: Hubungan Kekerabatan & Garis Nasab
  ensureSpace(110);
  y = drawSectionHeading(pdf, 'C. Hubungan Kekerabatan & Garis Keturunan', y, margin);

  const kinshipRows: Array<{ label: string; value: string }> = [
    { label: 'Ayah Biologis', value: kinship.father?.full_name || '-' },
    { label: 'Ibu Biologis', value: kinship.mother?.full_name || '-' },
    {
      label: `Saudara Kandung (${kinship.siblings.length})`,
      value: kinship.siblings.map((s) => s.full_name).join(', ') || '-',
    },
    {
      label: `Anak (${kinship.children.length})`,
      value: kinship.children.map((c) => c.full_name).join(', ') || '-',
    },
    {
      label: 'Kakek & Nenek',
      value:
        [
          ...kinship.paternalGrandparents.map(
            (g) => `${g.full_name} (${g.gender === 'female' ? 'Nenek' : 'Kakek'} Pihak Ayah)`
          ),
          ...kinship.maternalGrandparents.map(
            (g) => `${g.full_name} (${g.gender === 'female' ? 'Nenek' : 'Kakek'} Pihak Ibu)`
          ),
        ].join(', ') ||
        kinship.grandparents.map((g) => g.full_name).join(', ') ||
        '-',
    },
    {
      label: 'Paman & Bibi',
      value:
        [...kinship.paternalUnclesAunts, ...kinship.maternalUnclesAunts]
          .map((u) => `${u.member.full_name} (${u.label})`)
          .join(', ') || '-',
    },
    {
      label: 'Sepupu & Keponakan',
      value:
        [...kinship.paternalCousins, ...kinship.maternalCousins, ...kinship.nephewsNieces]
          .map((x) => `${x.member.full_name} (${x.label})`)
          .join(', ') || '-',
    },
    {
      label: 'Cucu, Cicit & Piut',
      value:
        [
          ...kinship.grandchildren.map((g) => `${g.full_name} (Cucu)`),
          ...kinship.greatGrandchildren.map((g) => `${g.full_name} (Cicit)`),
          ...kinship.fourthGenDescendants.map((g) => `${g.full_name} (Piut)`),
        ].join(', ') || '-',
    },
    {
      label: 'Pernikahan & Keluarga Tiri',
      value:
        [...kinship.inLaws, ...kinship.stepRelations]
          .map((x) => `${x.member.full_name} (${x.label})`)
          .join(', ') || '-',
    },
    {
      label: 'Wali & Pengasuhan',
      value:
        [...kinship.guardianRelations, ...kinship.caregivingRelations]
          .map((x) => `${x.member.full_name} (${x.label})`)
          .join(', ') || '-',
    },
  ];

  y = drawStructuredTable(
    pdf,
    kinshipRows,
    [
      { header: 'Hubungan Keluarga', width: 170, getValue: (r) => r.label },
      { header: 'Daftar Anggota Terkait', width: contentWidth - 170, getValue: (r) => r.value },
    ],
    y,
    {
      margin,
      docTitle: `Profil Anggota: ${member.full_name}`,
      familyName,
      docNumber,
      fontSize: 8.5,
      rowPadY: 5,
    }
  );

  // Bagian D: Biografi, Cerita Kehidupan, Prestasi & Catatan
  const narrativeBlocks: Array<{ title: string; body: string }> = [
    { title: 'Biografi Singkat', body: member.biography || '' },
    { title: 'Cerita Kehidupan', body: member.life_story || '' },
    { title: 'Prestasi & Pencapaian', body: member.achievements || '' },
    { title: 'Catatan Keluarga', body: member.notes || '' },
  ].filter((b) => Boolean(b.body.trim()));

  if (narrativeBlocks.length > 0) {
    ensureSpace(80);
    y = drawSectionHeading(pdf, 'D. Riwayat Hidup, Prestasi & Catatan Keluarga', y, margin);

    for (const block of narrativeBlocks) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      const lines = pdf.splitTextToSize(pdfSafeText(block.body), contentWidth - 20);
      const blockH = lines.length * 13 + 28;
      ensureSpace(Math.min(blockH, 120));

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(...PDF_COLORS.bronze);
      pdf.text(pdfSafeText(block.title), margin, y);
      y += 14;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(...PDF_COLORS.ink);

      for (const ln of lines) {
        ensureSpace(18);
        pdf.text(ln, margin + 6, y);
        y += 13;
      }
      y += 10;
    }
  }

  finalizePdfFooters(pdf, docNumber, familyName, margin);
  pdf.save(`profil-${member.full_name.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

// ============================================================================
// 3. EKSPOR DIREKTORI ANGGOTA KELUARGA PDF RESMI (LANDSCAPE A4)
// ============================================================================

export interface ExportDirectoryPdfOptions {
  familyName?: string;
  headName?: string | null;
  headMemberId?: string | null;
  customLabels?: Record<string, string>;
  filename?: string;
}

export async function exportDirectoryToPdf(
  members: FamilyMember[],
  graph: KinshipGraph,
  options: ExportDirectoryPdfOptions = {}
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const familyName = options.familyName || 'Silsilah Keluarga Besar';
  const filename =
    options.filename ||
    `direktori-${familyName.toLowerCase().replace(/\s+/g, '-')}.pdf`;
  const docNumber = generateDocNumber('DIR');
  const printDate = formatPrintDate();

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;

  let y = drawOfficialHeader(pdf, {
    categoryLabel: 'Buku Induk & Direktori Anggota',
    docTitle: 'Daftar Resmi Anggota & Status Keluarga',
    familyName,
    docNumber,
    printDate,
    margin,
  });

  const aliveCount = members.filter((m) => m.is_alive).length;
  const deceasedCount = members.length - aliveCount;

  // Summary strip
  pdf.setFillColor(...PDF_COLORS.paper);
  pdf.setDrawColor(...PDF_COLORS.border);
  pdf.setLineWidth(0.7);
  pdf.roundedRect(margin, y, contentWidth, 24, 3, 3, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(...PDF_COLORS.ink);
  pdf.text(
    pdfSafeText(
      `Total Tercatat: ${members.length} anggota   |   Masih Hidup: ${aliveCount}   |   Telah Meninggal: ${deceasedCount}${
        options.headName ? `   |   Kepala Keluarga: ${options.headName}` : ''
      }`
    ),
    margin + 10,
    y + 15
  );
  y += 34;

  // Total width = 774 pt (A4 landscape 842 - 68)
  const columns: TableColumn<FamilyMember>[] = [
    { header: 'No', width: 28, align: 'center', getValue: (_, idx) => String(idx + 1) },
    {
      header: 'Nama Lengkap & Panggilan',
      width: 175,
      getValue: (m) => {
        const isHead = options.headMemberId === m.id;
        const headTag = isHead ? ' [Kepala Keluarga]' : '';
        return m.nickname ? `${m.full_name}${headTag}\n(${m.nickname})` : `${m.full_name}${headTag}`;
      },
    },
    { header: 'Gender', width: 64, getValue: (m) => genderLabel(m.gender) },
    {
      header: 'Generasi',
      width: 112,
      getValue: (m) => getGenerationLabel(graph.generations.get(m.id), options.customLabels),
    },
    {
      header: 'Kelahiran & Usia',
      width: 115,
      getValue: (m) => {
        const age = calculateAge(m.birth_date, m.death_date, m.is_alive);
        const dt = formatDateId(m.birth_date);
        return age !== null ? `${dt}\n(${age} tahun)` : dt;
      },
    },
    {
      header: 'Status Hidup',
      width: 82,
      getValue: (m) => (m.is_alive ? 'Masih Hidup' : 'Meninggal'),
    },
    {
      header: 'Status Pernikahan',
      width: 92,
      getValue: (m) => marriageStatusLabel(getMemberMaritalStatusKey(m.id, graph)),
    },
    {
      header: 'Pasangan Tercatat',
      width: contentWidth - 668,
      getValue: (m) => {
        const spNames = Array.from(graph.spousesOf.get(m.id) || [])
          .map((sid) => graph.membersMap.get(sid)?.full_name)
          .filter(Boolean);
        return spNames.join(', ') || '-';
      },
    },
  ];

  drawStructuredTable(pdf, members, columns, y, {
    margin,
    docTitle: 'Daftar Resmi Anggota Keluarga',
    familyName,
    docNumber,
    fontSize: 8,
    rowPadY: 5,
  });

  finalizePdfFooters(pdf, docNumber, familyName, margin);
  pdf.save(filename);
}

// ============================================================================
// 4. EKSPOR DAFTAR PERNIKAHAN & PASANGAN PDF RESMI
// ============================================================================

export async function exportMarriagesToPdf(
  marriages: FamilyMarriage[],
  graph: KinshipGraph,
  options: { familyName?: string; headName?: string | null } = {}
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const familyName = options.familyName || 'Silsilah Keluarga Besar';
  const docNumber = generateDocNumber('MAR');
  const printDate = formatPrintDate();

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;

  let y = drawOfficialHeader(pdf, {
    categoryLabel: 'Buku Catatan Pernikahan & Pasangan',
    docTitle: 'Daftar Pernikahan & Keterkaitan Pasangan',
    familyName,
    docNumber,
    printDate,
    margin,
  });

  const resolveSpouseOrder = (m: FamilyMarriage) => {
    const p1 = graph.membersMap.get(m.person_one_id);
    const p2 = graph.membersMap.get(m.person_two_id);
    if (p1?.gender === 'female' && p2?.gender === 'male') {
      return { left: p2, right: p1 };
    }
    return { left: p1, right: p2 };
  };

  const columns: TableColumn<FamilyMarriage>[] = [
    { header: 'No', width: 28, align: 'center', getValue: (_, idx) => String(idx + 1) },
    {
      header: 'Suami / Pasangan 1',
      width: 170,
      getValue: (m) => resolveSpouseOrder(m).left?.full_name || 'Anggota Dihapus',
    },
    {
      header: 'Istri / Pasangan 2',
      width: 170,
      getValue: (m) => resolveSpouseOrder(m).right?.full_name || 'Anggota Dihapus',
    },
    {
      header: 'Status',
      width: 90,
      getValue: (m) => marriageStatusLabel(m.marriage_status),
    },
    {
      header: 'Tanggal Nikah',
      width: 105,
      getValue: (m) => formatDateId(m.marriage_date),
    },
    {
      header: 'Tanggal Cerai/Pisah',
      width: 105,
      getValue: (m) => formatDateId(m.divorce_date),
    },
    {
      header: 'Catatan',
      width: contentWidth - 668,
      getValue: (m) => m.notes || '-',
    },
  ];

  drawStructuredTable(pdf, marriages, columns, y, {
    margin,
    docTitle: 'Daftar Pernikahan Keluarga',
    familyName,
    docNumber,
    fontSize: 8.5,
    rowPadY: 5,
  });

  finalizePdfFooters(pdf, docNumber, familyName, margin);
  pdf.save(`pernikahan-${familyName.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}

// ============================================================================
// 5. EKSPOR SPREADSHEET (EXCEL / CSV)
// ============================================================================

export async function exportMembersToSpreadsheet(
  members: FamilyMember[],
  graph: KinshipGraph,
  customLabels?: Record<string, string>,
  format: 'xlsx' | 'csv' = 'xlsx',
  filenamePrefix = 'data-anggota-keluarga'
): Promise<void> {
  const XLSX = await import('xlsx');
  const rows = members.map((m, idx) => {
    const gen = graph.generations.get(m.id);
    const age = calculateAge(m.birth_date, m.death_date, m.is_alive);
    return {
      No: idx + 1,
      'Nama Lengkap': m.full_name,
      'Nama Panggilan': m.nickname || '',
      'Jenis Kelamin': genderLabel(m.gender),
      Generasi: getGenerationLabel(gen, customLabels),
      'Tempat Lahir': m.birth_place || '',
      'Tanggal Lahir': m.birth_date || '',
      Usia: age !== null ? `${age} tahun` : '',
      'Status Kehidupan': m.is_alive ? 'Masih Hidup' : 'Telah Meninggal',
      'Status Pernikahan': marriageStatusLabel(getMemberMaritalStatusKey(m.id, graph)),
      'Tanggal Meninggal': m.death_date || '',
      'Tempat Meninggal': m.death_place || '',
      Pekerjaan: m.occupation || '',
      Pendidikan: m.education || '',
      Agama: m.religion || '',
      Domisili: m.address || '',
      Telepon: m.phone || '',
      Email: m.email || '',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Anggota Keluarga');

  if (format === 'csv') {
    XLSX.writeFile(workbook, `${filenamePrefix}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(workbook, `${filenamePrefix}.xlsx`, { bookType: 'xlsx' });
  }
}

export async function exportLineageListToExcel(
  title: string,
  subject: FamilyMember,
  list: FamilyMember[],
  graph: KinshipGraph,
  customLabels?: Record<string, string>,
  filename = 'daftar-nasab.xlsx'
): Promise<void> {
  const XLSX = await import('xlsx');
  const rows = list.map((m, idx) => ({
    No: idx + 1,
    'Anggota Terkait': subject.full_name,
    Kategori: title,
    'Nama Lengkap': m.full_name,
    'Nama Panggilan': m.nickname || '',
    'Jenis Kelamin': genderLabel(m.gender),
    Generasi: getGenerationLabel(graph.generations.get(m.id), customLabels),
    'Tanggal Lahir': m.birth_date || '',
    'Status Kehidupan': m.is_alive ? 'Masih Hidup' : 'Telah Meninggal',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, title.slice(0, 31));
  XLSX.writeFile(wb, filename, { bookType: 'xlsx' });
}
