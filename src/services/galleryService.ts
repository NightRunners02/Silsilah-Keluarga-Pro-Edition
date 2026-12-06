import { getReadableSupabaseError, supabase } from '../lib/supabase';
import type {
  DocumentType,
  EventType,
  FamilyDocument,
  FamilyEvent,
  FamilyGalleryItem,
  GalleryCategory,
} from '../types/family';
import { logActivity } from './familyService';

export async function createGalleryItem(
  familyId: string,
  input: {
    title: string;
    description: string | null;
    image_url: string;
    category: GalleryCategory;
    event_date: string | null;
    member_ids: string[];
  }
): Promise<FamilyGalleryItem> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_gallery')
    .insert({
      family_id: familyId,
      title: input.title.trim(),
      description: input.description || null,
      image_url: input.image_url,
      category: input.category,
      event_date: input.event_date || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  if (input.member_ids.length > 0) {
    const links = input.member_ids.map((member_id) => ({
      family_id: familyId,
      gallery_id: data.id,
      member_id,
    }));
    await supabase.from('family_gallery_members').insert(links);
  }

  await logActivity(familyId, 'create', 'gallery', `Mengunggah foto galeri: ${data.title}`, data.id);
  return { ...(data as FamilyGalleryItem), member_ids: input.member_ids };
}

export async function deleteGalleryItem(
  id: string,
  familyId: string,
  title: string
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase
    .from('family_gallery')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'gallery', `Menghapus foto galeri: ${title}`, id);
}

export async function createFamilyDocument(
  familyId: string,
  input: {
    member_id: string | null;
    document_name: string;
    document_type: DocumentType;
    file_url: string;
    file_size: number | null;
    notes: string | null;
  }
): Promise<FamilyDocument> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_documents')
    .insert({
      ...input,
      family_id: familyId,
      document_name: input.document_name.trim(),
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'create', 'document', `Menambahkan dokumen: ${data.document_name}`, data.id);
  return data as FamilyDocument;
}

export async function deleteFamilyDocument(
  id: string,
  familyId: string,
  docName: string
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase
    .from('family_documents')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'document', `Menghapus dokumen: ${docName}`, id);
}

export async function createFamilyEvent(
  familyId: string,
  input: {
    title: string;
    description: string | null;
    event_date: string;
    event_type: EventType;
    location: string | null;
    member_ids: string[];
  }
): Promise<FamilyEvent> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_events')
    .insert({
      family_id: familyId,
      title: input.title.trim(),
      description: input.description || null,
      event_date: input.event_date,
      event_type: input.event_type,
      location: input.location || null,
    })
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  if (input.member_ids.length > 0) {
    const links = input.member_ids.map((member_id) => ({
      family_id: familyId,
      event_id: data.id,
      member_id,
    }));
    await supabase.from('family_event_members').insert(links);
  }

  await logActivity(familyId, 'create', 'event', `Menambahkan peristiwa sejarah: ${data.title}`, data.id);
  return { ...(data as FamilyEvent), member_ids: input.member_ids };
}

export async function updateFamilyEvent(
  id: string,
  familyId: string,
  input: {
    title: string;
    description: string | null;
    event_date: string;
    event_type: EventType;
    location: string | null;
    member_ids: string[];
  }
): Promise<FamilyEvent> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));

  const { data, error } = await supabase
    .from('family_events')
    .update({
      title: input.title.trim(),
      description: input.description || null,
      event_date: input.event_date,
      event_type: input.event_type,
      location: input.location || null,
    })
    .eq('id', id)
    .eq('family_id', familyId)
    .select()
    .single();

  if (error) throw new Error(getReadableSupabaseError(error));

  await supabase
    .from('family_event_members')
    .delete()
    .eq('event_id', id)
    .eq('family_id', familyId);
  if (input.member_ids.length > 0) {
    await supabase.from('family_event_members').insert(
      input.member_ids.map((member_id) => ({
        family_id: familyId,
        event_id: id,
        member_id,
      }))
    );
  }

  await logActivity(familyId, 'update', 'event', `Memperbarui peristiwa sejarah: ${data.title}`, id);
  return { ...(data as FamilyEvent), member_ids: input.member_ids };
}

export async function deleteFamilyEvent(
  id: string,
  familyId: string,
  title: string
): Promise<void> {
  if (!supabase) throw new Error(getReadableSupabaseError(null));
  const { error } = await supabase
    .from('family_events')
    .delete()
    .eq('id', id)
    .eq('family_id', familyId);
  if (error) throw new Error(getReadableSupabaseError(error));
  await logActivity(familyId, 'delete', 'event', `Menghapus peristiwa sejarah: ${title}`, id);
}
