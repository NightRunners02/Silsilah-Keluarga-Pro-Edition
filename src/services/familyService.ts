import { getReadableSupabaseError, supabase } from '../lib/supabase';
import type {
  Family,
  FamilyActivityLog,
  FamilyDocument,
  FamilyEvent,
  FamilyGalleryItem,
  FamilyGeneration,
  FamilyGuardian,
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  FamilySettings,
} from '../types/family';
import { isSafeHttpUrl } from '../utils/formatters';
import { DEFAULT_GENERATION_LABELS } from '../utils/kinship';

export interface FullFamilyDataset {
  family: Family | null;
  members: FamilyMember[];
  generations: FamilyGeneration[];
  relationships: FamilyRelationship[];
  guardians: FamilyGuardian[];
  marriages: FamilyMarriage[];
  events: FamilyEvent[];
  gallery: FamilyGalleryItem[];
  documents: FamilyDocument[];
  settings: FamilySettings | null;
  activityLogs: FamilyActivityLog[];
}

export async function logActivity(
  familyId: string,
  action_type: 'create' | 'update' | 'delete',
  entity_type: FamilyActivityLog['entity_type'],
  description: string,
  entity_id: string | null = null
): Promise<void> {
  if (!supabase || !familyId) return;
  try {
    await supabase.from('family_activity_logs').insert({
      family_id: familyId,
      action_type,
      entity_type,
      entity_id,
      description: description.slice(0, 480),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function fetchAllFamilyData(familyId: string): Promise<FullFamilyDataset> {
  if (!supabase) {
    throw new Error(getReadableSupabaseError(null));
  }

  const [
    familyRes,
    membersRes,
    generationsRes,
    relRes,
    guardiansRes,
    marriagesRes,
    eventsRes,
    eventMembersRes,
    galleryRes,
    galleryMembersRes,
    docsRes,
    settingsRes,
    logsRes,
  ] = await Promise.all([
    supabase.from('families').select('*').eq('id', familyId).maybeSingle(),
    supabase
      .from('family_members')
      .select('*')
      .eq('family_id', familyId)
      .order('birth_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('family_generations')
      .select('*')
      .eq('family_id', familyId)
      .order('generation_number', { ascending: true }),
    supabase
      .from('family_relationships')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: true }),
    supabase
      .from('family_guardians')
      .select('*')
      .eq('family_id', familyId)
      .order('is_active', { ascending: false })
      .order('created_at', { ascending: true }),
    supabase
      .from('family_marriages')
      .select('*')
      .eq('family_id', familyId)
      .order('marriage_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('family_events')
      .select('*')
      .eq('family_id', familyId)
      .order('event_date', { ascending: false }),
    supabase.from('family_event_members').select('*').eq('family_id', familyId),
    supabase
      .from('family_gallery')
      .select('*')
      .eq('family_id', familyId)
      .order('uploaded_at', { ascending: false }),
    supabase.from('family_gallery_members').select('*').eq('family_id', familyId),
    supabase
      .from('family_documents')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: false }),
    supabase.from('family_settings').select('*').eq('family_id', familyId).limit(1).maybeSingle(),
    supabase
      .from('family_activity_logs')
      .select('*')
      .eq('family_id', familyId)
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const guardiansMissingTable =
    guardiansRes.error &&
    (guardiansRes.error.code === '42P01' ||
      guardiansRes.error.code === 'PGRST205' ||
      guardiansRes.error.message.toLowerCase().includes('family_guardians'));

  const firstError =
    familyRes.error ||
    membersRes.error ||
    generationsRes.error ||
    relRes.error ||
    (!guardiansMissingTable ? guardiansRes.error : null) ||
    marriagesRes.error ||
    eventsRes.error ||
    galleryRes.error ||
    docsRes.error ||
    settingsRes.error;

  if (firstError) {
    throw new Error(getReadableSupabaseError(firstError));
  }

  const eventMembersByEvent = new Map<string, string[]>();
  for (const row of eventMembersRes.data || []) {
    if (!eventMembersByEvent.has(row.event_id)) eventMembersByEvent.set(row.event_id, []);
    eventMembersByEvent.get(row.event_id)!.push(row.member_id);
  }

  const galleryMembersByItem = new Map<string, string[]>();
  for (const row of galleryMembersRes.data || []) {
    if (!galleryMembersByItem.has(row.gallery_id)) galleryMembersByItem.set(row.gallery_id, []);
    galleryMembersByItem.get(row.gallery_id)!.push(row.member_id);
  }

  const generations = (generationsRes.data || []) as FamilyGeneration[];
  const rawSettings = (settingsRes.data as FamilySettings | null) || null;
  const mergedLabels: Record<string, string> = {
    ...DEFAULT_GENERATION_LABELS,
    ...(rawSettings?.generation_labels || {}),
  };
  for (const gen of generations) {
    mergedLabels[String(gen.generation_number)] = gen.label;
  }

  const mergedSettings: FamilySettings | null = rawSettings
    ? {
        ...rawSettings,
        generation_labels: mergedLabels,
      }
    : familyRes.data
    ? {
        id: '',
        family_id: familyId,
        family_name: (familyRes.data as Family).name,
        description: (familyRes.data as Family).description,
        logo_url: (familyRes.data as Family).logo_url,
        generation_labels: mergedLabels,
        access_mode: (familyRes.data as Family).allow_public_read ? 'public' : 'private',
        created_at: (familyRes.data as Family).created_at,
        updated_at: (familyRes.data as Family).updated_at,
      }
    : null;

  return {
    family: (familyRes.data as Family | null) || null,
    members: (membersRes.data || []) as FamilyMember[],
    generations,
    relationships: (relRes.data || []) as FamilyRelationship[],
    guardians: guardiansMissingTable ? [] : ((guardiansRes.data || []) as FamilyGuardian[]),
    marriages: (marriagesRes.data || []) as FamilyMarriage[],
    events: ((eventsRes.data || []) as FamilyEvent[]).map((ev) => ({
      ...ev,
      member_ids: eventMembersByEvent.get(ev.id) || [],
    })),
    gallery: ((galleryRes.data || []) as FamilyGalleryItem[]).map((item) => ({
      ...item,
      member_ids: galleryMembersByItem.get(item.id) || [],
    })),
    documents: (docsRes.data || []) as FamilyDocument[],
    settings: mergedSettings,
    activityLogs: (logsRes.data || []) as FamilyActivityLog[],
  };
}

export async function fetchFamilyMembersByFamily(familyId: string): Promise<FamilyMember[]> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('family_id', familyId)
    .order('full_name', { ascending: true });
  if (error) throw new Error(getReadableSupabaseError(error));
  return (data || []) as FamilyMember[];
}

export type MemberInput = Omit<FamilyMember, 'id' | 'family_id' | 'created_at' | 'updated_at'>;

export async function createFamilyMember(
  familyId: string,
  input: MemberInput & { father_id?: string | null; mother_id?: string | null }
): Promise<FamilyMember> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_members')
    .insert({
      ...input,
      family_id: familyId,
      full_name: input.full_name.trim(),
      birth_date: input.birth_date || null,
      death_date: input.is_alive ? null : input.death_date || null,
      death_place: input.is_alive ? null : input.death_place || null,
      father_id: input.father_id || null,
      mother_id: input.mother_id || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  const created = data as FamilyMember;
  try {
    await supabase.rpc('rpc_recalculate_family', { p_family_id: familyId });
  } catch {
    // Non-blocking fallback
  }
  await logActivity(familyId, 'create', 'member', `Menambahkan anggota baru: ${created.full_name}`, created.id);
  return created;
}

export async function updateFamilyMember(
  id: string,
  familyId: string,
  input: Partial<MemberInput & { father_id?: string | null; mother_id?: string | null }>
): Promise<FamilyMember> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const payload: Record<string, unknown> = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (value !== undefined) {
      if (rawKey === 'father_id' || rawKey === 'mother_id') {
        payload[rawKey] = value || null;
      } else {
        payload[rawKey] = value;
      }
    }
  }

  if (payload.full_name !== undefined && typeof payload.full_name === 'string') {
    payload.full_name = payload.full_name.trim();
  }
  if (payload.is_alive === true) {
    payload.death_date = null;
    payload.death_place = null;
  }

  if (Object.keys(payload).length === 0) {
    const { data: currentRow, error: fetchErr } = await supabase
      .from('family_members')
      .select('*')
      .eq('id', id)
      .eq('family_id', familyId)
      .single();

    if (fetchErr) throw new Error(getReadableSupabaseError(fetchErr));
    return currentRow as FamilyMember;
  }

  const { data, error } = await supabase
    .from('family_members')
    .update(payload)
    .eq('id', id)
    .eq('family_id', familyId)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  const updated = data as FamilyMember;
  try {
    await supabase.rpc('rpc_recalculate_family', { p_family_id: familyId });
  } catch {
    // Non-blocking fallback
  }
  await logActivity(familyId, 'update', 'member', `Memperbarui profil: ${updated.full_name}`, updated.id);
  return updated;
}

export async function upsertFamilyGeneration(input: {
  familyId: string;
  generationNumber: number;
  label: string;
  description?: string | null;
}): Promise<FamilyGeneration> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_generations')
    .upsert(
      {
        family_id: input.familyId,
        generation_number: input.generationNumber,
        label: input.label.trim(),
        description: input.description?.trim() || null,
      },
      { onConflict: 'family_id,generation_number' }
    )
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  const saved = data as FamilyGeneration;
  await logActivity(
    input.familyId,
    'update',
    'settings',
    `Mengatur generasi ${saved.generation_number}: ${saved.label}`,
    saved.id
  );
  return saved;
}

export async function deleteFamilyGeneration(
  id: string,
  familyId: string,
  label: string
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase
    .from('family_generations')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'settings', `Menghapus struktur generasi: ${label}`, id);
}

export async function updateFamilySettings(
  familyId: string,
  id: string | null,
  input: Partial<Omit<FamilySettings, 'id' | 'family_id' | 'created_at' | 'updated_at'>>
): Promise<FamilySettings> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const payload: Partial<Omit<FamilySettings, 'id' | 'created_at' | 'updated_at'>> = {
    ...input,
    family_id: familyId,
  };

  if (payload.family_name !== undefined) {
    payload.family_name = payload.family_name.trim() || 'Silsilah Keluarga Besar';
  }

  if (payload.logo_url !== undefined) {
    const trimmedLogo = payload.logo_url ? payload.logo_url.trim() : '';
    if (trimmedLogo && !isSafeHttpUrl(trimmedLogo)) {
      throw new Error('URL logo tidak valid. Gunakan protokol http:// atau https://.');
    }
    payload.logo_url = trimmedLogo || null;
  }

  let targetId = id;
  if (!targetId) {
    const existingRes = await supabase
      .from('family_settings')
      .select('id')
      .eq('family_id', familyId)
      .limit(1)
      .maybeSingle();

    if (existingRes.error) {
      throw new Error(getReadableSupabaseError(existingRes.error));
    }
    targetId = existingRes.data?.id || null;
  }

  let saved: FamilySettings | null = null;

  if (targetId) {
    const updateRes = await supabase
      .from('family_settings')
      .update(payload)
      .eq('id', targetId)
      .eq('family_id', familyId)
      .select()
      .maybeSingle();

    if (updateRes.error) {
      throw new Error(getReadableSupabaseError(updateRes.error));
    }
    saved = (updateRes.data as FamilySettings | null) || null;
  }

  if (!saved) {
    const insertPayload = {
      family_id: familyId,
      family_name: payload.family_name || 'Silsilah Keluarga Besar',
      description: payload.description ?? null,
      logo_url: payload.logo_url ?? null,
      generation_labels: payload.generation_labels || DEFAULT_GENERATION_LABELS,
      access_mode: payload.access_mode || 'private',
    };

    const insertRes = await supabase
      .from('family_settings')
      .insert(insertPayload)
      .select()
      .single();

    if (insertRes.error) {
      throw new Error(getReadableSupabaseError(insertRes.error));
    }
    saved = insertRes.data as FamilySettings;
  }

  // Sync identity fields back to families row (Admin only RLS permits this)
  const familyPatch: Partial<Pick<Family, 'name' | 'description' | 'logo_url' | 'allow_public_read'>> = {};
  if (payload.family_name !== undefined) familyPatch.name = saved.family_name;
  if (payload.description !== undefined) familyPatch.description = saved.description;
  if (payload.logo_url !== undefined) familyPatch.logo_url = saved.logo_url;
  if (payload.access_mode !== undefined) {
    familyPatch.allow_public_read = payload.access_mode === 'public';
  }
  if (Object.keys(familyPatch).length > 0) {
    await supabase.from('families').update(familyPatch).eq('id', familyId);
  }

  await logActivity(familyId, 'update', 'settings', 'Memperbarui pengaturan silsilah keluarga', saved.id);
  return saved;
}
