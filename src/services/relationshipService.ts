import { getReadableSupabaseError, supabase } from '../lib/supabase';
import type {
  FamilyMarriage,
  FamilyRelationship,
  MarriageStatus,
  RelationshipType,
} from '../types/family';
import { wouldCreateParentChildCycle, type KinshipGraph } from '../utils/kinship';
import { logActivity } from './familyService';

const PARENT_CHECK_TYPES = new Set<RelationshipType>([
  'parent',
  'father',
  'mother',
  'adoptive_parent',
  'guardian',
]);

export async function createFamilyRelationship(
  familyId: string,
  person_id: string,
  related_person_id: string,
  relationship_type: RelationshipType,
  notes: string | null,
  graph: KinshipGraph
): Promise<FamilyRelationship> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  if (person_id === related_person_id) {
    throw new Error('Anggota tidak dapat memiliki relasi dengan dirinya sendiri.');
  }

  if (PARENT_CHECK_TYPES.has(relationship_type)) {
    if (graph.parentsOf.get(related_person_id)?.has(person_id)) {
      throw new Error('Hubungan orang tua dan anak antara kedua anggota ini sudah tercatat.');
    }
    if (wouldCreateParentChildCycle(person_id, related_person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak tidak boleh membentuk siklus melingkar.'
      );
    }
  } else if (relationship_type === 'child' || relationship_type === 'adopted_child') {
    if (graph.parentsOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Hubungan orang tua dan anak antara kedua anggota ini sudah tercatat.');
    }
    if (wouldCreateParentChildCycle(related_person_id, person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak tidak boleh membentuk siklus melingkar.'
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
  } else if (relationship_type === 'sibling') {
    if (graph.explicitSiblingsOf.get(person_id)?.has(related_person_id)) {
      throw new Error('Relasi saudara kandung antara kedua anggota ini sudah tercatat.');
    }
  }

  const { data, error } = await supabase
    .from('family_relationships')
    .insert({
      family_id: familyId,
      person_id,
      related_person_id,
      relationship_type,
      notes: notes || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  const p1 = graph.membersMap.get(person_id)?.full_name || 'Anggota';
  const p2 = graph.membersMap.get(related_person_id)?.full_name || 'Anggota';
  await logActivity(
    familyId,
    'create',
    'relationship',
    `Menambahkan relasi ${relationship_type}: ${p1} → ${p2}`,
    data.id
  );
  return data as FamilyRelationship;
}

export async function updateFamilyRelationship(
  id: string,
  familyId: string,
  updates: Partial<Pick<FamilyRelationship, 'relationship_type' | 'notes'>>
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
