import type { FamilyMember, Gender } from '../types/family';
import { isSafeHttpUrl } from './formatters';

export const EDUCATION_OPTIONS = [
  'Tidak/Belum Sekolah',
  'SD',
  'SMP',
  'SMA/SMK',
  'D1',
  'D2',
  'D3',
  'D4',
  'S1',
  'S2',
  'S3',
] as const;

export const RELIGION_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
  'Lainnya',
] as const;

export interface SelectOptionItem {
  value: string;
  label: string;
  isLegacy?: boolean;
}

/**
 * Builds dropdown options preserving any existing stored value
 * so legacy entries never vanish or get silently overwritten.
 */
export function buildSelectOptionsWithStored(
  standardOptions: readonly string[],
  storedValue: string | null | undefined
): SelectOptionItem[] {
  const options: SelectOptionItem[] = standardOptions.map((item) => ({
    value: item,
    label: item,
  }));

  const trimmed = (storedValue || '').trim();
  if (trimmed && !standardOptions.includes(trimmed)) {
    options.unshift({
      value: trimmed,
      label: `${trimmed} (Data Tersimpan)`,
      isLegacy: true,
    });
  }

  return options;
}

export function normalizeDateInputValue(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const match = dateStr.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export interface MemberFormDraft {
  full_name: string;
  nickname: string;
  gender: Gender;
  birth_place: string;
  birth_date: string;
  is_alive: boolean;
  death_date: string;
  death_place: string;
  religion: string;
  occupation: string;
  education: string;
  address: string;
  phone: string;
  email: string;
  biography: string;
  life_story: string;
  achievements: string;
  notes: string;
  photo_url: string;
  custom_generation: string;
  father_id?: string;
  mother_id?: string;
}

export type MemberUpdatePatch = Partial<
  Omit<FamilyMember, 'id' | 'family_id' | 'created_at' | 'updated_at'>
>;

const FIELD_LABELS: Record<keyof MemberUpdatePatch, string> = {
  full_name: 'Nama Lengkap',
  nickname: 'Nama Panggilan',
  gender: 'Jenis Kelamin',
  birth_place: 'Tempat Lahir',
  birth_date: 'Tanggal Lahir',
  is_alive: 'Status Kehidupan',
  death_date: 'Tanggal Wafat',
  death_place: 'Tempat Wafat',
  religion: 'Agama',
  occupation: 'Pekerjaan',
  education: 'Pendidikan',
  address: 'Alamat / Domisili',
  phone: 'Telepon',
  email: 'Email',
  biography: 'Biografi',
  life_story: 'Cerita Kehidupan',
  achievements: 'Prestasi',
  notes: 'Catatan Keluarga',
  photo_url: 'Foto Profil',
  custom_generation: 'Nomor Generasi',
  father_id: 'Ayah Biologis',
  mother_id: 'Ibu Biologis',
  generation_number: 'Nomor Generasi',
  generation_conflict: 'Konflik Generasi',
  generation_conflict_note: 'Catatan Konflik Generasi',
  marital_status: 'Status Pernikahan',
};

function normText(v: string | null | undefined): string | null {
  if (v === null || v === undefined) return null;
  const t = v.trim();
  return t.length > 0 ? t : null;
}

export function validateMemberDraft(draft: MemberFormDraft): string | null {
  const cleanName = draft.full_name.trim();
  if (cleanName.length < 2) {
    return 'Nama lengkap wajib diisi minimal 2 karakter.';
  }
  if (cleanName.length > 200) {
    return 'Nama lengkap maksimal 200 karakter.';
  }

  const today = new Date().toISOString().slice(0, 10);
  const birth = normalizeDateInputValue(draft.birth_date);
  const death = normalizeDateInputValue(draft.death_date);

  if (draft.birth_date.trim() && !birth) {
    return 'Format tanggal lahir tidak valid.';
  }
  if (birth && birth > today) {
    return 'Tanggal lahir tidak boleh melebihi tanggal hari ini.';
  }

  if (!draft.is_alive) {
    if (draft.death_date.trim() && !death) {
      return 'Format tanggal meninggal tidak valid.';
    }
    if (death && death > today) {
      return 'Tanggal meninggal tidak boleh melebihi tanggal hari ini.';
    }
    if (birth && death && death < birth) {
      return 'Tanggal meninggal tidak boleh lebih awal dari tanggal lahir.';
    }
  }

  const cleanEmail = draft.email.trim();
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return 'Format alamat email tidak valid.';
  }

  const cleanPhone = draft.phone.trim();
  if (cleanPhone && (!/^[0-9+\-\s().]{5,30}$/.test(cleanPhone) || cleanPhone.replace(/\D/g, '').length < 5)) {
    return 'Nomor telepon harus berisi minimal 5 digit angka yang valid.';
  }

  const cleanPhoto = draft.photo_url.trim();
  if (cleanPhoto && !isSafeHttpUrl(cleanPhoto)) {
    return 'URL foto harus berupa tautan http:// atau https:// yang valid.';
  }

  return null;
}

/**
 * Builds a minimal partial patch containing ONLY fields that actually changed
 * compared to the stored member record, preventing unedited columns from being wiped.
 */
export function buildMemberDiffPatch(
  original: FamilyMember,
  draft: Partial<MemberFormDraft>
): { patch: MemberUpdatePatch; changedLabels: string[] } {
  const patch: MemberUpdatePatch = {};
  const changedLabels: string[] = [];

  const checkText = (key: keyof MemberUpdatePatch, nextVal: string | undefined, origVal: string | null) => {
    if (nextVal === undefined) return;
    const nextNorm = normText(nextVal);
    const origNorm = normText(origVal);
    if (nextNorm !== origNorm) {
      (patch as Record<string, unknown>)[key] = nextNorm;
      changedLabels.push(FIELD_LABELS[key]);
    }
  };

  if (draft.full_name !== undefined) {
    const nextName = draft.full_name.trim();
    if (nextName !== original.full_name.trim()) {
      patch.full_name = nextName;
      changedLabels.push(FIELD_LABELS.full_name);
    }
  }

  checkText('nickname', draft.nickname, original.nickname);

  if (draft.gender !== undefined && draft.gender !== original.gender) {
    patch.gender = draft.gender;
    changedLabels.push(FIELD_LABELS.gender);
  }

  checkText('birth_place', draft.birth_place, original.birth_place);

  if (draft.birth_date !== undefined) {
    const nextBirth = normalizeDateInputValue(draft.birth_date) || null;
    const origBirth = normalizeDateInputValue(original.birth_date) || null;
    if (nextBirth !== origBirth) {
      patch.birth_date = nextBirth;
      changedLabels.push(FIELD_LABELS.birth_date);
    }
  }

  const effectiveIsAlive = draft.is_alive !== undefined ? draft.is_alive : original.is_alive;
  if (draft.is_alive !== undefined && draft.is_alive !== original.is_alive) {
    patch.is_alive = draft.is_alive;
    changedLabels.push(FIELD_LABELS.is_alive);
  }

  if (effectiveIsAlive) {
    if (original.death_date !== null) {
      patch.death_date = null;
      changedLabels.push(FIELD_LABELS.death_date);
    }
    if (original.death_place !== null) {
      patch.death_place = null;
      changedLabels.push(FIELD_LABELS.death_place);
    }
  } else {
    if (draft.death_date !== undefined) {
      const nextDeath = normalizeDateInputValue(draft.death_date) || null;
      const origDeath = normalizeDateInputValue(original.death_date) || null;
      if (nextDeath !== origDeath) {
        patch.death_date = nextDeath;
        changedLabels.push(FIELD_LABELS.death_date);
      }
    }
    checkText('death_place', draft.death_place, original.death_place);
  }

  checkText('religion', draft.religion, original.religion);
  checkText('occupation', draft.occupation, original.occupation);
  checkText('education', draft.education, original.education);
  checkText('address', draft.address, original.address);
  checkText('phone', draft.phone, original.phone);
  checkText('email', draft.email, original.email);
  checkText('biography', draft.biography, original.biography);
  checkText('life_story', draft.life_story, original.life_story);
  checkText('achievements', draft.achievements, original.achievements);
  checkText('notes', draft.notes, original.notes);
  checkText('photo_url', draft.photo_url, original.photo_url);

  if (draft.father_id !== undefined) {
    const nextFather = draft.father_id.trim() || null;
    const origFather = original.father_id || null;
    if (nextFather !== origFather) {
      patch.father_id = nextFather;
      changedLabels.push(FIELD_LABELS.father_id);
    }
  }

  if (draft.mother_id !== undefined) {
    const nextMother = draft.mother_id.trim() || null;
    const origMother = original.mother_id || null;
    if (nextMother !== origMother) {
      patch.mother_id = nextMother;
      changedLabels.push(FIELD_LABELS.mother_id);
    }
  }

  if (draft.custom_generation !== undefined) {
    const nextGen = draft.custom_generation.trim() ? Number(draft.custom_generation) : null;
    const origGen = original.custom_generation ?? null;
    if (nextGen !== origGen) {
      patch.custom_generation = nextGen;
      changedLabels.push(FIELD_LABELS.custom_generation);
    }
  }

  return { patch, changedLabels };
}
