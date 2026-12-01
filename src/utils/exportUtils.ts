import type { FamilyMember, MemberKinship } from '../types/family';
import { calculateAge, formatDateId, genderLabel } from './formatters';
import { getGenerationLabel, type KinshipGraph } from './kinship';

async function renderTreeToPngDataUrl(element: HTMLElement): Promise<string> {
  const { toPng } = await import('html-to-image');
  return toPng(element, {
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

export async function exportTreeToPdf(
  element: HTMLElement,
  familyName = 'Silsilah Keluarga',
  filename = 'silsilah-keluarga.pdf'
): Promise<void> {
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
  const margin = 28;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(27, 59, 43);
  pdf.text(familyName, margin, margin + 4);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(90, 102, 95);
  pdf.text(`Diekspor pada ${new Date().toLocaleDateString('id-ID')}`, margin, margin + 18);

  const availW = pageWidth - margin * 2;
  const availH = pageHeight - margin * 2 - 28;
  const scale = Math.min(availW / img.width, availH / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;

  pdf.addImage(dataUrl, 'PNG', margin + (availW - drawW) / 2, margin + 28, drawW, drawH);
  pdf.save(filename);
}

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

export async function exportMemberProfileToPdf(kinship: MemberKinship): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { member } = kinship;
  const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 42;
  let y = 50;

  const line = (label: string, value: string) => {
    if (y > 760) {
      pdf.addPage();
      y = 50;
    }
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(82, 96, 88);
    pdf.text(label, margin, y);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(26, 36, 30);
    const wrapped = pdf.splitTextToSize(value || '—', 350);
    pdf.text(wrapped, margin + 150, y);
    y += Math.max(18, wrapped.length * 14);
  };

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(27, 59, 43);
  pdf.text(member.full_name, margin, y);
  y += 20;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(122, 92, 67);
  pdf.text(
    `${kinship.generationLabel} · ${genderLabel(member.gender)} · ${
      member.is_alive ? 'Masih Hidup' : 'Almarhum/Almarhumah'
    }`,
    margin,
    y
  );
  y += 24;

  const age = calculateAge(member.birth_date, member.death_date, member.is_alive);
  line('Nama Panggilan', member.nickname || '—');
  line('Tempat, Tanggal Lahir', `${member.birth_place || '—'}, ${formatDateId(member.birth_date)}`);
  line('Usia', age !== null ? `${age} tahun` : '—');
  if (!member.is_alive) {
    line(
      'Wafat',
      `${member.death_place || '—'}, ${formatDateId(member.death_date)}`
    );
  }
  line('Ayah', kinship.father?.full_name || '—');
  line('Ibu', kinship.mother?.full_name || '—');
  line('Pasangan', kinship.spouses.map((s) => s.member.full_name).join(', ') || '—');
  line('Anak', kinship.children.map((c) => c.full_name).join(', ') || '—');
  line('Saudara Kandung', kinship.siblings.map((s) => s.full_name).join(', ') || '—');
  line('Pekerjaan', member.occupation || '—');
  line('Pendidikan', member.education || '—');
  line('Domisili', member.address || '—');
  line('Biografi', member.biography || '—');
  line('Cerita Kehidupan', member.life_story || '—');
  line('Catatan Keluarga', member.notes || '—');

  pdf.save(`profil-${member.full_name.toLowerCase().replace(/\s+/g, '-')}.pdf`);
}
