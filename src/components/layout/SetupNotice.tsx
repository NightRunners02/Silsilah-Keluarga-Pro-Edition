import { AlertTriangle, Check, Copy, Database, ExternalLink, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { SUPABASE_URL, isSupabaseConfigured } from '../../lib/supabase';

interface SetupNoticeProps {
  error: string;
  onRetry: () => void;
}

const PROJECT_REF = SUPABASE_URL.replace('https://', '').split('.')[0];
const SQL_EDITOR_URL = `https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new`;

const RLS_FIX_SQL = `-- Jalankan skrip pembaruan SQL terpadu ini di Supabase SQL Editor
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE IF EXISTS public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_marriages ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_event_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_gallery ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_gallery_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.family_activity_logs ENABLE ROW LEVEL SECURITY;

ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS family_name TEXT NOT NULL DEFAULT 'Silsilah Keluarga Besar';
ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS generation_labels JSONB NOT NULL DEFAULT '{"1":"Buyut / Leluhur","2":"Kakek & Nenek","3":"Ayah & Ibu","4":"Anak","5":"Cucu","6":"Cicit"}'::jsonb;
ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'public';
ALTER TABLE IF EXISTS public.family_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

INSERT INTO public.family_settings (family_name, description)
SELECT 'Silsilah Keluarga Besar', 'Pustaka dokumentasi nasab, sejarah, dan memori lintas generasi.'
WHERE to_regclass('public.family_settings') IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM public.family_settings);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_select_family_members') THEN
    CREATE POLICY "public_select_family_members" ON public.family_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_members" ON public.family_members FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(full_name)) >= 1);
    CREATE POLICY "public_update_family_members" ON public.family_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(full_name)) >= 1);
    CREATE POLICY "public_delete_family_members" ON public.family_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_select_family_relationships') THEN
    CREATE POLICY "public_select_family_relationships" ON public.family_relationships FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_relationships" ON public.family_relationships FOR INSERT TO anon, authenticated WITH CHECK (person_id <> related_person_id);
    CREATE POLICY "public_update_family_relationships" ON public.family_relationships FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_id <> related_person_id);
    CREATE POLICY "public_delete_family_relationships" ON public.family_relationships FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_select_family_marriages') THEN
    CREATE POLICY "public_select_family_marriages" ON public.family_marriages FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_marriages" ON public.family_marriages FOR INSERT TO anon, authenticated WITH CHECK (person_one_id <> person_two_id);
    CREATE POLICY "public_update_family_marriages" ON public.family_marriages FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_one_id <> person_two_id);
    CREATE POLICY "public_delete_family_marriages" ON public.family_marriages FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_select_family_events') THEN
    CREATE POLICY "public_select_family_events" ON public.family_events FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_events" ON public.family_events FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1);
    CREATE POLICY "public_update_family_events" ON public.family_events FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
    CREATE POLICY "public_delete_family_events" ON public.family_events FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_select_family_event_members') THEN
    CREATE POLICY "public_select_family_event_members" ON public.family_event_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_event_members" ON public.family_event_members FOR INSERT TO anon, authenticated WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
    CREATE POLICY "public_update_family_event_members" ON public.family_event_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
    CREATE POLICY "public_delete_family_event_members" ON public.family_event_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_select_family_gallery') THEN
    CREATE POLICY "public_select_family_gallery" ON public.family_gallery FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_gallery" ON public.family_gallery FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1 AND char_length(trim(image_url)) >= 1);
    CREATE POLICY "public_update_family_gallery" ON public.family_gallery FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
    CREATE POLICY "public_delete_family_gallery" ON public.family_gallery FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_select_family_gallery_members') THEN
    CREATE POLICY "public_select_family_gallery_members" ON public.family_gallery_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_gallery_members" ON public.family_gallery_members FOR INSERT TO anon, authenticated WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
    CREATE POLICY "public_update_family_gallery_members" ON public.family_gallery_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
    CREATE POLICY "public_delete_family_gallery_members" ON public.family_gallery_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_select_family_documents') THEN
    CREATE POLICY "public_select_family_documents" ON public.family_documents FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_documents" ON public.family_documents FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(document_name)) >= 1 AND char_length(trim(file_url)) >= 1);
    CREATE POLICY "public_update_family_documents" ON public.family_documents FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(document_name)) >= 1);
    CREATE POLICY "public_delete_family_documents" ON public.family_documents FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_select_family_settings') THEN
    CREATE POLICY "public_select_family_settings" ON public.family_settings FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_settings" ON public.family_settings FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(family_name)) >= 1);
    CREATE POLICY "public_update_family_settings" ON public.family_settings FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(family_name)) >= 1);
    CREATE POLICY "public_delete_family_settings" ON public.family_settings FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_select_family_activity_logs') THEN
    CREATE POLICY "public_select_family_activity_logs" ON public.family_activity_logs FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
    CREATE POLICY "public_insert_family_activity_logs" ON public.family_activity_logs FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(description)) >= 1);
    CREATE POLICY "public_delete_family_activity_logs" ON public.family_activity_logs FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  END IF;
END $$;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('family-photos', 'family-photos', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('family-gallery', 'family-gallery', TRUE, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('family-documents', 'family-documents', FALSE, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'buckets' AND policyname = 'storage_public_read_buckets') THEN
    CREATE POLICY "storage_public_read_buckets" ON storage.buckets FOR SELECT TO anon, authenticated USING (id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_read_photos') THEN
    CREATE POLICY "storage_public_read_photos" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_insert_files') THEN
    CREATE POLICY "storage_public_insert_files" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_update_files') THEN
    CREATE POLICY "storage_public_update_files" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents')) WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_delete_files') THEN
    CREATE POLICY "storage_public_delete_files" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
END $$;`;

export function SetupNotice({ error, onRetry }: SetupNoticeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = isSupabaseConfigured
      ? RLS_FIX_SQL
      : `VITE_SUPABASE_URL="${SUPABASE_URL}"\nVITE_SUPABASE_ANON_KEY="ISI_ANON_KEY_PROYEK_ANDA"`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="mb-6 rounded-xl border border-[#D8C9B4] bg-[#FCF9F2] p-5 text-[#1A241E]">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className="mt-0.5 rounded-lg bg-[#7A5C43]/10 p-2 text-[#7A5C43] shrink-0">
            {isSupabaseConfigured ? (
              <Database className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-serif text-base font-semibold text-[#1B3B2B]">
              {isSupabaseConfigured
                ? 'Database Supabase Memerlukan Penyiapan Tabel / Kebijakan RLS'
                : 'Environment Supabase Belum Terhubung'}
            </h3>
            <p className="mt-1 text-sm text-[#49574F]">{error}</p>
            <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-[#E4DFD5] bg-white p-3 font-mono text-[11px] text-[#34423A]">
              {isSupabaseConfigured ? (
                <pre className="whitespace-pre-wrap">{RLS_FIX_SQL}</pre>
              ) : (
                <pre className="whitespace-pre-wrap">
                  {`1. Tambahkan environment variable di Vercel (Project Settings -> Environment Variables) atau file .env:\n   VITE_SUPABASE_URL="${SUPABASE_URL}"\n   VITE_SUPABASE_ANON_KEY="ISI_ANON_KEY_PROYEK_ANDA"\n2. Jika deploy di Vercel, lakukan Redeploy setelah menambahkan Environment Variables.\n3. Jalankan skrip SQL terpadu di supabase/migrations/001_family_tree_schema.sql pada Supabase SQL Editor.`}
                </pre>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 rounded-lg border border-[#D5CEC2] bg-white px-3.5 py-2 text-xs font-medium text-[#1A241E] transition-colors hover:bg-[#F3EFE6] whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#1B3B2B]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied
              ? 'Tersalin'
              : isSupabaseConfigured
              ? 'Salin SQL Perbaikan RLS'
              : 'Salin Format .env'}
          </button>

          {isSupabaseConfigured && (
            <a
              href={SQL_EDITOR_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5CEC2] bg-white px-3.5 py-2 text-xs font-medium text-[#7A5C43] transition-colors hover:bg-[#F3EFE6] whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka SQL Editor</span>
            </a>
          )}

          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1B3B2B] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#142D20] whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang Koneksi
          </button>
        </div>
      </div>
    </div>
  );
}
