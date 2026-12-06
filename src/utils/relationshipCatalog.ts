import type {
  Gender,
  GuardianType,
  RelationshipCategory,
  RelationshipSide,
  RelationshipType,
} from '../types/family';

export interface RelationshipOptionMeta {
  type: RelationshipType;
  label: string;
  phraseFromAtoB: string;
  group:
    | 'core'
    | 'aunt_uncle'
    | 'cousin_nephew'
    | 'grand_descendant'
    | 'marriage_step'
    | 'caregiving'
    | 'other';
  groupLabel: string;
  category: RelationshipCategory;
  defaultSide: RelationshipSide;
  isBiologicalParentChild?: boolean;
  isSymmetric?: boolean;
  supportsSide?: boolean;
  supportsCustomLabel?: boolean;
}

export const RELATIONSHIP_GROUPS: Array<{
  id: RelationshipOptionMeta['group'];
  label: string;
  helper: string;
}> = [
  {
    id: 'core',
    label: 'Hubungan Inti (Biologis & Pasangan)',
    helper: 'Membentuk garis keturunan utama & otomatis menghitung kakek/nenek, paman/bibi, sepupu, keponakan.',
  },
  {
    id: 'aunt_uncle',
    label: 'Paman & Bibi',
    helper: 'Otomatis terdeteksi dari saudara orang tua, atau tambahkan manual jika cabang terputus.',
  },
  {
    id: 'cousin_nephew',
    label: 'Sepupu & Keponakan',
    helper: 'Otomatis terdeteksi dari anak paman/bibi dan anak saudara.',
  },
  {
    id: 'grand_descendant',
    label: 'Kakek, Nenek, Cucu, Cicit & Keturunan Lanjutan',
    helper: 'Mencakup leluhur (Buyut) dan keturunan hingga generasi ke-4 (Piut) & seterusnya.',
  },
  {
    id: 'marriage_step',
    label: 'Hubungan Pernikahan & Keluarga Tiri',
    helper: 'Mertua, menantu, ipar, serta ayah/ibu/anak/saudara tiri.',
  },
  {
    id: 'caregiving',
    label: 'Hubungan Pengasuhan & Perwalian',
    helper: 'Orang tua angkat, anak angkat, orang tua asuh, anak asuh, atau wali tanpa mengubah nasab biologis.',
  },
  {
    id: 'other',
    label: 'Hubungan Lainnya & Khusus',
    helper: 'Kerabat, keluarga jauh, atau hubungan khusus sesuai penamaan Admin/Kepala Keluarga.',
  },
];

export const RELATIONSHIP_OPTIONS: RelationshipOptionMeta[] = [
  // 1. Hubungan Inti
  {
    type: 'father',
    label: 'Ayah',
    phraseFromAtoB: 'Ayah biologis dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'paternal',
    isBiologicalParentChild: true,
  },
  {
    type: 'mother',
    label: 'Ibu',
    phraseFromAtoB: 'Ibu biologis dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'maternal',
    isBiologicalParentChild: true,
  },
  {
    type: 'parent',
    label: 'Orang Tua',
    phraseFromAtoB: 'Orang tua biologis dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isBiologicalParentChild: true,
  },
  {
    type: 'son',
    label: 'Anak Laki-laki',
    phraseFromAtoB: 'Anak laki-laki dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isBiologicalParentChild: true,
  },
  {
    type: 'daughter',
    label: 'Anak Perempuan',
    phraseFromAtoB: 'Anak perempuan dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isBiologicalParentChild: true,
  },
  {
    type: 'child',
    label: 'Anak',
    phraseFromAtoB: 'Anak biologis dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isBiologicalParentChild: true,
  },
  {
    type: 'husband',
    label: 'Suami',
    phraseFromAtoB: 'Suami dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'marriage',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'wife',
    label: 'Istri',
    phraseFromAtoB: 'Istri dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'marriage',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'spouse',
    label: 'Pasangan',
    phraseFromAtoB: 'Pasangan dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'marriage',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'brother',
    label: 'Saudara Laki-laki',
    phraseFromAtoB: 'Saudara laki-laki dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'sister',
    label: 'Saudara Perempuan',
    phraseFromAtoB: 'Saudara perempuan dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'older_sibling',
    label: 'Kakak',
    phraseFromAtoB: 'Kakak dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'younger_sibling',
    label: 'Adik',
    phraseFromAtoB: 'Adik dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'sibling',
    label: 'Saudara Kandung',
    phraseFromAtoB: 'Saudara kandung dari',
    group: 'core',
    groupLabel: 'Hubungan Inti',
    category: 'biological',
    defaultSide: 'neutral',
    isSymmetric: true,
  },

  // 2. Paman & Bibi
  {
    type: 'paternal_uncle',
    label: 'Paman dari pihak Ayah',
    phraseFromAtoB: 'Paman (pihak Ayah) dari',
    group: 'aunt_uncle',
    groupLabel: 'Paman & Bibi',
    category: 'extended',
    defaultSide: 'paternal',
  },
  {
    type: 'paternal_aunt',
    label: 'Bibi dari pihak Ayah',
    phraseFromAtoB: 'Bibi (pihak Ayah) dari',
    group: 'aunt_uncle',
    groupLabel: 'Paman & Bibi',
    category: 'extended',
    defaultSide: 'paternal',
  },
  {
    type: 'maternal_uncle',
    label: 'Paman dari pihak Ibu',
    phraseFromAtoB: 'Paman (pihak Ibu) dari',
    group: 'aunt_uncle',
    groupLabel: 'Paman & Bibi',
    category: 'extended',
    defaultSide: 'maternal',
  },
  {
    type: 'maternal_aunt',
    label: 'Bibi dari pihak Ibu',
    phraseFromAtoB: 'Bibi (pihak Ibu) dari',
    group: 'aunt_uncle',
    groupLabel: 'Paman & Bibi',
    category: 'extended',
    defaultSide: 'maternal',
  },

  // 3. Sepupu & Keponakan
  {
    type: 'paternal_cousin',
    label: 'Sepupu dari pihak Ayah',
    phraseFromAtoB: 'Sepupu (pihak Ayah) dari',
    group: 'cousin_nephew',
    groupLabel: 'Sepupu & Keponakan',
    category: 'extended',
    defaultSide: 'paternal',
    isSymmetric: true,
  },
  {
    type: 'maternal_cousin',
    label: 'Sepupu dari pihak Ibu',
    phraseFromAtoB: 'Sepupu (pihak Ibu) dari',
    group: 'cousin_nephew',
    groupLabel: 'Sepupu & Keponakan',
    category: 'extended',
    defaultSide: 'maternal',
    isSymmetric: true,
  },
  {
    type: 'cousin',
    label: 'Sepupu',
    phraseFromAtoB: 'Sepupu dari',
    group: 'cousin_nephew',
    groupLabel: 'Sepupu & Keponakan',
    category: 'extended',
    defaultSide: 'neutral',
    isSymmetric: true,
    supportsSide: true,
  },
  {
    type: 'nephew',
    label: 'Keponakan Laki-laki',
    phraseFromAtoB: 'Keponakan laki-laki dari',
    group: 'cousin_nephew',
    groupLabel: 'Sepupu & Keponakan',
    category: 'extended',
    defaultSide: 'neutral',
    supportsSide: true,
  },
  {
    type: 'niece',
    label: 'Keponakan Perempuan',
    phraseFromAtoB: 'Keponakan perempuan dari',
    group: 'cousin_nephew',
    groupLabel: 'Sepupu & Keponakan',
    category: 'extended',
    defaultSide: 'neutral',
    supportsSide: true,
  },

  // 4. Kakek, Nenek & Keturunan Lanjutan
  {
    type: 'paternal_grandfather',
    label: 'Kakek dari pihak Ayah',
    phraseFromAtoB: 'Kakek (pihak Ayah) dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'paternal',
  },
  {
    type: 'paternal_grandmother',
    label: 'Nenek dari pihak Ayah',
    phraseFromAtoB: 'Nenek (pihak Ayah) dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'paternal',
  },
  {
    type: 'maternal_grandfather',
    label: 'Kakek dari pihak Ibu',
    phraseFromAtoB: 'Kakek (pihak Ibu) dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'maternal',
  },
  {
    type: 'maternal_grandmother',
    label: 'Nenek dari pihak Ibu',
    phraseFromAtoB: 'Nenek (pihak Ibu) dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'maternal',
  },
  {
    type: 'grandparent',
    label: 'Kakek / Nenek',
    phraseFromAtoB: 'Kakek / Nenek dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
    supportsSide: true,
  },
  {
    type: 'great_grandparent',
    label: 'Buyut (Leluhur)',
    phraseFromAtoB: 'Buyut dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
    supportsSide: true,
  },
  {
    type: 'grandson',
    label: 'Cucu Laki-laki',
    phraseFromAtoB: 'Cucu laki-laki dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'granddaughter',
    label: 'Cucu Perempuan',
    phraseFromAtoB: 'Cucu perempuan dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'grandchild',
    label: 'Cucu',
    phraseFromAtoB: 'Cucu dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'great_grandson',
    label: 'Cicit Laki-laki',
    phraseFromAtoB: 'Cicit laki-laki dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'great_granddaughter',
    label: 'Cicit Perempuan',
    phraseFromAtoB: 'Cicit perempuan dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'great_grandchild',
    label: 'Cicit',
    phraseFromAtoB: 'Cicit dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'descendant_4th',
    label: 'Piut (Generasi Ke-4)',
    phraseFromAtoB: 'Piut dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },
  {
    type: 'extended_descendant',
    label: 'Keturunan Generasi Lanjutan',
    phraseFromAtoB: 'Keturunan lanjutan dari',
    group: 'grand_descendant',
    groupLabel: 'Kakek, Nenek & Keturunan',
    category: 'biological',
    defaultSide: 'neutral',
  },

  // 5. Hubungan Pernikahan & Tiri
  {
    type: 'parent_in_law',
    label: 'Mertua',
    phraseFromAtoB: 'Mertua dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'marriage',
    defaultSide: 'neutral',
  },
  {
    type: 'child_in_law',
    label: 'Menantu',
    phraseFromAtoB: 'Menantu dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'marriage',
    defaultSide: 'neutral',
  },
  {
    type: 'sibling_in_law',
    label: 'Saudara Ipar',
    phraseFromAtoB: 'Saudara ipar dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'marriage',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'in_law',
    label: 'Ipar',
    phraseFromAtoB: 'Ipar dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'marriage',
    defaultSide: 'neutral',
    isSymmetric: true,
  },
  {
    type: 'step_father',
    label: 'Ayah Tiri',
    phraseFromAtoB: 'Ayah tiri dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'step',
    defaultSide: 'paternal',
  },
  {
    type: 'step_mother',
    label: 'Ibu Tiri',
    phraseFromAtoB: 'Ibu tiri dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'step',
    defaultSide: 'maternal',
  },
  {
    type: 'step_child',
    label: 'Anak Tiri',
    phraseFromAtoB: 'Anak tiri dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'step',
    defaultSide: 'neutral',
  },
  {
    type: 'step_sibling',
    label: 'Saudara Tiri',
    phraseFromAtoB: 'Saudara tiri dari',
    group: 'marriage_step',
    groupLabel: 'Pernikahan & Keluarga Tiri',
    category: 'step',
    defaultSide: 'neutral',
    isSymmetric: true,
  },

  // 6. Hubungan Pengasuhan & Wali
  {
    type: 'adoptive_father',
    label: 'Ayah Angkat',
    phraseFromAtoB: 'Ayah angkat dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'adoptive',
    defaultSide: 'paternal',
  },
  {
    type: 'adoptive_mother',
    label: 'Ibu Angkat',
    phraseFromAtoB: 'Ibu angkat dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'adoptive',
    defaultSide: 'maternal',
  },
  {
    type: 'adoptive_parent',
    label: 'Orang Tua Angkat',
    phraseFromAtoB: 'Orang tua angkat dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'adoptive',
    defaultSide: 'neutral',
  },
  {
    type: 'adopted_child',
    label: 'Anak Angkat',
    phraseFromAtoB: 'Anak angkat dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'adoptive',
    defaultSide: 'neutral',
  },
  {
    type: 'foster_parent',
    label: 'Orang Tua Asuh',
    phraseFromAtoB: 'Orang tua asuh dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'foster',
    defaultSide: 'neutral',
  },
  {
    type: 'foster_child',
    label: 'Anak Asuh',
    phraseFromAtoB: 'Anak asuh dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'foster',
    defaultSide: 'neutral',
  },
  {
    type: 'guardian',
    label: 'Wali',
    phraseFromAtoB: 'Wali dari',
    group: 'caregiving',
    groupLabel: 'Pengasuhan & Wali',
    category: 'guardian',
    defaultSide: 'neutral',
    supportsSide: true,
  },

  // 7. Hubungan Lainnya
  {
    type: 'relative',
    label: 'Kerabat',
    phraseFromAtoB: 'Kerabat dari',
    group: 'other',
    groupLabel: 'Hubungan Lainnya',
    category: 'extended',
    defaultSide: 'neutral',
    isSymmetric: true,
    supportsSide: true,
  },
  {
    type: 'distant_family',
    label: 'Keluarga Jauh',
    phraseFromAtoB: 'Keluarga jauh dari',
    group: 'other',
    groupLabel: 'Hubungan Lainnya',
    category: 'extended',
    defaultSide: 'neutral',
    isSymmetric: true,
    supportsSide: true,
  },
  {
    type: 'custom',
    label: 'Hubungan Khusus',
    phraseFromAtoB: 'Hubungan khusus dengan',
    group: 'other',
    groupLabel: 'Hubungan Lainnya',
    category: 'custom',
    defaultSide: 'neutral',
    supportsSide: true,
    supportsCustomLabel: true,
  },
];

const OPTION_MAP = new Map<RelationshipType, RelationshipOptionMeta>(
  RELATIONSHIP_OPTIONS.map((opt) => [opt.type, opt])
);

export const GUARDIAN_TYPE_META: Record<
  GuardianType,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
  }
> = {
  legal: {
    label: 'Wali Hukum',
    shortLabel: 'Wali Hukum',
    description: 'Perwalian sah secara hukum/administratif atau penetapan resmi.',
    badgeClass:
      'border-[#B9D3EE] bg-[#EDF5FD] text-[#1D4E89] dark:border-[#2C4E73] dark:bg-[#16273B] dark:text-[#98C8FB]',
  },
  caregiving: {
    label: 'Wali Pengasuhan',
    shortLabel: 'Wali Pengasuhan',
    description: 'Bertanggung jawab penuh atas pengasuhan, pendidikan, dan nafkah sehari-hari.',
    badgeClass:
      'border-[#E7CFA7] bg-[#FBF4E6] text-[#8A5A12] dark:border-[#5C4422] dark:bg-[#2B2112] dark:text-[#ECC787]',
  },
  family: {
    label: 'Wali Keluarga',
    shortLabel: 'Wali Keluarga',
    description: 'Wali adat, wali nikah, atau perwakilan keluarga besar.',
    badgeClass:
      'border-[#B8D7C5] bg-[#EDF7F1] text-[#1B3B2B] dark:border-[#2F5740] dark:bg-[#172B20] dark:text-[#96D9B4]',
  },
};

export const RELATIONSHIP_SIDE_LABELS: Record<RelationshipSide, string> = {
  paternal: 'Pihak Ayah',
  maternal: 'Pihak Ibu',
  both: 'Kedua Pihak',
  neutral: 'Netral / Umum',
};

export function getRelationshipOption(type: RelationshipType): RelationshipOptionMeta {
  return (
    OPTION_MAP.get(type) || {
      type,
      label: type,
      phraseFromAtoB: `${type} dari`,
      group: 'other',
      groupLabel: 'Hubungan Lainnya',
      category: 'extended',
      defaultSide: 'neutral',
    }
  );
}

export function getRelationshipLabel(
  type: RelationshipType,
  customLabel?: string | null,
  side?: RelationshipSide | null,
  gender?: Gender
): string {
  if (type === 'custom') {
    const clean = customLabel?.trim();
    const sideSuffix =
      side === 'paternal' ? ' (Pihak Ayah)' : side === 'maternal' ? ' (Pihak Ibu)' : '';
    return clean ? `${clean}${sideSuffix}` : `Hubungan Khusus${sideSuffix}`;
  }

  const meta = getRelationshipOption(type);
  if ((type === 'paternal_cousin' || type === 'maternal_cousin' || type === 'cousin') && gender) {
    const genderTxt = gender === 'male' ? 'Laki-laki' : gender === 'female' ? 'Perempuan' : '';
    if (type === 'paternal_cousin') {
      return genderTxt ? `Sepupu ${genderTxt} dari pihak Ayah` : meta.label;
    }
    if (type === 'maternal_cousin') {
      return genderTxt ? `Sepupu ${genderTxt} dari pihak Ibu` : meta.label;
    }
    if (type === 'cousin') {
      const sideTxt =
        side === 'paternal'
          ? ' dari pihak Ayah'
          : side === 'maternal'
          ? ' dari pihak Ibu'
          : '';
      return `Sepupu${genderTxt ? ` ${genderTxt}` : ''}${sideTxt}`;
    }
  }

  if (side && meta.supportsSide && (side === 'paternal' || side === 'maternal')) {
    return `${meta.label} (${RELATIONSHIP_SIDE_LABELS[side]})`;
  }

  return meta.label;
}

export function getRelationshipPhrase(
  type: RelationshipType,
  customLabel?: string | null,
  side?: RelationshipSide | null
): string {
  if (type === 'custom') {
    const clean = customLabel?.trim();
    const sideSuffix =
      side === 'paternal' ? ' (Pihak Ayah)' : side === 'maternal' ? ' (Pihak Ibu)' : '';
    return clean ? `${clean}${sideSuffix} bagi` : `Hubungan khusus${sideSuffix} dengan`;
  }
  const meta = getRelationshipOption(type);
  if (side && meta.supportsSide && (side === 'paternal' || side === 'maternal')) {
    return `${meta.label} (${RELATIONSHIP_SIDE_LABELS[side]}) dari`;
  }
  return meta.phraseFromAtoB;
}

export function getRelationshipCategoryLabel(category: RelationshipCategory): string {
  switch (category) {
    case 'biological':
      return 'Keturunan Biologis';
    case 'marriage':
      return 'Pernikahan / Ipar / Mertua';
    case 'adoptive':
      return 'Keluarga Angkat';
    case 'step':
      return 'Keluarga Tiri';
    case 'foster':
      return 'Keluarga Asuh';
    case 'guardian':
      return 'Perwalian (Wali)';
    case 'custom':
      return 'Hubungan Khusus';
    default:
      return 'Kekerabatan Lanjutan';
  }
}
