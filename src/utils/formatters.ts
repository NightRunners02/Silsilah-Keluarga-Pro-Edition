export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDateId(dateStr: string | null | undefined): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr.length === 10 ? `${dateStr}T00:00:00` : dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function getYearFromDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const match = dateStr.match(/^(\d{4})/);
  return match ? match[1] : '';
}

export function calculateAge(
  birthDateStr: string | null | undefined,
  deathDateStr?: string | null,
  isAlive = true
): number | null {
  if (!birthDateStr) return null;
  const birth = new Date(`${birthDateStr}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  const endRef =
    !isAlive && deathDateStr ? new Date(`${deathDateStr}T00:00:00`) : new Date();
  if (Number.isNaN(endRef.getTime())) return null;

  let age = endRef.getFullYear() - birth.getFullYear();
  const mDiff = endRef.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && endRef.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function isBirthdaySoon(birthDateStr: string | null | undefined, windowDays = 30): {
  isToday: boolean;
  daysUntil: number;
} | null {
  if (!birthDateStr) return null;
  const parts = birthDateStr.split('-');
  if (parts.length < 3) return null;
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(month) || Number.isNaN(day)) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBirthday = new Date(now.getFullYear(), month, day);
  if (nextBirthday < today) {
    nextBirthday = new Date(now.getFullYear() + 1, month, day);
  }
  const diffMs = nextBirthday.getTime() - today.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (daysUntil <= windowDays) {
    return { isToday: daysUntil === 0, daysUntil };
  }
  return null;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

export function genderLabel(gender: string): string {
  if (gender === 'male') return 'Laki-laki';
  if (gender === 'female') return 'Perempuan';
  return 'Lainnya';
}

export function marriageStatusLabel(status: string): string {
  switch (status) {
    case 'married':
      return 'Menikah';
    case 'recorded_partner':
      return 'Pasangan Tercatat';
    case 'unmarried':
      return 'Belum Menikah';
    case 'divorced':
      return 'Bercerai';
    case 'widowed':
      return 'Cerai Mati';
    case 'separated':
      return 'Berpisah';
    default:
      return status;
  }
}

export function eventTypeLabel(type: string): string {
  switch (type) {
    case 'birth':
      return 'Kelahiran';
    case 'marriage':
      return 'Pernikahan';
    case 'childbirth':
      return 'Kelahiran Anak';
    case 'education':
      return 'Pendidikan';
    case 'career':
      return 'Pekerjaan';
    case 'relocation':
      return 'Perpindahan Domisili';
    case 'reunion':
      return 'Reuni Keluarga';
    case 'death':
      return 'Wafat';
    default:
      return 'Peristiwa Lainnya';
  }
}

export function galleryCategoryLabel(cat: string): string {
  switch (cat) {
    case 'wedding':
      return 'Pernikahan';
    case 'childhood':
      return 'Masa Kecil';
    case 'reunion':
      return 'Reuni';
    case 'family_portrait':
      return 'Keluarga Besar';
    case 'archive':
      return 'Arsip & Dokumen';
    default:
      return 'Kenangan Lainnya';
  }
}

export function documentTypeLabel(type: string): string {
  switch (type) {
    case 'birth_certificate':
      return 'Akta Kelahiran';
    case 'marriage_certificate':
      return 'Akta Pernikahan';
    case 'deed':
      return 'Sertifikat / Surat Penting';
    case 'letter':
      return 'Surat / Manuskrip';
    case 'photo_archive':
      return 'Arsip Foto';
    case 'archive':
      return 'Arsip Keluarga';
    default:
      return 'Dokumen Lainnya';
  }
}

export function guardianTypeLabel(type: string): string {
  switch (type) {
    case 'legal':
      return 'Wali Hukum';
    case 'caregiving':
      return 'Wali Pengasuhan';
    case 'family':
      return 'Wali Keluarga';
    default:
      return 'Wali';
  }
}

export function relationshipSideLabel(side: string | null | undefined): string {
  switch (side) {
    case 'paternal':
      return 'Pihak Ayah';
    case 'maternal':
      return 'Pihak Ibu';
    case 'both':
      return 'Kedua Pihak';
    default:
      return 'Netral';
  }
}
