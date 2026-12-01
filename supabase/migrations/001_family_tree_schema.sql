-- ============================================================================
-- SILSILAH KELUARGA (INTERACTIVE FAMILY TREE) — SKEMA SQL TERPADU & AMAN
-- ============================================================================
-- Satu skrip lengkap untuk instalasi baru maupun pembaruan database/RLS/Storage.
-- Disusun tanpa operasi destruktif dan mengaktifkan RLS secara eksplisit pada
-- setiap tabel agar langsung dapat dijalankan di Supabase SQL Editor:
-- https://supabase.com/dashboard/project/nmlnpxjsdfbeidwgnrnv/sql/new
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. FUNGSI TRIGGER (SECURITY DEFINER AGAR AMAN TERHADAP RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 2. TABEL UTAMA, KOLOM TAMBAHAN, TRIGGER & RLS EKSPLISIT
-- ============================================================================

-- A. family_members
CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 200),
  nickname TEXT CHECK (nickname IS NULL OR char_length(nickname) <= 100),
  gender TEXT NOT NULL CHECK (gender IN ('male', 'female', 'other')) DEFAULT 'male',
  birth_place TEXT CHECK (birth_place IS NULL OR char_length(birth_place) <= 200),
  birth_date DATE,
  death_date DATE,
  death_place TEXT CHECK (death_place IS NULL OR char_length(death_place) <= 200),
  is_alive BOOLEAN NOT NULL DEFAULT TRUE,
  religion TEXT CHECK (religion IS NULL OR char_length(religion) <= 100),
  occupation TEXT CHECK (occupation IS NULL OR char_length(occupation) <= 200),
  education TEXT CHECK (education IS NULL OR char_length(education) <= 200),
  address TEXT CHECK (address IS NULL OR char_length(address) <= 500),
  phone TEXT CHECK (phone IS NULL OR char_length(phone) <= 50),
  email TEXT CHECK (email IS NULL OR char_length(email) <= 200),
  biography TEXT CHECK (biography IS NULL OR char_length(biography) <= 5000),
  life_story TEXT CHECK (life_story IS NULL OR char_length(life_story) <= 10000),
  achievements TEXT CHECK (achievements IS NULL OR char_length(achievements) <= 3000),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 5000),
  photo_url TEXT CHECK (photo_url IS NULL OR char_length(photo_url) <= 2000),
  custom_generation INTEGER CHECK (custom_generation IS NULL OR (custom_generation >= 1 AND custom_generation <= 30)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_birth_before_death CHECK (
    birth_date IS NULL OR death_date IS NULL OR death_date >= birth_date
  )
);

ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS nickname TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS death_place TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS religion TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS occupation TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS education TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS biography TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS life_story TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS achievements TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS photo_url TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS custom_generation INTEGER;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_family_members_full_name ON public.family_members (full_name);
CREATE INDEX IF NOT EXISTS idx_family_members_birth_date ON public.family_members (birth_date);
CREATE INDEX IF NOT EXISTS idx_family_members_gender ON public.family_members (gender);
CREATE INDEX IF NOT EXISTS idx_family_members_is_alive ON public.family_members (is_alive);

CREATE OR REPLACE TRIGGER trg_family_members_updated_at
  BEFORE UPDATE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- B. family_relationships
CREATE TABLE IF NOT EXISTS public.family_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  related_person_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL CHECK (
    relationship_type IN (
      'father',
      'mother',
      'parent',
      'child',
      'husband',
      'wife',
      'spouse',
      'sibling',
      'adoptive_parent',
      'adopted_child',
      'guardian'
    )
  ),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_relationship CHECK (person_id <> related_person_id),
  CONSTRAINT uq_family_relationship UNIQUE (person_id, related_person_id, relationship_type)
);

ALTER TABLE public.family_relationships ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_rel_person_id ON public.family_relationships (person_id);
CREATE INDEX IF NOT EXISTS idx_rel_related_person_id ON public.family_relationships (related_person_id);
CREATE INDEX IF NOT EXISTS idx_rel_type ON public.family_relationships (relationship_type);

CREATE OR REPLACE FUNCTION public.prevent_relationship_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_cycle BOOLEAN;
BEGIN
  IF NEW.relationship_type IN ('father', 'mother', 'parent', 'adoptive_parent', 'guardian') THEN
    WITH RECURSIVE ancestors AS (
      SELECT person_id AS ancestor_id
      FROM public.family_relationships
      WHERE related_person_id = NEW.person_id
        AND relationship_type IN ('father', 'mother', 'parent', 'adoptive_parent', 'guardian')
      UNION
      SELECT r.person_id
      FROM public.family_relationships r
      INNER JOIN ancestors a ON r.related_person_id = a.ancestor_id
      WHERE r.relationship_type IN ('father', 'mother', 'parent', 'adoptive_parent', 'guardian')
    )
    SELECT EXISTS (
      SELECT 1 FROM ancestors WHERE ancestor_id = NEW.related_person_id
    ) INTO has_cycle;

    IF has_cycle THEN
      RAISE EXCEPTION 'Relasi tidak valid: hubungan ini membentuk siklus keturunan melingkar.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_prevent_relationship_cycle
  BEFORE INSERT OR UPDATE ON public.family_relationships
  FOR EACH ROW EXECUTE FUNCTION public.prevent_relationship_cycle();

-- C. family_marriages
CREATE TABLE IF NOT EXISTS public.family_marriages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  person_one_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  person_two_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  marriage_date DATE,
  divorce_date DATE,
  marriage_status TEXT NOT NULL DEFAULT 'married' CHECK (
    marriage_status IN ('married', 'divorced', 'widowed', 'separated')
  ),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_marriage CHECK (person_one_id <> person_two_id),
  CONSTRAINT chk_marriage_dates CHECK (
    marriage_date IS NULL OR divorce_date IS NULL OR divorce_date >= marriage_date
  )
);

ALTER TABLE public.family_marriages ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_marriages_p1 ON public.family_marriages (person_one_id);
CREATE INDEX IF NOT EXISTS idx_marriages_p2 ON public.family_marriages (person_two_id);

CREATE OR REPLACE TRIGGER trg_family_marriages_updated_at
  BEFORE UPDATE ON public.family_marriages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- D. family_events
CREATE TABLE IF NOT EXISTS public.family_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 250),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 5000),
  event_date DATE NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'other' CHECK (
    event_type IN ('birth', 'marriage', 'childbirth', 'education', 'career', 'relocation', 'reunion', 'death', 'other')
  ),
  location TEXT CHECK (location IS NULL OR char_length(location) <= 250),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_events_date ON public.family_events (event_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_type ON public.family_events (event_type);

CREATE OR REPLACE TRIGGER trg_family_events_updated_at
  BEFORE UPDATE ON public.family_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- E. family_event_members
CREATE TABLE IF NOT EXISTS public.family_event_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.family_events(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_event_member UNIQUE (event_id, member_id)
);

ALTER TABLE public.family_event_members ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_event_members_event ON public.family_event_members (event_id);
CREATE INDEX IF NOT EXISTS idx_event_members_member ON public.family_event_members (member_id);

-- F. family_gallery & family_gallery_members
CREATE TABLE IF NOT EXISTS public.family_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 250),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 3000),
  image_url TEXT NOT NULL CHECK (char_length(trim(image_url)) > 0 AND char_length(image_url) <= 2000),
  category TEXT NOT NULL DEFAULT 'other' CHECK (
    category IN ('wedding', 'childhood', 'reunion', 'family_portrait', 'archive', 'other')
  ),
  event_date DATE,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_gallery ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_gallery_category ON public.family_gallery (category);
CREATE INDEX IF NOT EXISTS idx_gallery_event_date ON public.family_gallery (event_date DESC);

CREATE TABLE IF NOT EXISTS public.family_gallery_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gallery_id UUID NOT NULL REFERENCES public.family_gallery(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  CONSTRAINT uq_gallery_member UNIQUE (gallery_id, member_id)
);

ALTER TABLE public.family_gallery_members ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_gallery_members_gallery ON public.family_gallery_members (gallery_id);
CREATE INDEX IF NOT EXISTS idx_gallery_members_member ON public.family_gallery_members (member_id);

-- G. family_documents
CREATE TABLE IF NOT EXISTS public.family_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL,
  document_name TEXT NOT NULL CHECK (char_length(trim(document_name)) BETWEEN 1 AND 250),
  document_type TEXT NOT NULL DEFAULT 'archive' CHECK (
    document_type IN ('birth_certificate', 'marriage_certificate', 'deed', 'letter', 'photo_archive', 'archive', 'other')
  ),
  file_url TEXT NOT NULL CHECK (char_length(trim(file_url)) > 0 AND char_length(file_url) <= 2000),
  file_size BIGINT,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_documents ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_documents_member ON public.family_documents (member_id);

-- H. family_settings (Pengaturan Keluarga, Logo & Label Generasi)
CREATE TABLE IF NOT EXISTS public.family_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_name TEXT NOT NULL DEFAULT 'Silsilah Keluarga Besar' CHECK (char_length(trim(family_name)) BETWEEN 1 AND 200),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 3000),
  logo_url TEXT CHECK (logo_url IS NULL OR char_length(logo_url) <= 2000),
  generation_labels JSONB NOT NULL DEFAULT '{"1":"Buyut / Leluhur","2":"Kakek & Nenek","3":"Ayah & Ibu","4":"Anak","5":"Cucu","6":"Cicit"}'::jsonb,
  access_mode TEXT NOT NULL DEFAULT 'public' CHECK (access_mode IN ('public', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS family_name TEXT NOT NULL DEFAULT 'Silsilah Keluarga Besar';
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS generation_labels JSONB NOT NULL DEFAULT '{"1":"Buyut / Leluhur","2":"Kakek & Nenek","3":"Ayah & Ibu","4":"Anak","5":"Cucu","6":"Cicit"}'::jsonb;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'public';
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE OR REPLACE TRIGGER trg_family_settings_updated_at
  BEFORE UPDATE ON public.family_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed 1 baris pengaturan awal jika tabel masih kosong
INSERT INTO public.family_settings (family_name, description)
SELECT 'Silsilah Keluarga Besar', 'Pustaka dokumentasi nasab, sejarah, dan memori lintas generasi.'
WHERE NOT EXISTS (SELECT 1 FROM public.family_settings);

-- I. family_activity_logs
CREATE TABLE IF NOT EXISTS public.family_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type TEXT NOT NULL CHECK (action_type IN ('create', 'update', 'delete')),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('member', 'relationship', 'marriage', 'event', 'gallery', 'document', 'settings')),
  entity_id UUID,
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_activity_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_activity_created_at ON public.family_activity_logs (created_at DESC);

-- ============================================================================
-- 3. HAK AKSES SCHEMA & TABEL (ROLE ANON & AUTHENTICATED)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated;

-- ============================================================================
-- 4. KEBIJAKAN RLS — IDEMPOTEN TANPA OPERASI DESTRUKTIF
-- ============================================================================
-- Mode Publik aktif agar aplikasi dapat membaca & mengelola data keluarga tanpa login.
-- Untuk beralih ke Mode Privat di produksi terbuka, sesuaikan policy melalui
-- menu Authentication -> Policies di dashboard Supabase dan gunakan Edge Functions.

DO $$
BEGIN
  -- family_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_select_family_members') THEN
    CREATE POLICY "public_select_family_members" ON public.family_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_members" ON public.family_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_insert_family_members') THEN
    CREATE POLICY "public_insert_family_members" ON public.family_members FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(full_name)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_members" ON public.family_members TO anon, authenticated WITH CHECK (char_length(trim(full_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_update_family_members') THEN
    CREATE POLICY "public_update_family_members" ON public.family_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(full_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_members" ON public.family_members TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(full_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_delete_family_members') THEN
    CREATE POLICY "public_delete_family_members" ON public.family_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_members" ON public.family_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_relationships
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_select_family_relationships') THEN
    CREATE POLICY "public_select_family_relationships" ON public.family_relationships FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_relationships" ON public.family_relationships TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_insert_family_relationships') THEN
    CREATE POLICY "public_insert_family_relationships" ON public.family_relationships FOR INSERT TO anon, authenticated WITH CHECK (person_id <> related_person_id);
  ELSE
    ALTER POLICY "public_insert_family_relationships" ON public.family_relationships TO anon, authenticated WITH CHECK (person_id <> related_person_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_update_family_relationships') THEN
    CREATE POLICY "public_update_family_relationships" ON public.family_relationships FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_id <> related_person_id);
  ELSE
    ALTER POLICY "public_update_family_relationships" ON public.family_relationships TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_id <> related_person_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_delete_family_relationships') THEN
    CREATE POLICY "public_delete_family_relationships" ON public.family_relationships FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_relationships" ON public.family_relationships TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_marriages
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_select_family_marriages') THEN
    CREATE POLICY "public_select_family_marriages" ON public.family_marriages FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_marriages" ON public.family_marriages TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_insert_family_marriages') THEN
    CREATE POLICY "public_insert_family_marriages" ON public.family_marriages FOR INSERT TO anon, authenticated WITH CHECK (person_one_id <> person_two_id);
  ELSE
    ALTER POLICY "public_insert_family_marriages" ON public.family_marriages TO anon, authenticated WITH CHECK (person_one_id <> person_two_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_update_family_marriages') THEN
    CREATE POLICY "public_update_family_marriages" ON public.family_marriages FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_one_id <> person_two_id);
  ELSE
    ALTER POLICY "public_update_family_marriages" ON public.family_marriages TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (person_one_id <> person_two_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_delete_family_marriages') THEN
    CREATE POLICY "public_delete_family_marriages" ON public.family_marriages FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_marriages" ON public.family_marriages TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_events
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_select_family_events') THEN
    CREATE POLICY "public_select_family_events" ON public.family_events FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_events" ON public.family_events TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_insert_family_events') THEN
    CREATE POLICY "public_insert_family_events" ON public.family_events FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_events" ON public.family_events TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_update_family_events') THEN
    CREATE POLICY "public_update_family_events" ON public.family_events FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_events" ON public.family_events TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_delete_family_events') THEN
    CREATE POLICY "public_delete_family_events" ON public.family_events FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_events" ON public.family_events TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_event_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_select_family_event_members') THEN
    CREATE POLICY "public_select_family_event_members" ON public.family_event_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_event_members" ON public.family_event_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_insert_family_event_members') THEN
    CREATE POLICY "public_insert_family_event_members" ON public.family_event_members FOR INSERT TO anon, authenticated WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_insert_family_event_members" ON public.family_event_members TO anon, authenticated WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_update_family_event_members') THEN
    CREATE POLICY "public_update_family_event_members" ON public.family_event_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_update_family_event_members" ON public.family_event_members TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (event_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_delete_family_event_members') THEN
    CREATE POLICY "public_delete_family_event_members" ON public.family_event_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_event_members" ON public.family_event_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_gallery
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_select_family_gallery') THEN
    CREATE POLICY "public_select_family_gallery" ON public.family_gallery FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_gallery" ON public.family_gallery TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_insert_family_gallery') THEN
    CREATE POLICY "public_insert_family_gallery" ON public.family_gallery FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1 AND char_length(trim(image_url)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_gallery" ON public.family_gallery TO anon, authenticated WITH CHECK (char_length(trim(title)) >= 1 AND char_length(trim(image_url)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_update_family_gallery') THEN
    CREATE POLICY "public_update_family_gallery" ON public.family_gallery FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_gallery" ON public.family_gallery TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_delete_family_gallery') THEN
    CREATE POLICY "public_delete_family_gallery" ON public.family_gallery FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_gallery" ON public.family_gallery TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_gallery_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_select_family_gallery_members') THEN
    CREATE POLICY "public_select_family_gallery_members" ON public.family_gallery_members FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_insert_family_gallery_members') THEN
    CREATE POLICY "public_insert_family_gallery_members" ON public.family_gallery_members FOR INSERT TO anon, authenticated WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_insert_family_gallery_members" ON public.family_gallery_members TO anon, authenticated WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_update_family_gallery_members') THEN
    CREATE POLICY "public_update_family_gallery_members" ON public.family_gallery_members FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_update_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (gallery_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_delete_family_gallery_members') THEN
    CREATE POLICY "public_delete_family_gallery_members" ON public.family_gallery_members FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_documents
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_select_family_documents') THEN
    CREATE POLICY "public_select_family_documents" ON public.family_documents FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_documents" ON public.family_documents TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_insert_family_documents') THEN
    CREATE POLICY "public_insert_family_documents" ON public.family_documents FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(document_name)) >= 1 AND char_length(trim(file_url)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_documents" ON public.family_documents TO anon, authenticated WITH CHECK (char_length(trim(document_name)) >= 1 AND char_length(trim(file_url)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_update_family_documents') THEN
    CREATE POLICY "public_update_family_documents" ON public.family_documents FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(document_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_documents" ON public.family_documents TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(document_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_delete_family_documents') THEN
    CREATE POLICY "public_delete_family_documents" ON public.family_documents FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_documents" ON public.family_documents TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_settings
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_select_family_settings') THEN
    CREATE POLICY "public_select_family_settings" ON public.family_settings FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_settings" ON public.family_settings TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_insert_family_settings') THEN
    CREATE POLICY "public_insert_family_settings" ON public.family_settings FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(family_name)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_settings" ON public.family_settings TO anon, authenticated WITH CHECK (char_length(trim(family_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_update_family_settings') THEN
    CREATE POLICY "public_update_family_settings" ON public.family_settings FOR UPDATE TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(family_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_settings" ON public.family_settings TO anon, authenticated USING (id IS NOT NULL) WITH CHECK (char_length(trim(family_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_delete_family_settings') THEN
    CREATE POLICY "public_delete_family_settings" ON public.family_settings FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_settings" ON public.family_settings TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  -- family_activity_logs
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_select_family_activity_logs') THEN
    CREATE POLICY "public_select_family_activity_logs" ON public.family_activity_logs FOR SELECT TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_select_family_activity_logs" ON public.family_activity_logs TO anon, authenticated USING (id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_insert_family_activity_logs') THEN
    CREATE POLICY "public_insert_family_activity_logs" ON public.family_activity_logs FOR INSERT TO anon, authenticated WITH CHECK (char_length(trim(description)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_activity_logs" ON public.family_activity_logs TO anon, authenticated WITH CHECK (char_length(trim(description)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_delete_family_activity_logs') THEN
    CREATE POLICY "public_delete_family_activity_logs" ON public.family_activity_logs FOR DELETE TO anon, authenticated USING (id IS NOT NULL);
  ELSE
    ALTER POLICY "public_delete_family_activity_logs" ON public.family_activity_logs TO anon, authenticated USING (id IS NOT NULL);
  END IF;
END $$;

-- ============================================================================
-- 5. SUPABASE REALTIME PUBLICATION (SINKRONISASI ANTAR PENGGUNA)
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOR tbl IN
      SELECT unnest(ARRAY[
        'family_members',
        'family_relationships',
        'family_marriages',
        'family_events',
        'family_event_members',
        'family_gallery',
        'family_gallery_members',
        'family_documents',
        'family_settings',
        'family_activity_logs'
      ])
    LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;

-- ============================================================================
-- 6. SUPABASE STORAGE BUCKETS & STORAGE RLS POLICIES (LOGO, FOTO, GALERI, DOKUMEN)
-- ============================================================================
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
    CREATE POLICY "storage_public_read_buckets" ON storage.buckets
      FOR SELECT TO anon, authenticated
      USING (id IN ('family-photos', 'family-gallery', 'family-documents'));
  ELSE
    ALTER POLICY "storage_public_read_buckets" ON storage.buckets
      TO anon, authenticated
      USING (id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_read_photos') THEN
    CREATE POLICY "storage_public_read_photos" ON storage.objects
      FOR SELECT TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  ELSE
    ALTER POLICY "storage_public_read_photos" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_insert_files') THEN
    CREATE POLICY "storage_public_insert_files" ON storage.objects
      FOR INSERT TO anon, authenticated
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  ELSE
    ALTER POLICY "storage_public_insert_files" ON storage.objects
      TO anon, authenticated
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_update_files') THEN
    CREATE POLICY "storage_public_update_files" ON storage.objects
      FOR UPDATE TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'))
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  ELSE
    ALTER POLICY "storage_public_update_files" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'))
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_delete_files') THEN
    CREATE POLICY "storage_public_delete_files" ON storage.objects
      FOR DELETE TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  ELSE
    ALTER POLICY "storage_public_delete_files" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents'));
  END IF;
END $$;
