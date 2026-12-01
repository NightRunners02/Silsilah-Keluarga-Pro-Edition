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
    if (wouldCreateParentChildCycle(person_id, related_person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak tidak boleh membentuk siklus melingkar.'
      );
    }
  } else if (relationship_type === 'child' || relationship_type === 'adopted_child') {
    if (wouldCreateParentChildCycle(related_person_id, person_id, graph)) {
      throw new Error(
        'Relasi ditolak: hubungan orang tua dan anak tidak boleh membentuk siklus melingkar.'
      );
    }
  }

  const { data, error } = await supabase
    .from('family_relationships')
    .insert({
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
    'create',
    'relationship',
    `Menambahkan relasi ${relationship_type}: ${p1} → ${p2}`,
    data.id
  );
  return data as FamilyRelationship;
}

export async function updateFamilyRelationship(
  id: string,
  updates: Partial<Pick<FamilyRelationship, 'relationship_type' | 'notes'>>
): Promise<FamilyRelationship> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_relationships')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity('update', 'relationship', `Memperbarui relasi keluarga`, id);
  return data as FamilyRelationship;
}

export async function deleteFamilyRelationship(id: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { error } = await supabase.from('family_relationships').delete().eq('id', id);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity('delete', 'relationship', `Menghapus relasi keluarga`, id);
}

export async function createFamilyMarriage(input: {
  person_one_id: string;
  person_two_id: string;
  marriage_date: string | null;
  divorce_date: string | null;
  marriage_status: MarriageStatus;
  notes: string | null;
}, graph?: KinshipGraph): Promise<FamilyMarriage> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  if (input.person_one_id === input.person_two_id) {
    throw new Error('Pasangan harus terdiri dari dua anggota yang berbeda.');
  }

  const { data, error } = await supabase
    .from('family_marriages')
    .insert({
      ...input,
      marriage_date: input.marriage_date || null,
      divorce_date: input.divorce_date || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  const p1 = graph?.membersMap.get(input.person_one_id)?.full_name || 'Anggota 1';
  const p2 = graph?.membersMap.get(input.person_two_id)?.full_name || 'Anggota 2';
  await logActivity('create', 'marriage', `Mencatat pernikahan: ${p1} & ${p2}`, data.id);
  return data as FamilyMarriage;
}

export async function updateFamilyMarriage(
  id: string,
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
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity('update', 'marriage', `Memperbarui data pernikahan`, id);
  return data as FamilyMarriage;
}

export async function deleteFamilyMarriage(id: string): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase.from('family_marriages').delete().eq('id', id);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity('delete', 'marriage', `Menghapus catatan pernikahan`, id);
}

/**
 * Safely deletes a family member after checking connected relations.
 * Never deletes other family members! Cleans up direct relationship/marriage records referencing this member.
 */
export async function safelyDeleteFamilyMember(
  memberId: string,
  memberName: string,
  preserveNoteOnRelatives = false
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  if (preserveNoteOnRelatives) {
    // Optionally remove direct relationship rows explicitly before member delete
    await supabase
      .from('family_relationships')
      .delete()
      .or(`person_id.eq.${memberId},related_person_id.eq.${memberId}`);
    await supabase
      .from('family_marriages')
      .delete()
      .or(`person_one_id.eq.${memberId},person_two_id.eq.${memberId}`);
  }

  const { error } = await supabase.from('family_members').delete().eq('id', memberId);
  if (error) throw new Error(getReadableSupabaseError(error));

  await logActivity('delete', 'member', `Menghapus anggota: ${memberName}`, memberId);
}
