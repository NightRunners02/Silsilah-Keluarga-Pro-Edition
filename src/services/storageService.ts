import { getReadableSupabaseError, supabase } from '../lib/supabase';

export type StorageBucket = 'family-photos' | 'family-gallery' | 'family-documents';

const BUCKET_RULES: Record<
  StorageBucket,
  { maxSizeBytes: number; allowedTypes: string[]; label: string }
> = {
  'family-photos': {
    maxSizeBytes: 5 * 1024 * 1024,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    label: 'JPG, PNG, WEBP, atau GIF maksimal 5 MB',
  },
  'family-gallery': {
    maxSizeBytes: 8 * 1024 * 1024,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
    label: 'JPG, PNG, WEBP, atau GIF maksimal 8 MB',
  },
  'family-documents': {
    maxSizeBytes: 10 * 1024 * 1024,
    allowedTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain'],
    label: 'PDF, JPG, PNG, WEBP, atau TXT maksimal 10 MB',
  },
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  txt: 'text/plain',
};

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/x-png': 'image/png',
};

function resolveMimeType(file: File, ext: string): string {
  const raw = (file.type || '').trim().toLowerCase();
  if (raw) {
    return MIME_ALIASES[raw] || raw;
  }
  return EXT_TO_MIME[ext] || '';
}

export async function uploadFileToSupabase(
  bucket: StorageBucket,
  file: File,
  folder = 'uploads',
  familyId?: string | null
): Promise<{ url: string; path: string }> {
  if (!supabase) {
    throw new Error('Koneksi Supabase belum terkonfigurasi.');
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const mimeType = resolveMimeType(file, ext);
  const rule = BUCKET_RULES[bucket];

  if (!mimeType || !rule.allowedTypes.includes(mimeType)) {
    throw new Error(`Format berkas tidak didukung. Gunakan ${rule.label}.`);
  }
  if (file.size > rule.maxSizeBytes) {
    throw new Error(`Ukuran berkas terlalu besar. Batas maksimal: ${rule.label}.`);
  }

  const safeExt = ext || (mimeType === 'application/pdf' ? 'pdf' : mimeType.split('/')[1] || 'bin');
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
  const safePath = familyId
    ? `${familyId}/${cleanFolder}/${uniqueId}.${safeExt}`
    : `${cleanFolder}/${uniqueId}.${safeExt}`;

  const { error: uploadError } = await supabase.storage.from(bucket).upload(safePath, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: mimeType,
  });

  if (uploadError) {
    const rawMsg = (uploadError.message || '').toLowerCase();
    if (rawMsg.includes('bucket') && rawMsg.includes('not found')) {
      throw new Error(
        `Bucket Storage "${bucket}" belum dibuat di Supabase. Jalankan skrip SQL pada supabase/migrations/001_family_tree_schema.sql terlebih dahulu.`
      );
    }
    throw new Error(`Gagal mengunggah berkas: ${getReadableSupabaseError(uploadError)}`);
  }

  if (bucket === 'family-documents') {
    const { data: signedData, error: signedErr } = await supabase.storage
      .from(bucket)
      .createSignedUrl(safePath, 60 * 60 * 24 * 365);

    if (!signedErr && signedData?.signedUrl) {
      return { url: signedData.signedUrl, path: safePath };
    }
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(safePath);
  return { url: data.publicUrl, path: safePath };
}
