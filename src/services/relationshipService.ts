import { getReadableSupabaseError, supabase } from '../lib/supabase';
import type {
  FamilyGuardian,
  FamilyMarriage,
  FamilyRelationship,
  GuardianType,
  MarriageStatus,
  RelationshipSide,
  RelationshipType,
} from '../types/family';
import { wouldCreateParentChildCycle, type KinshipGraph } from '../utils/kinship';
import {
  getRelationshipLabel,
  getRelationshipOption,
  GUARDIAN_TYPE_META,
} from '../utils/relationshipCatalog';
import { logActivity } from './familyService';

const BIO_PARENT_CHECK_TYPES = new Set<RelationshipType>(['parent', 'father', 'mother']);
const BIO_CHILD_CHECK_TYPES = new Set<RelationshipType>(['child', 'son', 'daughter']);
const SYMMETRIC_DUPLICATE_TYPES = new Set<RelationshipType>([
  'spouse',
  'husband',
  'wife',
  'sibling',
  'brother',
  'sister',
  'cousin',
  'paternal_cousin',
  'maternal_cousin',
  'in_law',
  'sibling_in_law',
  'step_sibling',
  'relative',
  'distant_family',
]);

export interface CreateRelationshipOptions {
  relationship_side?: RelationshipSide;
  custom_label?: string | null;
  start_date?: string | null;
  end_date?: string | null;
}

export async function createFamilyRelationship(
  familyId: string,
  person_id: string,
  related_person_id: string,
  relationship_type: RelationshipType,
  notes: string | null,
  graph: KinshipGraph,
  options?: CreateRelationshipOptions
): Promise<FamilyRelationship> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  if (person_id === related_person_id) {
    throw new Error('Anggota tidak dapat memiliki relasi dengan dirinya sendiri.');
  }

  const meta = getRelationshipOption(relationship_type);
  const side = options?.relationship_side || meta.defaultSide || 'neutral';
  const customLabel =
    relationship_type === 'custom' ? options?.custom_label?.trim() || null : null;
  const startDate = options?.start_date || null;
  const endDate = options?.end_date || null;

  if (relationship_type === 'custom' && !customLabel) {
    throw new Error('Nama hubungan khusus wajib diisi untuk jenis relasi khusus.');
  }
  if (startDate && endDate && endDate < startDate) {
    throw new Error('Tanggal berakhir relasi tidak boleh lebih awal dari tanggal mulai.');
  }

  // Strictly validate biological parent-child edges (never mix guardian into cycle check)
  if (BIO_PARENT_CHECK_TYPES.has(relationship_type)) {
    if (graph.bioParentsOf.get(related_person_id)?.has(person_id)) {
      throw new Error('Hubungan orang tua dan anak biologis antara kedua anggota ini sudah tercatat.');
    }
    if (graph.spousesOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Anggota yang sudah menjadi pasangan tidak dapat ditetapkan sebagai orang tua biologis.');
    }
    if (wouldCreateParentChildCycle(person_id, related_person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak biologis tidak boleh membentuk siklus melingkar.'
      );
    }
  } else if (BIO_CHILD_CHECK_TYPES.has(relationship_type)) {
    if (graph.bioParentsOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Hubungan orang tua dan anak biologis antara kedua anggota ini sudah tercatat.');
    }
    if (graph.spousesOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Anggota yang sudah menjadi pasangan tidak dapat ditetapkan sebagai anak biologis.');
    }
    if (wouldCreateParentChildCycle(related_person_id, person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak biologis tidak boleh membentuk siklus melingkar.'
      );
    }
  } else if (
    relationship_type === 'spouse' ||
    relationship_type === 'husband' ||
    relationship_type === 'wife'
  ) {
    if (graph.spousesOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Relasi pasangan antara kedua anggota ini sudah tercatat.');
    }
    if (
      graph.bioParentsOf.get(person_id)?.has(related_person_id) ||
      graph.bioParentsOf.get(related_person_id)?.has(person_id)
    ) {
      throw new Error('Anggota dengan hubungan orang tua dan anak biologis tidak dapat dijadikan pasangan.');
    }
  } else if (SYMMETRIC_DUPLICATE_TYPES.has(relationship_type)) {
    const dup = graph.relationships.some(
      (r) =>
        r.relationship_type === relationship_type &&
        ((r.person_id === person_id && r.related_person_id === related_person_id) ||
          (r.person_id === related_person_id && r.related_person_id === person_id))
    );
    if (dup) {
      throw new Error('Relasi serupa antara kedua anggota ini sudah tercatat.');
    }
  } else {
    const exactDup = graph.relationships.some(
      (r) =>
        r.person_id === person_id &&
        r.related_person_id === related_person_id &&
        r.relationship_type === relationship_type
    );
    if (exactDup) {
      throw new Error('Relasi ini sudah tercatat sebelumnya.');
    }
  }

  const { data, error } = await supabase
    .from('family_relationships')
    .insert({
      family_id: familyId,
      person_id,
      related_person_id,
      source_member_id: person_id,
      target_member_id: related_person_id,
      relationship_type,
      relationship_side: side,
      relationship_category: meta.category,
      custom_label: customLabel,
      start_date: startDate,
      end_date: endDate,
      notes: notes || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  const p1 = graph.membersMap.get(person_id)?.full_name || 'Anggota';
  const p2 = graph.membersMap.get(related_person_id)?.full_name || 'Anggota';
  const lbl = getRelationshipLabel(relationship_type, customLabel, side);
  await logActivity(
    familyId,
    'create',
    'relationship',
    `Menambahkan relasi ${lbl}: ${p1} -> ${p2}`,
    data.id
  );
  return data as FamilyRelationship;
}

export async function updateFamilyRelationship(
  id: string,
  familyId: string,
  updates: Partial<
    Pick<
      FamilyRelationship,
      | 'relationship_type'
      | 'relationship_side'
      | 'relationship_category'
      | 'custom_label'
      | 'start_date'
      | 'end_date'
      | 'notes'
    >
  >
): Promise<FamilyRelationship> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_relationships')
    .update(updates)
    .eq('id', id)
    .eq('family_id', familyId)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'update', 'relationship', `Memperbarui relasi keluarga`, id);
  return data as FamilyRelationship;
}

export async function deleteFamilyRelationship(id: string, familyId: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { error } = await supabase
    .from('family_relationships')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'relationship', `Menghapus relasi keluarga`, id);
}

// ============================================================================
// PENGATURAN WALI KELUARGA (TERPISAH DARI GARIS KETURUNAN BIOLOGIS)
// ============================================================================

export async function createFamilyGuardian(
  familyId: string,
  input: {
    member_id: string;
    guardian_member_id: string;
    guardian_type: GuardianType;
    relationship_side: RelationshipSide;
    start_date: string | null;
    end_date: string | null;
    is_active: boolean;
    notes: string | null;
  },
  graph: KinshipGraph
): Promise<FamilyGuardian> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  if (input.member_id === input.guardian_member_id) {
    throw new Error('Anggota keluarga tidak dapat menjadi wali bagi dirinya sendiri.');
  }
  if (input.start_date && input.end_date && input.end_date < input.start_date) {
    throw new Error('Tanggal berakhir perwalian tidak boleh lebih awal dari tanggal mulai.');
  }

  const duplicate = graph.guardianRecords.some(
    (g) =>
      g.member_id === input.member_id &&
      g.guardian_member_id === input.guardian_member_id &&
      g.guardian_type === input.guardian_type
  );
  if (duplicate) {
    throw new Error('Penetapan wali dengan jenis yang sama untuk pasangan anggota ini sudah ada.');
  }

  const { data, error } = await supabase
    .from('family_guardians')
    .insert({
      family_id: familyId,
      member_id: input.member_id,
      guardian_member_id: input.guardian_member_id,
      guardian_type: input.guardian_type,
      relationship_side: input.relationship_side,
      start_date: input.start_date || null,
      end_date: input.end_date || null,
      is_active: input.is_active,
      notes: input.notes || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  const wardName = graph.membersMap.get(input.member_id)?.full_name || 'Anggota';
  const guardianName = graph.membersMap.get(input.guardian_member_id)?.full_name || 'Wali';
  const typeLbl = GUARDIAN_TYPE_META[input.guardian_type]?.label || 'Wali';

  await logActivity(
    familyId,
    'create',
    'guardian',
    `Menetapkan ${typeLbl}: ${guardianName} sebagai wali dari ${wardName}`,
    data.id
  );
  return data as FamilyGuardian;
}

export async function updateFamilyGuardian(
  id: string,
  familyId: string,
  updates: Partial<
    Pick<
      FamilyGuardian,
      'guardian_type' | 'relationship_side' | 'start_date' | 'end_date' | 'is_active' | 'notes'
    >
  >
): Promise<FamilyGuardian> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  if (updates.start_date && updates.end_date && updates.end_date < updates.start_date) {
    throw new Error('Tanggal berakhir perwalian tidak boleh lebih awal dari tanggal mulai.');
  }

  const { data, error } = await supabase
    .from('family_guardians')
    .update(updates)
    .eq('id', id)
    .eq('family_id', familyId)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'update', 'guardian', `Memperbarui data perwalian keluarga`, id);
  return data as FamilyGuardian;
}

export async function deleteFamilyGuardian(id: string, familyId: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { error } = await supabase
    .from('family_guardians')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'guardian', `Menghapus penetapan wali keluarga`, id);
}

// ============================================================================
// PERNIKAHAN & PASANGAN
// ============================================================================

export async function createFamilyMarriage(
  familyId: string,
  input: {
    person_one_id: string;
    person_two_id: string;
    marriage_date: string | null;
    divorce_date: string | null;
    marriage_status: MarriageStatus;
    notes: string | null;
  },
  graph?: KinshipGraph
): Promise<FamilyMarriage> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  if (input.person_one_id === input.person_two_id) {
    throw new Error('Pasangan harus terdiri dari dua anggota yang berbeda.');
  }

  if (
    graph &&
    (graph.bioParentsOf.get(input.person_one_id)?.has(input.person_two_id) ||
      graph.bioParentsOf.get(input.person_two_id)?.has(input.person_one_id))
  ) {
    throw new Error('Anggota dengan hubungan orang tua dan anak biologis tidak dapat dicatat sebagai pasangan.');
  }

  const existingMarriage = (graph?.marriagesOf.get(input.person_one_id) || []).find(
    (m) =>
      (m.person_one_id === input.person_one_id && m.person_two_id === input.person_two_id) ||
      (m.person_one_id === input.person_two_id && m.person_two_id === input.person_one_id)
  );
  if (existingMarriage) {
    throw new Error(
      'Catatan pernikahan untuk pasangan ini sudah ada. Silakan perbarui status atau detail pada daftar Riwayat Pernikahan.'
    );
  }

  const { data, error } = await supabase
    .from('family_marriages')
    .insert({
      ...input,
      family_id: familyId,
      marriage_date: input.marriage_date || null,
      divorce_date: input.divorce_date || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  const p1 = graph?.membersMap.get(input.person_one_id)?.full_name || 'Anggota 1';
  const p2 = graph?.membersMap.get(input.person_two_id)?.full_name || 'Anggota 2';
  await logActivity(familyId, 'create', 'marriage', `Mencatat pernikahan: ${p1} & ${p2}`, data.id);
  return data as FamilyMarriage;
}

export async function updateFamilyMarriage(
  id: string,
  familyId: string,
  updates: Partial<
    Pick<FamilyMarriage, 'marriage_date' | 'divorce_date' | 'marriage_status' | 'notes'>
  >
): Promise<FamilyMarriage> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_marriages')
    .update({
      ...updates,
      marriage_date: updates.marriage_date || null,
      divorce_date: updates.divorce_date || null,
    })
    .eq('id', id)
    .eq('family_id', familyId)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'update', 'marriage', `Memperbarui data pernikahan`, id);
  return data as FamilyMarriage;
}

export async function deleteFamilyMarriage(id: string, familyId: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase
    .from('family_marriages')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'marriage', `Menghapus catatan pernikahan`, id);
}

/**
 * Menghapus anggota keluarga secara aman tanpa memengaruhi anggota lain.
 */
export async function safelyDeleteFamilyMember(
  familyId: string,
  memberId: string,
  memberName: string,
  preserveNoteOnRelatives = false
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  if (preserveNoteOnRelatives) {
    await supabase
      .from('family_relationships')
      .delete()
      .eq('family_id', familyId)
      .or(`person_id.eq.${memberId},related_person_id.eq.${memberId}`);
    await supabase
      .from('family_guardians')
      .delete()
      .eq('family_id', familyId)
      .or(`member_id.eq.${memberId},guardian_member_id.eq.${memberId}`);
    await supabase
      .from('family_marriages')
      .delete()
      .eq('family_id', familyId)
      .or(`person_one_id.eq.${memberId},person_two_id.eq.${memberId}`);
  }

  const { error } = await supabase
    .from('family_members')
    .delete()
    .eq('id', memberId)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));

  await logActivity(familyId, 'delete', 'member', `Menghapus anggota: ${memberName}`, memberId);
}
