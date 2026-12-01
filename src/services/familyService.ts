import { getReadableSupabaseError, supabase } from '../lib/supabase';
import type {
  FamilyActivityLog,
  FamilyDocument,
  FamilyEvent,
  FamilyGalleryItem,
  FamilyMarriage,
  FamilyMember,
  FamilyRelationship,
  FamilySettings,
} from '../types/family';
import { isSafeHttpUrl } from '../utils/formatters';
import { DEFAULT_GENERATION_LABELS } from '../utils/kinship';

export interface FullFamilyDataset {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  marriages: FamilyMarriage[];
  events: FamilyEvent[];
  gallery: FamilyGalleryItem[];
  documents: FamilyDocument[];
  settings: FamilySettings | null;
  activityLogs: FamilyActivityLog[];
}

export async function logActivity(
  action_type: 'create' | 'update' | 'delete',
  entity_type: FamilyActivityLog['entity_type'],
  description: string,
  entity_id: string | null = null
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('family_activity_logs').insert({
      action_type,
      entity_type,
      entity_id,
      description: description.slice(0, 480),
    });
  } catch {
    // Non-blocking audit log
  }
}

export async function fetchAllFamilyData(): Promise<FullFamilyDataset> {
  if (!supabase) {
    throw new Error(getReadableSupabaseError(null));
  }

  const [
    membersRes,
    relRes,
    marriagesRes,
    eventsRes,
    eventMembersRes,
    galleryRes,
    galleryMembersRes,
    docsRes,
    settingsRes,
    logsRes,
  ] = await Promise.all([
    supabase.from('family_members').select('*').order('birth_date', { ascending: true, nullsFirst: false }),
    supabase.from('family_relationships').select('*').order('created_at', { ascending: true }),
    supabase.from('family_marriages').select('*').order('marriage_date', { ascending: true, nullsFirst: false }),
    supabase.from('family_events').select('*').order('event_date', { ascending: false }),
    supabase.from('family_event_members').select('*'),
    supabase.from('family_gallery').select('*').order('uploaded_at', { ascending: false }),
    supabase.from('family_gallery_members').select('*'),
    supabase.from('family_documents').select('*').order('created_at', { ascending: false }),
    supabase.from('family_settings').select('*').limit(1).maybeSingle(),
    supabase.from('family_activity_logs').select('*').order('created_at', { ascending: false }).limit(25),
  ]);

  const firstError =
    membersRes.error ||
    relRes.error ||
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

  return {
    members: (membersRes.data || []) as FamilyMember[],
    relationships: (relRes.data || []) as FamilyRelationship[],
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
    settings: (settingsRes.data as FamilySettings | null) || null,
    activityLogs: (logsRes.data || []) as FamilyActivityLog[],
  };
}

export type MemberInput = Omit<FamilyMember, 'id' | 'created_at' | 'updated_at'>;

export async function createFamilyMember(input: MemberInput): Promise<FamilyMember> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_members')
    .insert({
      ...input,
      full_name: input.full_name.trim(),
      birth_date: input.birth_date || null,
      death_date: input.is_alive ? null : input.death_date || null,
      death_place: input.is_alive ? null : input.death_place || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  const created = data as FamilyMember;
  await logActivity('create', 'member', `Menambahkan anggota baru: ${created.full_name}`, created.id);
  return created;
}

export async function updateFamilyMember(
  id: string,
  input: Partial<MemberInput>
): Promise<FamilyMember> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const payload = { ...input };
  if (payload.full_name !== undefined) {
    payload.full_name = payload.full_name.trim();
  }
  if (payload.is_alive === true) {
    payload.death_date = null;
    payload.death_place = null;
  }

  const { data, error } = await supabase
    .from('family_members')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  const updated = data as FamilyMember;
  await logActivity('update', 'member', `Memperbarui profil: ${updated.full_name}`, updated.id);
  return updated;
}

export async function updateFamilySettings(
  id: string | null,
  input: Partial<Omit<FamilySettings, 'id' | 'created_at' | 'updated_at'>>
): Promise<FamilySettings> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const payload: Partial<Omit<FamilySettings, 'id' | 'created_at' | 'updated_at'>> = {
    ...input,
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
      .order('created_at', { ascending: true })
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
      .select()
      .maybeSingle();

    if (updateRes.error) {
      throw new Error(getReadableSupabaseError(updateRes.error));
    }
    saved = (updateRes.data as FamilySettings | null) || null;
  }

  if (!saved) {
    const insertPayload = {
      family_name: payload.family_name || 'Silsilah Keluarga Besar',
      description: payload.description ?? null,
      logo_url: payload.logo_url ?? null,
      generation_labels: payload.generation_labels || DEFAULT_GENERATION_LABELS,
      access_mode: payload.access_mode || 'public',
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

  await logActivity('update', 'settings', 'Memperbarui pengaturan silsilah keluarga', saved.id);
  return saved;
}
