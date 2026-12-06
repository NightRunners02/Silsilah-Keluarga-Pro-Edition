-- ============================================================================
-- SILSILAH KELUARGA — SKEMA SQL TERPADU, MULTI-KELUARGA & RBAC RLS SUPABASE
-- ============================================================================
-- Skrip migrasi aman (idempoten & non-destruktif):
-- - Tidak menghapus tabel, kolom, maupun data yang sudah ada.
-- - Mengaktifkan Row Level Security (RLS) secara eksplisit pada seluruh tabel.
-- - Menambahkan pemisahan pohon keluarga berbasis `family_id`.
-- - Mengimplementasikan autentikasi & hak akses berbasis peran di database:
--   1. Admin          : kelola seluruh keluarga, user, kepala keluarga, generasi & pengaturan
--   2. Kepala Keluarga: kelola penuh hanya keluarga yang menjadi tanggung jawabnya
--   3. Anggota / Tamu : hanya baca (read-only) untuk keluarganya masing-masing
-- Jalankan di Supabase SQL Editor:
-- https://supabase.com/dashboard/project/nmlnpxjsdfbeidwgnrnv/sql/new
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. FUNGSI TRIGGER DASAR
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
-- 2. TABEL KELUARGA (PEMISAHAN POHON KELUARGA)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  slug TEXT UNIQUE,
  description TEXT CHECK (description IS NULL OR char_length(description) <= 3000),
  logo_url TEXT CHECK (logo_url IS NULL OR char_length(logo_url) <= 2000),
  head_member_id UUID,
  head_name TEXT CHECK (head_name IS NULL OR char_length(head_name) <= 200),
  allow_public_read BOOLEAN NOT NULL DEFAULT TRUE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_families_is_default ON public.families (is_default);

CREATE OR REPLACE TRIGGER trg_families_updated_at
  BEFORE UPDATE ON public.families
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Pastikan minimal ada 1 keluarga bawaan tanpa menghapus data lama
INSERT INTO public.families (name, slug, description, allow_public_read, is_default)
SELECT
  COALESCE(
    (SELECT fs.family_name FROM public.family_settings fs ORDER BY fs.created_at ASC LIMIT 1),
    'Silsilah Keluarga Besar'
  ),
  'keluarga-utama',
  COALESCE(
    (SELECT fs.description FROM public.family_settings fs ORDER BY fs.created_at ASC LIMIT 1),
    'Pustaka dokumentasi nasab, sejarah, dan memori lintas generasi.'
  ),
  TRUE,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.families);

-- ============================================================================
-- 3. TABEL DATA KELUARGA + KOLOM family_id + BACKFILL AMAN
-- ============================================================================

-- A. family_members
CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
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
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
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
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS father_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS mother_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS generation_number INTEGER;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS generation_conflict BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS generation_conflict_note TEXT;
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS marital_status TEXT NOT NULL DEFAULT 'unmarried';
ALTER TABLE public.family_members ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_members'::regclass
      AND conname = 'chk_family_members_marital_status'
  ) THEN
    ALTER TABLE public.family_members
      ADD CONSTRAINT chk_family_members_marital_status CHECK (
        marital_status IN ('unmarried', 'married', 'divorced', 'widowed', 'separated')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_members'::regclass
      AND conname = 'chk_family_members_diff_parents'
  ) THEN
    ALTER TABLE public.family_members
      ADD CONSTRAINT chk_family_members_diff_parents CHECK (
        (father_id IS NULL OR father_id <> id)
        AND (mother_id IS NULL OR mother_id <> id)
        AND (father_id IS NULL OR mother_id IS NULL OR father_id <> mother_id)
      );
  END IF;
END $$;

UPDATE public.family_members
SET family_id = (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
WHERE family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_family_members_family_id ON public.family_members (family_id);
CREATE INDEX IF NOT EXISTS idx_family_members_full_name ON public.family_members (full_name);
CREATE INDEX IF NOT EXISTS idx_family_members_birth_date ON public.family_members (birth_date);
CREATE INDEX IF NOT EXISTS idx_family_members_gender ON public.family_members (gender);
CREATE INDEX IF NOT EXISTS idx_family_members_is_alive ON public.family_members (is_alive);
CREATE INDEX IF NOT EXISTS idx_family_members_father_id ON public.family_members (father_id);
CREATE INDEX IF NOT EXISTS idx_family_members_mother_id ON public.family_members (mother_id);
CREATE INDEX IF NOT EXISTS idx_family_members_generation_number ON public.family_members (generation_number);
CREATE INDEX IF NOT EXISTS idx_family_members_marital_status ON public.family_members (marital_status);

CREATE OR REPLACE TRIGGER trg_family_members_updated_at
  BEFORE UPDATE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- B. family_generations (Struktur generasi per keluarga)
CREATE TABLE IF NOT EXISTS public.family_generations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  generation_number INTEGER NOT NULL CHECK (generation_number >= 1 AND generation_number <= 30),
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 150),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_family_generation_num UNIQUE (family_id, generation_number)
);

ALTER TABLE public.family_generations ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_family_generations_family_id ON public.family_generations (family_id, generation_number);

CREATE OR REPLACE TRIGGER trg_family_generations_updated_at
  BEFORE UPDATE ON public.family_generations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- C. family_relationships
CREATE TABLE IF NOT EXISTS public.family_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  person_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  related_person_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  source_member_id UUID REFERENCES public.family_members(id) ON DELETE CASCADE,
  target_member_id UUID REFERENCES public.family_members(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL,
  relationship_side TEXT CHECK (
    relationship_side IS NULL OR relationship_side IN ('paternal', 'maternal', 'both', 'neutral')
  ),
  relationship_category TEXT NOT NULL DEFAULT 'biological' CHECK (
    relationship_category IN ('biological', 'marriage', 'adoptive', 'step', 'guardian', 'foster', 'extended', 'custom')
  ),
  custom_label TEXT CHECK (custom_label IS NULL OR char_length(trim(custom_label)) <= 120),
  start_date DATE,
  end_date DATE,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_relationship CHECK (person_id <> related_person_id),
  CONSTRAINT uq_family_relationship UNIQUE (person_id, related_person_id, relationship_type)
);

ALTER TABLE public.family_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS source_member_id UUID REFERENCES public.family_members(id) ON DELETE CASCADE;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS target_member_id UUID REFERENCES public.family_members(id) ON DELETE CASCADE;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS relationship_side TEXT;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS relationship_category TEXT NOT NULL DEFAULT 'biological';
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS custom_label TEXT;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS start_date DATE;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS end_date DATE;
ALTER TABLE public.family_relationships ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Tingkatkan CHECK constraint relationship_type secara non-destruktif agar mendukung seluruh jenis hubungan kekerabatan
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.family_relationships'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%relationship_type%'
      AND c.conname <> 'chk_family_relationships_type_v2'
  LOOP
    EXECUTE format('ALTER TABLE public.family_relationships DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_relationships'::regclass
      AND conname = 'chk_family_relationships_type_v2'
  ) THEN
    ALTER TABLE public.family_relationships
      ADD CONSTRAINT chk_family_relationships_type_v2 CHECK (
        relationship_type IN (
          'father', 'mother', 'parent', 'child', 'son', 'daughter',
          'husband', 'wife', 'spouse',
          'sibling', 'brother', 'sister', 'older_sibling', 'younger_sibling',
          'paternal_uncle', 'paternal_aunt', 'maternal_uncle', 'maternal_aunt',
          'paternal_cousin', 'maternal_cousin', 'cousin',
          'nephew', 'niece',
          'paternal_grandfather', 'paternal_grandmother', 'maternal_grandfather', 'maternal_grandmother', 'grandparent',
          'grandchild', 'grandson', 'granddaughter',
          'great_grandchild', 'great_grandson', 'great_granddaughter', 'great_grandparent',
          'descendant_4th', 'extended_descendant',
          'parent_in_law', 'child_in_law', 'sibling_in_law', 'in_law',
          'step_father', 'step_mother', 'step_child', 'step_sibling',
          'adoptive_parent', 'adoptive_father', 'adoptive_mother', 'adopted_child',
          'foster_parent', 'foster_child', 'guardian',
          'relative', 'distant_family', 'custom'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_relationships'::regclass
      AND conname = 'chk_relationship_side_v2'
  ) THEN
    ALTER TABLE public.family_relationships
      ADD CONSTRAINT chk_relationship_side_v2 CHECK (
        relationship_side IS NULL OR relationship_side IN ('paternal', 'maternal', 'both', 'neutral')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_relationships'::regclass
      AND conname = 'chk_relationship_category_v2'
  ) THEN
    ALTER TABLE public.family_relationships
      ADD CONSTRAINT chk_relationship_category_v2 CHECK (
        relationship_category IN ('biological', 'marriage', 'adoptive', 'step', 'guardian', 'foster', 'extended', 'custom')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_relationships'::regclass
      AND conname = 'chk_relationship_dates_v2'
  ) THEN
    ALTER TABLE public.family_relationships
      ADD CONSTRAINT chk_relationship_dates_v2 CHECK (
        start_date IS NULL OR end_date IS NULL OR end_date >= start_date
      );
  END IF;
END $$;

UPDATE public.family_relationships r
SET family_id = COALESCE(
  (SELECT m.family_id FROM public.family_members m WHERE m.id = r.person_id),
  (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
)
WHERE r.family_id IS NULL;

UPDATE public.family_relationships
SET
  source_member_id = COALESCE(source_member_id, person_id),
  target_member_id = COALESCE(target_member_id, related_person_id),
  relationship_category = CASE
    WHEN relationship_type IN ('adoptive_parent', 'adoptive_father', 'adoptive_mother', 'adopted_child') THEN 'adoptive'
    WHEN relationship_type IN ('foster_parent', 'foster_child') THEN 'foster'
    WHEN relationship_type IN ('step_father', 'step_mother', 'step_child', 'step_sibling') THEN 'step'
    WHEN relationship_type = 'guardian' THEN 'guardian'
    WHEN relationship_type IN ('husband', 'wife', 'spouse', 'parent_in_law', 'child_in_law', 'sibling_in_law', 'in_law') THEN 'marriage'
    WHEN relationship_type = 'custom' THEN 'custom'
    WHEN relationship_type IN ('relative', 'distant_family', 'paternal_uncle', 'paternal_aunt', 'maternal_uncle', 'maternal_aunt', 'paternal_cousin', 'maternal_cousin', 'cousin', 'nephew', 'niece') THEN 'extended'
    ELSE COALESCE(relationship_category, 'biological')
  END
WHERE source_member_id IS NULL OR target_member_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_rel_family_id ON public.family_relationships (family_id);
CREATE INDEX IF NOT EXISTS idx_rel_person_id ON public.family_relationships (person_id);
CREATE INDEX IF NOT EXISTS idx_rel_related_person_id ON public.family_relationships (related_person_id);
CREATE INDEX IF NOT EXISTS idx_rel_source_member_id ON public.family_relationships (source_member_id);
CREATE INDEX IF NOT EXISTS idx_rel_target_member_id ON public.family_relationships (target_member_id);
CREATE INDEX IF NOT EXISTS idx_rel_type ON public.family_relationships (relationship_type);
CREATE INDEX IF NOT EXISTS idx_rel_category ON public.family_relationships (relationship_category);

CREATE OR REPLACE TRIGGER trg_family_relationships_updated_at
  BEFORE UPDATE ON public.family_relationships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_relationship_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  has_cycle BOOLEAN;
  has_dup BOOLEAN;
  has_conflict BOOLEAN;
  f1 UUID;
  f2 UUID;
BEGIN
  -- Sinkronkan person_id/related_person_id dengan source_member_id/target_member_id
  IF NEW.person_id IS NULL AND NEW.source_member_id IS NOT NULL THEN
    NEW.person_id := NEW.source_member_id;
  END IF;
  IF NEW.related_person_id IS NULL AND NEW.target_member_id IS NOT NULL THEN
    NEW.related_person_id := NEW.target_member_id;
  END IF;
  NEW.source_member_id := NEW.person_id;
  NEW.target_member_id := NEW.related_person_id;

  IF NEW.person_id = NEW.related_person_id THEN
    RAISE EXCEPTION 'Anggota tidak dapat memiliki relasi dengan dirinya sendiri.';
  END IF;

  SELECT family_id INTO f1 FROM public.family_members WHERE id = NEW.person_id;
  SELECT family_id INTO f2 FROM public.family_members WHERE id = NEW.related_person_id;

  IF f1 IS NULL OR f2 IS NULL OR f1 <> f2 THEN
    RAISE EXCEPTION 'Relasi ditolak: kedua anggota harus berasal dari pohon keluarga yang sama.';
  END IF;

  NEW.family_id := f1;

  IF NEW.start_date IS NOT NULL AND NEW.end_date IS NOT NULL AND NEW.end_date < NEW.start_date THEN
    RAISE EXCEPTION 'Tanggal berakhir relasi tidak boleh lebih awal dari tanggal mulai.';
  END IF;

  -- Tetapkan relationship_side dan relationship_category baku bila belum diisi
  IF NEW.relationship_side IS NULL THEN
    IF NEW.relationship_type IN ('paternal_uncle', 'paternal_aunt', 'paternal_cousin', 'paternal_grandfather', 'paternal_grandmother') THEN
      NEW.relationship_side := 'paternal';
    ELSIF NEW.relationship_type IN ('maternal_uncle', 'maternal_aunt', 'maternal_cousin', 'maternal_grandfather', 'maternal_grandmother') THEN
      NEW.relationship_side := 'maternal';
    END IF;
  END IF;

  IF NEW.relationship_type IN ('adoptive_parent', 'adoptive_father', 'adoptive_mother', 'adopted_child') THEN
    NEW.relationship_category := 'adoptive';
  ELSIF NEW.relationship_type IN ('foster_parent', 'foster_child') THEN
    NEW.relationship_category := 'foster';
  ELSIF NEW.relationship_type IN ('step_father', 'step_mother', 'step_child', 'step_sibling') THEN
    NEW.relationship_category := 'step';
  ELSIF NEW.relationship_type = 'guardian' THEN
    NEW.relationship_category := 'guardian';
  ELSIF NEW.relationship_type IN ('husband', 'wife', 'spouse', 'parent_in_law', 'child_in_law', 'sibling_in_law', 'in_law') THEN
    NEW.relationship_category := 'marriage';
  ELSIF NEW.relationship_type = 'custom' THEN
    NEW.relationship_category := 'custom';
  ELSIF NEW.relationship_type IN ('relative', 'distant_family', 'paternal_uncle', 'paternal_aunt', 'maternal_uncle', 'maternal_aunt', 'paternal_cousin', 'maternal_cousin', 'cousin', 'nephew', 'niece') THEN
    NEW.relationship_category := 'extended';
  ELSE
    NEW.relationship_category := COALESCE(NEW.relationship_category, 'biological');
  END IF;

  -- Cegah duplikasi relasi pasangan simetris (spouse / husband / wife) di kedua arah
  IF NEW.relationship_type IN ('spouse', 'husband', 'wife') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND r.relationship_type IN ('spouse', 'husband', 'wife')
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id)
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id)
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Relasi pasangan antara kedua anggota ini sudah tercatat.';
    END IF;

    -- Cegah pasangan langsung dengan orang tua/anak kandung sendiri
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.relationship_type IN ('father', 'mother', 'parent', 'child', 'son', 'daughter')
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id)
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id)
        )
    ) INTO has_conflict;

    IF has_conflict THEN
      RAISE EXCEPTION 'Relasi pasangan ditolak: kedua anggota terhubung sebagai orang tua dan anak kandung.';
    END IF;
  END IF;

  -- Cegah duplikasi relasi saudara simetris
  IF NEW.relationship_type IN ('sibling', 'brother', 'sister', 'older_sibling', 'younger_sibling') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND r.relationship_type IN ('sibling', 'brother', 'sister', 'older_sibling', 'younger_sibling')
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id)
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id)
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Relasi saudara kandung antara kedua anggota ini sudah tercatat.';
    END IF;
  END IF;

  -- Cegah duplikasi relasi simetris lainnya (sepupu, ipar, saudara tiri, kerabat, keluarga jauh)
  IF NEW.relationship_type IN ('cousin', 'paternal_cousin', 'maternal_cousin', 'sibling_in_law', 'in_law', 'step_sibling', 'relative', 'distant_family') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND r.relationship_type = NEW.relationship_type
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id)
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id)
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Relasi kekerabatan ini sudah tercatat untuk pasangan anggota tersebut.';
    END IF;
  END IF;

  -- Validasi hubungan biologis orang tua -> anak (tanpa mencampur wali)
  IF NEW.relationship_type IN ('father', 'mother', 'parent') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id
            AND r.relationship_type IN ('father', 'mother', 'parent'))
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id
            AND r.relationship_type IN ('child', 'son', 'daughter'))
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Hubungan orang tua dan anak kandung antara kedua anggota ini sudah tercatat.';
    END IF;

    SELECT EXISTS (
      SELECT 1 FROM public.family_marriages m
      WHERE m.family_id = f1
        AND ((m.person_one_id = NEW.person_id AND m.person_two_id = NEW.related_person_id)
          OR (m.person_one_id = NEW.related_person_id AND m.person_two_id = NEW.person_id))
    ) INTO has_conflict;
    IF has_conflict THEN
      RAISE EXCEPTION 'Relasi ditolak: pasangan pernikahan tidak dapat menjadi orang tua/anak kandung satu sama lain.';
    END IF;

    WITH RECURSIVE ancestors AS (
      SELECT person_id AS ancestor_id
      FROM public.family_relationships
      WHERE related_person_id = NEW.person_id
        AND family_id = NEW.family_id
        AND relationship_type IN ('father', 'mother', 'parent')
      UNION
      SELECT r.person_id
      FROM public.family_relationships r
      INNER JOIN ancestors a ON r.related_person_id = a.ancestor_id
      WHERE r.family_id = NEW.family_id
        AND r.relationship_type IN ('father', 'mother', 'parent')
    )
    SELECT EXISTS (
      SELECT 1 FROM ancestors WHERE ancestor_id = NEW.related_person_id
    ) INTO has_cycle;

    IF has_cycle THEN
      RAISE EXCEPTION 'Relasi tidak valid: hubungan ini membentuk siklus keturunan melingkar.';
    END IF;
  ELSIF NEW.relationship_type IN ('child', 'son', 'daughter') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id
            AND r.relationship_type IN ('child', 'son', 'daughter'))
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id
            AND r.relationship_type IN ('father', 'mother', 'parent'))
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Hubungan orang tua dan anak kandung antara kedua anggota ini sudah tercatat.';
    END IF;

    WITH RECURSIVE ancestors AS (
      SELECT person_id AS ancestor_id
      FROM public.family_relationships
      WHERE related_person_id = NEW.related_person_id
        AND family_id = NEW.family_id
        AND relationship_type IN ('father', 'mother', 'parent')
      UNION
      SELECT r.person_id
      FROM public.family_relationships r
      INNER JOIN ancestors a ON r.related_person_id = a.ancestor_id
      WHERE r.family_id = NEW.family_id
        AND r.relationship_type IN ('father', 'mother', 'parent')
    )
    SELECT EXISTS (
      SELECT 1 FROM ancestors WHERE ancestor_id = NEW.person_id
    ) INTO has_cycle;

    IF has_cycle THEN
      RAISE EXCEPTION 'Relasi tidak valid: hubungan ini membentuk siklus keturunan melingkar.';
    END IF;
  ELSIF NEW.relationship_type IN ('adoptive_parent', 'adoptive_father', 'adoptive_mother', 'foster_parent', 'step_father', 'step_mother') THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.family_relationships r
      WHERE r.family_id = f1
        AND r.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND (
          (r.person_id = NEW.person_id AND r.related_person_id = NEW.related_person_id
            AND r.relationship_type = NEW.relationship_type)
          OR (r.person_id = NEW.related_person_id AND r.related_person_id = NEW.person_id
            AND r.relationship_type IN ('adopted_child', 'foster_child', 'step_child'))
        )
    ) INTO has_dup;

    IF has_dup THEN
      RAISE EXCEPTION 'Relasi pengasuhan atau tiri ini sudah tercatat untuk pasangan anggota tersebut.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_prevent_relationship_cycle
  BEFORE INSERT OR UPDATE ON public.family_relationships
  FOR EACH ROW EXECUTE FUNCTION public.prevent_relationship_cycle();

-- D. family_marriages
CREATE TABLE IF NOT EXISTS public.family_marriages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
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
ALTER TABLE public.family_marriages ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_marriages mr
SET family_id = COALESCE(
  (SELECT m.family_id FROM public.family_members m WHERE m.id = mr.person_one_id),
  (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
)
WHERE mr.family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_marriages_family_id ON public.family_marriages (family_id);
CREATE INDEX IF NOT EXISTS idx_marriages_p1 ON public.family_marriages (person_one_id);
CREATE INDEX IF NOT EXISTS idx_marriages_p2 ON public.family_marriages (person_two_id);
CREATE INDEX IF NOT EXISTS idx_marriages_pair_lookup
  ON public.family_marriages (family_id, LEAST(person_one_id, person_two_id), GREATEST(person_one_id, person_two_id));

CREATE OR REPLACE FUNCTION public.validate_same_family_marriage()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f1 UUID;
  f2 UUID;
  active_existing_id UUID;
  bio_conflict BOOLEAN;
BEGIN
  SELECT family_id INTO f1 FROM public.family_members WHERE id = NEW.person_one_id;
  SELECT family_id INTO f2 FROM public.family_members WHERE id = NEW.person_two_id;
  IF f1 IS NULL OR f2 IS NULL OR f1 <> f2 THEN
    RAISE EXCEPTION 'Pernikahan ditolak: kedua anggota harus berada dalam keluarga yang sama.';
  END IF;
  NEW.family_id := f1;

  -- Cegah pernikahan antara orang tua dan anak kandung
  SELECT EXISTS (
    SELECT 1 FROM public.family_members m
    WHERE m.family_id = f1
      AND (
        (m.id = NEW.person_one_id AND (m.father_id = NEW.person_two_id OR m.mother_id = NEW.person_two_id))
        OR (m.id = NEW.person_two_id AND (m.father_id = NEW.person_one_id OR m.mother_id = NEW.person_one_id))
      )
    UNION ALL
    SELECT 1 FROM public.family_relationships r
    WHERE r.family_id = f1
      AND r.relationship_type IN ('father', 'mother', 'parent', 'child', 'son', 'daughter')
      AND (
        (r.person_id = NEW.person_one_id AND r.related_person_id = NEW.person_two_id)
        OR (r.person_id = NEW.person_two_id AND r.related_person_id = NEW.person_one_id)
      )
  ) INTO bio_conflict;

  IF bio_conflict THEN
    RAISE EXCEPTION 'Pernikahan ditolak: anggota dengan hubungan orang tua dan anak biologis tidak dapat dicatat sebagai pasangan.';
  END IF;

  -- Izinkan beberapa riwayat pernikahan (misal setelah cerai hidup/cerai mati/berpisah),
  -- namun cegah dua status 'married' aktif secara bersamaan untuk pasangan yang sama.
  IF NEW.marriage_status = 'married' THEN
    SELECT mr.id INTO active_existing_id
    FROM public.family_marriages mr
    WHERE mr.family_id = f1
      AND mr.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND mr.marriage_status = 'married'
      AND LEAST(mr.person_one_id, mr.person_two_id) = LEAST(NEW.person_one_id, NEW.person_two_id)
      AND GREATEST(mr.person_one_id, mr.person_two_id) = GREATEST(NEW.person_one_id, NEW.person_two_id)
    LIMIT 1;

    IF active_existing_id IS NOT NULL THEN
      RAISE EXCEPTION 'Pasangan ini sudah memiliki catatan pernikahan aktif (Menikah). Ubah status catatan yang ada atau catat riwayat baru setelah pernikahan sebelumnya berakhir.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_validate_marriage_family
  BEFORE INSERT OR UPDATE ON public.family_marriages
  FOR EACH ROW EXECUTE FUNCTION public.validate_same_family_marriage();

CREATE OR REPLACE TRIGGER trg_family_marriages_updated_at
  BEFORE UPDATE ON public.family_marriages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- D2. family_guardians (Pengaturan Wali: terpisah dari garis keturunan biologis)
CREATE TABLE IF NOT EXISTS public.family_guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  guardian_member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  guardian_type TEXT NOT NULL DEFAULT 'family' CHECK (
    guardian_type IN ('legal', 'caregiving', 'family')
  ),
  relationship_side TEXT CHECK (
    relationship_side IS NULL OR relationship_side IN ('paternal', 'maternal', 'neutral')
  ),
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_no_self_guardian CHECK (member_id <> guardian_member_id),
  CONSTRAINT chk_guardian_dates CHECK (start_date IS NULL OR end_date IS NULL OR end_date >= start_date),
  CONSTRAINT uq_family_guardian UNIQUE (family_id, member_id, guardian_member_id, guardian_type)
);

ALTER TABLE public.family_guardians ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_guardians_family_id ON public.family_guardians (family_id);
CREATE INDEX IF NOT EXISTS idx_guardians_member_id ON public.family_guardians (member_id);
CREATE INDEX IF NOT EXISTS idx_guardians_guardian_id ON public.family_guardians (guardian_member_id);

CREATE OR REPLACE FUNCTION public.validate_family_guardian()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f1 UUID;
  f2 UUID;
BEGIN
  IF NEW.member_id = NEW.guardian_member_id THEN
    RAISE EXCEPTION 'Anggota tidak dapat ditetapkan sebagai wali untuk dirinya sendiri.';
  END IF;

  SELECT family_id INTO f1 FROM public.family_members WHERE id = NEW.member_id;
  SELECT family_id INTO f2 FROM public.family_members WHERE id = NEW.guardian_member_id;

  IF f1 IS NULL OR f2 IS NULL OR f1 <> f2 THEN
    RAISE EXCEPTION 'Pengaturan wali ditolak: wali dan anggota harus berasal dari pohon keluarga yang sama.';
  END IF;

  IF NEW.start_date IS NOT NULL AND NEW.end_date IS NOT NULL AND NEW.end_date < NEW.start_date THEN
    RAISE EXCEPTION 'Tanggal berakhir perwalian tidak boleh lebih awal dari tanggal mulai.';
  END IF;

  NEW.family_id := f1;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_validate_family_guardian
  BEFORE INSERT OR UPDATE ON public.family_guardians
  FOR EACH ROW EXECUTE FUNCTION public.validate_family_guardian();

CREATE OR REPLACE TRIGGER trg_family_guardians_updated_at
  BEFORE UPDATE ON public.family_guardians
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Migrasikan relasi guardian lama secara aman tanpa menghapus data lama
INSERT INTO public.family_guardians (
  family_id,
  member_id,
  guardian_member_id,
  guardian_type,
  relationship_side,
  start_date,
  end_date,
  notes
)
SELECT
  r.family_id,
  r.related_person_id,
  r.person_id,
  'family',
  COALESCE(r.relationship_side, 'neutral'),
  r.start_date,
  r.end_date,
  r.notes
FROM public.family_relationships r
WHERE r.relationship_type = 'guardian'
  AND r.family_id IS NOT NULL
  AND r.person_id <> r.related_person_id
ON CONFLICT (family_id, member_id, guardian_member_id, guardian_type) DO NOTHING;

-- Pastikan relasi kepala keluarga tetap konsisten dan sinkron ketika nama anggota diperbarui
UPDATE public.families f
SET head_member_id = NULL, head_name = NULL
WHERE f.head_member_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.family_members m WHERE m.id = f.head_member_id AND m.family_id = f.id
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_families_head_member'
  ) THEN
    ALTER TABLE public.families
      ADD CONSTRAINT fk_families_head_member
      FOREIGN KEY (head_member_id)
      REFERENCES public.family_members(id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sync_family_head_name()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.full_name IS DISTINCT FROM OLD.full_name THEN
    UPDATE public.families
    SET head_name = NEW.full_name
    WHERE head_member_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_sync_family_head_name
  AFTER UPDATE OF full_name ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_family_head_name();


-- E. family_events & family_event_members
CREATE TABLE IF NOT EXISTS public.family_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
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
ALTER TABLE public.family_events ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_events
SET family_id = (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
WHERE family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_events_family_id ON public.family_events (family_id);
CREATE INDEX IF NOT EXISTS idx_events_date ON public.family_events (event_date DESC);
CREATE INDEX IF NOT EXISTS idx_events_type ON public.family_events (event_type);

CREATE OR REPLACE TRIGGER trg_family_events_updated_at
  BEFORE UPDATE ON public.family_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.family_event_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES public.family_events(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_event_member UNIQUE (event_id, member_id)
);

ALTER TABLE public.family_event_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_event_members ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_event_members fem
SET family_id = COALESCE(
  (SELECT e.family_id FROM public.family_events e WHERE e.id = fem.event_id),
  (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
)
WHERE fem.family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_event_members_family_id ON public.family_event_members (family_id);
CREATE INDEX IF NOT EXISTS idx_event_members_event ON public.family_event_members (event_id);
CREATE INDEX IF NOT EXISTS idx_event_members_member ON public.family_event_members (member_id);

-- F. family_gallery & family_gallery_members
CREATE TABLE IF NOT EXISTS public.family_gallery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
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
ALTER TABLE public.family_gallery ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_gallery
SET family_id = (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
WHERE family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_gallery_family_id ON public.family_gallery (family_id);
CREATE INDEX IF NOT EXISTS idx_gallery_category ON public.family_gallery (category);
CREATE INDEX IF NOT EXISTS idx_gallery_event_date ON public.family_gallery (event_date DESC);

CREATE TABLE IF NOT EXISTS public.family_gallery_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  gallery_id UUID NOT NULL REFERENCES public.family_gallery(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  CONSTRAINT uq_gallery_member UNIQUE (gallery_id, member_id)
);

ALTER TABLE public.family_gallery_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_gallery_members ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_gallery_members fgm
SET family_id = COALESCE(
  (SELECT g.family_id FROM public.family_gallery g WHERE g.id = fgm.gallery_id),
  (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
)
WHERE fgm.family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_gallery_members_family_id ON public.family_gallery_members (family_id);
CREATE INDEX IF NOT EXISTS idx_gallery_members_gallery ON public.family_gallery_members (gallery_id);
CREATE INDEX IF NOT EXISTS idx_gallery_members_member ON public.family_gallery_members (member_id);

-- G. family_documents
CREATE TABLE IF NOT EXISTS public.family_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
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
ALTER TABLE public.family_documents ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;

UPDATE public.family_documents fd
SET family_id = COALESCE(
  (SELECT m.family_id FROM public.family_members m WHERE m.id = fd.member_id),
  (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
)
WHERE fd.family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_documents_family_id ON public.family_documents (family_id);
CREATE INDEX IF NOT EXISTS idx_documents_member ON public.family_documents (member_id);

-- H. family_settings (Per family_id)
CREATE TABLE IF NOT EXISTS public.family_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  family_name TEXT NOT NULL DEFAULT 'Silsilah Keluarga Besar' CHECK (char_length(trim(family_name)) BETWEEN 1 AND 200),
  description TEXT CHECK (description IS NULL OR char_length(description) <= 3000),
  logo_url TEXT CHECK (logo_url IS NULL OR char_length(logo_url) <= 2000),
  generation_labels JSONB NOT NULL DEFAULT '{"1":"Buyut / Leluhur","2":"Kakek & Nenek","3":"Ayah & Ibu","4":"Anak","5":"Cucu","6":"Cicit"}'::jsonb,
  access_mode TEXT NOT NULL DEFAULT 'private' CHECK (access_mode IN ('public', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS family_name TEXT NOT NULL DEFAULT 'Silsilah Keluarga Besar';
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS generation_labels JSONB NOT NULL DEFAULT '{"1":"Buyut / Leluhur","2":"Kakek & Nenek","3":"Ayah & Ibu","4":"Anak","5":"Cucu","6":"Cicit"}'::jsonb;
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS access_mode TEXT NOT NULL DEFAULT 'private';
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.family_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE public.family_settings
SET family_id = (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
WHERE family_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_family_settings_family_id
  ON public.family_settings (family_id)
  WHERE family_id IS NOT NULL;

CREATE OR REPLACE TRIGGER trg_family_settings_updated_at
  BEFORE UPDATE ON public.family_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Pastikan setiap keluarga memiliki baris pengaturan & generasi awal
INSERT INTO public.family_settings (family_id, family_name, description, logo_url, access_mode)
SELECT f.id, f.name, f.description, f.logo_url, CASE WHEN f.allow_public_read THEN 'public' ELSE 'private' END
FROM public.families f
WHERE NOT EXISTS (
  SELECT 1 FROM public.family_settings fs WHERE fs.family_id = f.id
);

INSERT INTO public.family_generations (family_id, generation_number, label, description)
SELECT
  f.id,
  g.num,
  g.lbl,
  g.dsc
FROM public.families f
CROSS JOIN (
  VALUES
    (1, 'Buyut / Leluhur', 'Generasi perintis atau leluhur keluarga'),
    (2, 'Kakek & Nenek', 'Generasi kedua dalam garis keturunan'),
    (3, 'Ayah & Ibu', 'Generasi orang tua'),
    (4, 'Anak', 'Generasi penerus utama'),
    (5, 'Cucu', 'Generasi cucu keluarga'),
    (6, 'Cicit', 'Generasi cicit keluarga')
) AS g(num, lbl, dsc)
ON CONFLICT (family_id, generation_number) DO NOTHING;

-- I. family_activity_logs
CREATE TABLE IF NOT EXISTS public.family_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  actor_name TEXT,
  action_type TEXT NOT NULL CHECK (action_type IN ('create', 'update', 'delete')),
  entity_type TEXT NOT NULL,
  entity_id UUID,
  description TEXT NOT NULL CHECK (char_length(trim(description)) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.family_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_activity_logs ADD COLUMN IF NOT EXISTS family_id UUID REFERENCES public.families(id) ON DELETE CASCADE;
ALTER TABLE public.family_activity_logs ADD COLUMN IF NOT EXISTS actor_name TEXT;

DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.family_activity_logs'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%entity_type%'
      AND c.conname <> 'chk_activity_logs_entity_type_v2'
  LOOP
    EXECUTE format('ALTER TABLE public.family_activity_logs DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.family_activity_logs'::regclass
      AND conname = 'chk_activity_logs_entity_type_v2'
  ) THEN
    ALTER TABLE public.family_activity_logs
      ADD CONSTRAINT chk_activity_logs_entity_type_v2 CHECK (
        entity_type IN ('member', 'relationship', 'guardian', 'marriage', 'event', 'gallery', 'document', 'settings', 'generation', 'family', 'user')
      );
  END IF;
END $$;

UPDATE public.family_activity_logs
SET family_id = (SELECT id FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1)
WHERE family_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_activity_family_id ON public.family_activity_logs (family_id, created_at DESC);

-- ============================================================================
-- 4. TABEL PENGGUNA & SESI TERPROTEKSI (TIDAK PERNAH BISA DIBACA LANGSUNG ANON)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  member_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'kepala_keluarga', 'anggota')),
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) BETWEEN 1 AND 200),
  username TEXT,
  email TEXT,
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_non_admin_requires_family CHECK (
    role = 'admin' OR family_id IS NOT NULL
  )
);

ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_users_email_lower
  ON public.app_users (lower(email))
  WHERE email IS NOT NULL AND char_length(trim(email)) > 0;

CREATE UNIQUE INDEX IF NOT EXISTS uq_app_users_username_lower
  ON public.app_users (lower(username))
  WHERE username IS NOT NULL AND char_length(trim(username)) > 0;

CREATE OR REPLACE TRIGGER trg_app_users_updated_at
  BEFORE UPDATE ON public.app_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.app_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.app_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'kepala_keluarga', 'anggota', 'guest_viewer')),
  family_id UUID REFERENCES public.families(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.app_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_app_sessions_expires ON public.app_sessions (expires_at);

-- ============================================================================
-- 5. FUNGSI PEMERIKSAAN HAK AKSES SESI & RLS (SECURITY DEFINER)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_session_token()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  hdr JSONB;
  raw_token TEXT;
BEGIN
  BEGIN
    hdr := current_setting('request.headers', true)::jsonb;
  EXCEPTION WHEN OTHERS THEN
    RETURN NULL;
  END;

  raw_token := NULLIF(trim(COALESCE(hdr ->> 'x-silsilah-token', '')), '');
  RETURN raw_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_session_info()
RETURNS TABLE (
  user_id UUID,
  role TEXT,
  family_id UUID,
  full_name TEXT,
  email TEXT,
  username TEXT,
  member_id UUID
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  raw_tok TEXT;
  tok_hash TEXT;
BEGIN
  raw_tok := public.current_session_token();
  IF raw_tok IS NULL THEN
    RETURN;
  END IF;

  tok_hash := encode(extensions.digest(raw_tok, 'sha256'), 'hex');

  RETURN QUERY
  SELECT
    s.user_id,
    CASE WHEN s.user_id IS NOT NULL THEN u.role ELSE s.role END AS role,
    CASE
      WHEN s.role = 'admin' THEN s.family_id
      WHEN s.user_id IS NOT NULL THEN u.family_id
      ELSE s.family_id
    END AS family_id,
    COALESCE(u.full_name, 'Pengunjung') AS full_name,
    u.email,
    u.username,
    u.member_id
  FROM public.app_sessions s
  LEFT JOIN public.app_users u ON u.id = s.user_id
  WHERE s.token_hash = tok_hash
    AND s.revoked_at IS NULL
    AND s.expires_at > NOW()
    AND (s.user_id IS NULL OR u.is_active = TRUE)
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT role FROM public.current_session_info() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_family_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT family_id FROM public.current_session_info() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_member_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT member_id FROM public.current_session_info() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_app_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', FALSE);
$$;

CREATE OR REPLACE FUNCTION public.can_read_family(target_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    target_family_id IS NOT NULL
    AND (
      public.is_app_admin()
      OR public.current_user_family_id() = target_family_id
    );
$$;

CREATE OR REPLACE FUNCTION public.can_write_family(target_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT
    target_family_id IS NOT NULL
    AND (
      public.is_app_admin()
      OR (
        public.current_user_role() = 'kepala_keluarga'
        AND public.current_user_family_id() = target_family_id
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.can_read_storage_object(bucket TEXT, obj_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  prefix TEXT;
  fid UUID;
BEGIN
  IF bucket IN ('family-photos', 'family-gallery') THEN
    RETURN TRUE;
  END IF;

  IF public.is_app_admin() THEN
    RETURN TRUE;
  END IF;

  prefix := split_part(COALESCE(obj_name, ''), '/', 1);
  BEGIN
    fid := prefix::uuid;
    RETURN public.can_read_family(fid);
  EXCEPTION WHEN OTHERS THEN
    -- Berkas warisan lama sebelum multi-keluarga tetap terbaca oleh sesi aktif keluarga bawaan
    RETURN public.current_user_family_id() IS NOT NULL;
  END;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_write_storage_object(bucket TEXT, obj_name TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  p1 TEXT;
  p2 TEXT;
  p3 TEXT;
  fid UUID;
  mid UUID;
BEGIN
  IF public.is_app_admin() THEN
    RETURN TRUE;
  END IF;

  p1 := split_part(COALESCE(obj_name, ''), '/', 1);
  BEGIN
    fid := p1::uuid;
  EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
  END;

  IF fid <> public.current_user_family_id() THEN
    RETURN FALSE;
  END IF;

  IF public.current_user_role() = 'kepala_keluarga' THEN
    RETURN TRUE;
  END IF;

  -- Anggota biasa hanya boleh mengunggah/mengganti foto profil miliknya sendiri di folder family-photos/<family_id>/avatars/<member_id>/...
  IF public.current_user_role() = 'anggota' AND bucket = 'family-photos' THEN
    p2 := split_part(COALESCE(obj_name, ''), '/', 2);
    p3 := split_part(COALESCE(obj_name, ''), '/', 3);
    IF p2 <> 'avatars' THEN
      RETURN FALSE;
    END IF;
    BEGIN
      mid := p3::uuid;
      RETURN mid IS NOT NULL AND mid = public.current_user_member_id();
    EXCEPTION WHEN OTHERS THEN
      RETURN FALSE;
    END;
  END IF;

  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_write_storage_object(obj_name TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT public.can_write_storage_object('family-photos', obj_name);
$$;

-- Pembaruan foto profil mandiri (user hanya boleh memperbarui foto profil miliknya sendiri)
CREATE OR REPLACE FUNCTION public.update_own_member_photo(p_photo_url TEXT DEFAULT NULL)
RETURNS public.family_members
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  info RECORD;
  clean_url TEXT;
  updated_row public.family_members%ROWTYPE;
BEGIN
  SELECT * INTO info FROM public.current_session_info() LIMIT 1;
  IF info IS NULL OR info.user_id IS NULL THEN
    RAISE EXCEPTION 'Silakan login terlebih dahulu untuk mengubah foto profil Anda.';
  END IF;

  IF info.member_id IS NULL THEN
    RAISE EXCEPTION 'Akun Anda belum terhubung dengan profil anggota pada pohon keluarga.';
  END IF;

  clean_url := NULLIF(trim(COALESCE(p_photo_url, '')), '');
  IF clean_url IS NOT NULL THEN
    IF char_length(clean_url) > 2000 OR clean_url !~* '^https?://' THEN
      RAISE EXCEPTION 'URL foto profil tidak valid. Gunakan alamat http:// atau https:// yang sah.';
    END IF;
  END IF;

  UPDATE public.family_members m
  SET photo_url = clean_url
  WHERE m.id = info.member_id
    AND (info.role = 'admin' OR m.family_id = info.family_id)
  RETURNING * INTO updated_row;

  IF updated_row.id IS NULL THEN
    RAISE EXCEPTION 'Profil anggota milik Anda tidak ditemukan pada keluarga aktif.';
  END IF;

  INSERT INTO public.family_activity_logs (family_id, actor_name, action_type, entity_type, entity_id, description)
  VALUES (
    updated_row.family_id,
    info.full_name,
    'update',
    'member',
    updated_row.id,
    'Memperbarui foto profil pribadi: ' || updated_row.full_name
  );

  RETURN updated_row;
END;
$$;

-- ============================================================================
-- 6. RPC AUTENTIKASI & MANAJEMEN ADMIN (HASHING BCRYPT DI SERVER DATABASE)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_auth_bootstrap_status()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  has_adm BOOLEAN;
  adm_flag BOOLEAN;
  fams JSONB;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.app_users WHERE role = 'admin' AND is_active = TRUE
  ) INTO has_adm;

  adm_flag := public.is_app_admin();

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', f.id,
        'name', f.name,
        'slug', f.slug,
        'description', CASE WHEN adm_flag OR f.allow_public_read THEN f.description ELSE NULL END,
        'logo_url', CASE WHEN adm_flag OR f.allow_public_read THEN f.logo_url ELSE NULL END,
        'head_member_id', f.head_member_id,
        'head_name', f.head_name,
        'allow_public_read', f.allow_public_read,
        'is_default', f.is_default,
        'created_at', f.created_at,
        'updated_at', f.updated_at
      )
      ORDER BY f.is_default DESC, f.created_at ASC
    ),
    '[]'::jsonb
  )
  INTO fams
  FROM public.families f;

  RETURN jsonb_build_object(
    'has_admin', has_adm,
    'families', fams
  );
END;
$$;

-- Klaim Admin Pertama Kali (Tanpa Kata Sandi Bawaan di Kode/SQL)
CREATE OR REPLACE FUNCTION public.claim_initial_admin(
  p_password TEXT,
  p_email TEXT DEFAULT NULL,
  p_full_name TEXT DEFAULT 'Administrator Utama'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  new_uid UUID;
  def_fid UUID;
  raw_token TEXT;
  tok_hash TEXT;
  clean_email TEXT;
  clean_name TEXT;
BEGIN
  IF char_length(COALESCE(trim(p_password), '')) < 6 THEN
    RAISE EXCEPTION 'Kata sandi Admin minimal 6 karakter.';
  END IF;

  PERFORM pg_advisory_xact_lock(94827103);

  IF EXISTS (SELECT 1 FROM public.app_users WHERE role = 'admin' AND is_active = TRUE) THEN
    RAISE EXCEPTION 'Akun Admin sudah terdaftar. Gunakan form Login Admin.';
  END IF;

  clean_email := NULLIF(lower(trim(COALESCE(p_email, ''))), '');
  clean_name := COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), 'Administrator Utama');

  SELECT id INTO def_fid
  FROM public.families
  ORDER BY is_default DESC, created_at ASC
  LIMIT 1;

  INSERT INTO public.app_users (
    family_id,
    role,
    full_name,
    username,
    email,
    password_hash,
    is_active
  ) VALUES (
    NULL,
    'admin',
    clean_name,
    'admin',
    clean_email,
    extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
    TRUE
  )
  RETURNING id INTO new_uid;

  raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  tok_hash := encode(extensions.digest(raw_token, 'sha256'), 'hex');

  INSERT INTO public.app_sessions (token_hash, user_id, role, family_id, expires_at)
  VALUES (tok_hash, new_uid, 'admin', def_fid, NOW() + INTERVAL '7 days');

  RETURN jsonb_build_object(
    'token', raw_token,
    'user', jsonb_build_object(
      'id', new_uid,
      'role', 'admin',
      'full_name', clean_name,
      'email', clean_email,
      'username', 'admin',
      'family_id', def_fid,
      'member_id', NULL
    )
  );
END;
$$;

-- Login Pengguna (Admin: email opsional; Kepala Keluarga & Anggota: pilih keluarga + email/username opsional + kata sandi)
CREATE OR REPLACE FUNCTION public.login_app_user(
  p_login_mode TEXT,
  p_password TEXT,
  p_identifier TEXT DEFAULT NULL,
  p_family_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  matched_user public.app_users%ROWTYPE;
  clean_ident TEXT;
  active_fid UUID;
  raw_token TEXT;
  tok_hash TEXT;
BEGIN
  IF char_length(COALESCE(p_password, '')) = 0 THEN
    RAISE EXCEPTION 'Kata sandi wajib diisi.';
  END IF;

  clean_ident := NULLIF(lower(trim(COALESCE(p_identifier, ''))), '');

  IF p_login_mode = 'admin' THEN
    SELECT u.* INTO matched_user
    FROM public.app_users u
    WHERE u.role = 'admin'
      AND u.is_active = TRUE
      AND (
        clean_ident IS NULL
        OR lower(COALESCE(u.email, '')) = clean_ident
        OR lower(COALESCE(u.username, '')) = clean_ident
      )
      AND extensions.crypt(p_password, u.password_hash) = u.password_hash
    ORDER BY u.created_at ASC
    LIMIT 1;

    IF matched_user.id IS NULL THEN
      RAISE EXCEPTION 'Email atau kata sandi Admin tidak sesuai.';
    END IF;

    IF p_family_id IS NOT NULL AND EXISTS (SELECT 1 FROM public.families WHERE id = p_family_id) THEN
      active_fid := p_family_id;
    ELSE
      SELECT id INTO active_fid FROM public.families ORDER BY is_default DESC, created_at ASC LIMIT 1;
    END IF;
  ELSE
    SELECT u.* INTO matched_user
    FROM public.app_users u
    WHERE u.role IN ('kepala_keluarga', 'anggota')
      AND u.is_active = TRUE
      AND (p_family_id IS NULL OR u.family_id = p_family_id)
      AND (
        clean_ident IS NULL
        OR lower(COALESCE(u.email, '')) = clean_ident
        OR lower(COALESCE(u.username, '')) = clean_ident
      )
      AND extensions.crypt(p_password, u.password_hash) = u.password_hash
    ORDER BY
      CASE WHEN u.role = 'kepala_keluarga' THEN 0 ELSE 1 END,
      u.created_at ASC
    LIMIT 1;

    IF matched_user.id IS NULL THEN
      RAISE EXCEPTION 'Kredensial akun keluarga tidak sesuai atau keluarga belum dipilih dengan benar.';
    END IF;

    active_fid := matched_user.family_id;
  END IF;

  raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  tok_hash := encode(extensions.digest(raw_token, 'sha256'), 'hex');

  INSERT INTO public.app_sessions (token_hash, user_id, role, family_id, expires_at)
  VALUES (tok_hash, matched_user.id, matched_user.role, active_fid, NOW() + INTERVAL '7 days');

  RETURN jsonb_build_object(
    'token', raw_token,
    'user', jsonb_build_object(
      'id', matched_user.id,
      'role', matched_user.role,
      'full_name', matched_user.full_name,
      'email', matched_user.email,
      'username', matched_user.username,
      'family_id', active_fid,
      'member_id', matched_user.member_id
    )
  );
END;
$$;

-- Sesi Baca Publik Terisolasi per Keluarga (Hanya jika keluarga mengizinkan allow_public_read = TRUE)
CREATE OR REPLACE FUNCTION public.open_public_family_session(p_family_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  fam public.families%ROWTYPE;
  raw_token TEXT;
  tok_hash TEXT;
BEGIN
  SELECT * INTO fam FROM public.families WHERE id = p_family_id;
  IF fam.id IS NULL THEN
    RAISE EXCEPTION 'Keluarga tidak ditemukan.';
  END IF;
  IF fam.allow_public_read IS NOT TRUE THEN
    RAISE EXCEPTION 'Keluarga ini bersifat privat. Silakan masuk sebagai Anggota, Kepala Keluarga, atau Admin.';
  END IF;

  raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  tok_hash := encode(extensions.digest(raw_token, 'sha256'), 'hex');

  INSERT INTO public.app_sessions (token_hash, user_id, role, family_id, expires_at)
  VALUES (tok_hash, NULL, 'guest_viewer', fam.id, NOW() + INTERVAL '24 hours');

  RETURN jsonb_build_object(
    'token', raw_token,
    'user', jsonb_build_object(
      'id', NULL,
      'role', 'guest_viewer',
      'full_name', 'Pengunjung (Mode Baca)',
      'email', NULL,
      'username', NULL,
      'family_id', fam.id,
      'member_id', NULL
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_current_session()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  info RECORD;
BEGIN
  SELECT * INTO info FROM public.current_session_info() LIMIT 1;
  IF info IS NULL THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'user_id', info.user_id,
    'role', info.role,
    'family_id', info.family_id,
    'full_name', info.full_name,
    'email', info.email,
    'username', info.username,
    'member_id', info.member_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.switch_admin_family(p_family_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  raw_tok TEXT;
  tok_hash TEXT;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat berpindah antar pohon keluarga.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.families WHERE id = p_family_id) THEN
    RAISE EXCEPTION 'Keluarga tujuan tidak ditemukan.';
  END IF;

  raw_tok := public.current_session_token();
  tok_hash := encode(extensions.digest(raw_tok, 'sha256'), 'hex');

  UPDATE public.app_sessions
  SET family_id = p_family_id
  WHERE token_hash = tok_hash
    AND revoked_at IS NULL;

  RETURN public.get_current_session();
END;
$$;

CREATE OR REPLACE FUNCTION public.logout_app_session()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  raw_tok TEXT;
  tok_hash TEXT;
BEGIN
  raw_tok := public.current_session_token();
  IF raw_tok IS NULL THEN
    RETURN TRUE;
  END IF;
  tok_hash := encode(extensions.digest(raw_tok, 'sha256'), 'hex');
  UPDATE public.app_sessions SET revoked_at = NOW() WHERE token_hash = tok_hash;
  RETURN TRUE;
END;
$$;

-- ============================================================================
-- 7. RPC KHUSUS ADMIN (MANAJEMEN USER, KEPALA KELUARGA & KELUARGA)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat melihat daftar pengguna.';
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'family_id', u.family_id,
          'member_id', u.member_id,
          'role', u.role,
          'full_name', u.full_name,
          'username', u.username,
          'email', u.email,
          'is_active', u.is_active,
          'created_at', u.created_at,
          'updated_at', u.updated_at
        )
        ORDER BY
          CASE u.role WHEN 'admin' THEN 0 WHEN 'kepala_keluarga' THEN 1 ELSE 2 END,
          u.created_at DESC
      )
      FROM public.app_users u
    ),
    '[]'::jsonb
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_upsert_user(
  p_id UUID DEFAULT NULL,
  p_role TEXT DEFAULT 'anggota',
  p_family_id UUID DEFAULT NULL,
  p_member_id UUID DEFAULT NULL,
  p_full_name TEXT DEFAULT '',
  p_username TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_password TEXT DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  clean_name TEXT;
  clean_email TEXT;
  clean_username TEXT;
  saved public.app_users%ROWTYPE;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat mengelola akun pengguna.';
  END IF;

  IF p_role NOT IN ('admin', 'kepala_keluarga', 'anggota') THEN
    RAISE EXCEPTION 'Peran pengguna tidak valid.';
  END IF;

  clean_name := trim(COALESCE(p_full_name, ''));
  IF char_length(clean_name) = 0 THEN
    RAISE EXCEPTION 'Nama lengkap pengguna wajib diisi.';
  END IF;

  clean_email := NULLIF(lower(trim(COALESCE(p_email, ''))), '');
  clean_username := NULLIF(lower(trim(COALESCE(p_username, ''))), '');

  IF p_role <> 'admin' AND p_family_id IS NULL THEN
    RAISE EXCEPTION 'Kepala Keluarga dan Anggota harus terhubung dengan salah satu keluarga.';
  END IF;

  IF p_member_id IS NOT NULL AND p_role <> 'admin' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.family_members WHERE id = p_member_id AND family_id = p_family_id
    ) THEN
      RAISE EXCEPTION 'Profil anggota yang ditautkan tidak berada pada keluarga yang dipilih.';
    END IF;
  END IF;

  IF p_id IS NULL THEN
    IF char_length(COALESCE(trim(p_password), '')) < 6 THEN
      RAISE EXCEPTION 'Kata sandi akun baru minimal 6 karakter.';
    END IF;

    INSERT INTO public.app_users (
      family_id, member_id, role, full_name, username, email, password_hash, is_active
    ) VALUES (
      CASE WHEN p_role = 'admin' THEN NULL ELSE p_family_id END,
      p_member_id,
      p_role,
      clean_name,
      clean_username,
      clean_email,
      extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      COALESCE(p_is_active, TRUE)
    )
    RETURNING * INTO saved;
  ELSE
    IF p_password IS NOT NULL AND char_length(trim(p_password)) > 0 AND char_length(trim(p_password)) < 6 THEN
      RAISE EXCEPTION 'Kata sandi baru minimal 6 karakter.';
    END IF;

    UPDATE public.app_users
    SET
      family_id = CASE WHEN p_role = 'admin' THEN NULL ELSE p_family_id END,
      member_id = p_member_id,
      role = p_role,
      full_name = clean_name,
      username = clean_username,
      email = clean_email,
      is_active = COALESCE(p_is_active, TRUE),
      password_hash = CASE
        WHEN p_password IS NOT NULL AND char_length(trim(p_password)) >= 6
          THEN extensions.crypt(p_password, extensions.gen_salt('bf', 10))
        ELSE password_hash
      END
    WHERE id = p_id
    RETURNING * INTO saved;

    IF saved.id IS NULL THEN
      RAISE EXCEPTION 'Akun pengguna tidak ditemukan.';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'id', saved.id,
    'family_id', saved.family_id,
    'member_id', saved.member_id,
    'role', saved.role,
    'full_name', saved.full_name,
    'username', saved.username,
    'email', saved.email,
    'is_active', saved.is_active,
    'created_at', saved.created_at,
    'updated_at', saved.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  cur_uid UUID;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menghapus akun pengguna.';
  END IF;

  SELECT user_id INTO cur_uid FROM public.current_session_info() LIMIT 1;
  IF cur_uid = p_user_id THEN
    RAISE EXCEPTION 'Tidak dapat menghapus akun Admin yang sedang aktif digunakan.';
  END IF;

  DELETE FROM public.app_users WHERE id = p_user_id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_create_family(
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_allow_public_read BOOLEAN DEFAULT TRUE
)
RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  clean_name TEXT;
  slug_val TEXT;
  new_fam public.families%ROWTYPE;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat membuat keluarga baru.';
  END IF;

  clean_name := trim(COALESCE(p_name, ''));
  IF char_length(clean_name) = 0 THEN
    RAISE EXCEPTION 'Nama keluarga wajib diisi.';
  END IF;

  slug_val := regexp_replace(lower(clean_name), '[^a-z0-9]+', '-', 'g') || '-' || substr(gen_random_uuid()::text, 1, 6);

  INSERT INTO public.families (name, slug, description, allow_public_read, is_default)
  VALUES (clean_name, slug_val, NULLIF(trim(COALESCE(p_description, '')), ''), COALESCE(p_allow_public_read, TRUE), FALSE)
  RETURNING * INTO new_fam;

  INSERT INTO public.family_settings (family_id, family_name, description, access_mode)
  VALUES (
    new_fam.id,
    new_fam.name,
    new_fam.description,
    CASE WHEN new_fam.allow_public_read THEN 'public' ELSE 'private' END
  );

  INSERT INTO public.family_generations (family_id, generation_number, label, description)
  VALUES
    (new_fam.id, 1, 'Buyut / Leluhur', 'Generasi perintis atau leluhur keluarga'),
    (new_fam.id, 2, 'Kakek & Nenek', 'Generasi kedua dalam garis keturunan'),
    (new_fam.id, 3, 'Ayah & Ibu', 'Generasi orang tua'),
    (new_fam.id, 4, 'Anak', 'Generasi penerus utama'),
    (new_fam.id, 5, 'Cucu', 'Generasi cucu keluarga'),
    (new_fam.id, 6, 'Cicit', 'Generasi cicit keluarga');

  RETURN new_fam;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_family(
  p_family_id UUID,
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_allow_public_read BOOLEAN DEFAULT TRUE
)
RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  clean_name TEXT;
  updated_fam public.families%ROWTYPE;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat memperbarui data keluarga.';
  END IF;

  clean_name := trim(COALESCE(p_name, ''));
  IF char_length(clean_name) = 0 THEN
    RAISE EXCEPTION 'Nama keluarga wajib diisi.';
  END IF;

  UPDATE public.families
  SET
    name = clean_name,
    description = NULLIF(trim(COALESCE(p_description, '')), ''),
    allow_public_read = COALESCE(p_allow_public_read, allow_public_read)
  WHERE id = p_family_id
  RETURNING * INTO updated_fam;

  IF updated_fam.id IS NULL THEN
    RAISE EXCEPTION 'Keluarga tidak ditemukan.';
  END IF;

  UPDATE public.family_settings
  SET
    family_name = updated_fam.name,
    description = updated_fam.description,
    access_mode = CASE WHEN updated_fam.allow_public_read THEN 'public' ELSE 'private' END
  WHERE family_id = updated_fam.id;

  RETURN updated_fam;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_family(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  is_def BOOLEAN;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menghapus keluarga.';
  END IF;

  SELECT is_default INTO is_def FROM public.families WHERE id = p_family_id;
  IF is_def IS NULL THEN
    RAISE EXCEPTION 'Keluarga tidak ditemukan.';
  END IF;
  IF is_def = TRUE THEN
    RAISE EXCEPTION 'Keluarga utama bawaan tidak dapat dihapus.';
  END IF;

  DELETE FROM public.families WHERE id = p_family_id;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_assign_family_head(
  p_family_id UUID,
  p_member_id UUID DEFAULT NULL,
  p_user_id UUID DEFAULT NULL
)
RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  resolved_name TEXT;
  updated_fam public.families%ROWTYPE;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya Admin yang dapat menentukan Kepala Keluarga.';
  END IF;

  IF p_member_id IS NOT NULL THEN
    SELECT full_name INTO resolved_name
    FROM public.family_members
    WHERE id = p_member_id AND family_id = p_family_id;

    IF resolved_name IS NULL THEN
      RAISE EXCEPTION 'Anggota yang dipilih tidak berasal dari keluarga ini.';
    END IF;
  END IF;

  IF p_user_id IS NOT NULL THEN
    UPDATE public.app_users
    SET role = 'kepala_keluarga',
        family_id = p_family_id,
        member_id = COALESCE(p_member_id, member_id)
    WHERE id = p_user_id AND role <> 'admin';

    IF resolved_name IS NULL THEN
      SELECT full_name INTO resolved_name FROM public.app_users WHERE id = p_user_id;
    END IF;
  END IF;

  UPDATE public.families
  SET head_member_id = p_member_id,
      head_name = resolved_name
  WHERE id = p_family_id
  RETURNING * INTO updated_fam;

  RETURN updated_fam;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_change_own_password(
  p_current_password TEXT,
  p_new_password TEXT,
  p_new_email TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  cur_uid UUID;
  clean_email TEXT;
BEGIN
  IF NOT public.is_app_admin() THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat mengubah kredensial Admin.';
  END IF;

  SELECT user_id INTO cur_uid FROM public.current_session_info() LIMIT 1;
  IF NOT EXISTS (
    SELECT 1 FROM public.app_users
    WHERE id = cur_uid
      AND extensions.crypt(p_current_password, password_hash) = password_hash
  ) THEN
    RAISE EXCEPTION 'Kata sandi saat ini tidak sesuai.';
  END IF;

  IF char_length(COALESCE(trim(p_new_password), '')) < 6 THEN
    RAISE EXCEPTION 'Kata sandi baru minimal 6 karakter.';
  END IF;

  clean_email := NULLIF(lower(trim(COALESCE(p_new_email, ''))), '');

  UPDATE public.app_users
  SET password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10)),
      email = COALESCE(clean_email, email)
  WHERE id = cur_uid;

  RETURN TRUE;
END;
$$;

-- ============================================================================
-- 8. HAK AKSES SCHEMA, TABEL & FUNGSI (TIDAK MEMBUKA TABEL USER/SESI)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.families,
  public.family_members,
  public.family_generations,
  public.family_relationships,
  public.family_guardians,
  public.family_marriages,
  public.family_events,
  public.family_event_members,
  public.family_gallery,
  public.family_gallery_members,
  public.family_documents,
  public.family_settings,
  public.family_activity_logs
TO anon, authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.get_auth_bootstrap_status(),
  public.claim_initial_admin(TEXT, TEXT, TEXT),
  public.login_app_user(TEXT, TEXT, TEXT, UUID),
  public.open_public_family_session(UUID),
  public.get_current_session(),
  public.switch_admin_family(UUID),
  public.logout_app_session(),
  public.current_user_member_id(),
  public.can_write_storage_object(TEXT, TEXT),
  public.update_own_member_photo(TEXT),
  public.admin_list_users(),
  public.admin_upsert_user(UUID, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN),
  public.admin_delete_user(UUID),
  public.admin_create_family(TEXT, TEXT, BOOLEAN),
  public.admin_update_family(UUID, TEXT, TEXT, BOOLEAN),
  public.admin_delete_family(UUID),
  public.admin_assign_family_head(UUID, UUID, UUID),
  public.admin_change_own_password(TEXT, TEXT, TEXT)
TO anon, authenticated;

-- ============================================================================
-- 9. KEBIJAKAN RLS KETAT BERBASIS PERAN & PEMISAHAN KELUARGA (family_id)
-- ============================================================================
DO $$
BEGIN
  -- app_users & app_sessions: terkunci total dari akses langsung REST
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_users' AND policyname = 'deny_direct_app_users') THEN
    CREATE POLICY "deny_direct_app_users" ON public.app_users FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
  ELSE
    ALTER POLICY "deny_direct_app_users" ON public.app_users TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'app_sessions' AND policyname = 'deny_direct_app_sessions') THEN
    CREATE POLICY "deny_direct_app_sessions" ON public.app_sessions FOR ALL TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
  ELSE
    ALTER POLICY "deny_direct_app_sessions" ON public.app_sessions TO anon, authenticated USING (FALSE) WITH CHECK (FALSE);
  END IF;

  -- families (Baca: admin atau keluarga aktif; Ubah/Hapus/Buat: Admin saja)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'families' AND policyname = 'rbac_select_families') THEN
    CREATE POLICY "rbac_select_families" ON public.families FOR SELECT TO anon, authenticated USING (public.can_read_family(id));
  ELSE
    ALTER POLICY "rbac_select_families" ON public.families TO anon, authenticated USING (public.can_read_family(id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'families' AND policyname = 'rbac_insert_families') THEN
    CREATE POLICY "rbac_insert_families" ON public.families FOR INSERT TO anon, authenticated WITH CHECK (public.is_app_admin());
  ELSE
    ALTER POLICY "rbac_insert_families" ON public.families TO anon, authenticated WITH CHECK (public.is_app_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'families' AND policyname = 'rbac_update_families') THEN
    CREATE POLICY "rbac_update_families" ON public.families FOR UPDATE TO anon, authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin());
  ELSE
    ALTER POLICY "rbac_update_families" ON public.families TO anon, authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'families' AND policyname = 'rbac_delete_families') THEN
    CREATE POLICY "rbac_delete_families" ON public.families FOR DELETE TO anon, authenticated USING (public.is_app_admin() AND is_default = FALSE);
  ELSE
    ALTER POLICY "rbac_delete_families" ON public.families TO anon, authenticated USING (public.is_app_admin() AND is_default = FALSE);
  END IF;

  -- family_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_select_family_members') THEN
    CREATE POLICY "public_select_family_members" ON public.family_members FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_members" ON public.family_members TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_insert_family_members') THEN
    CREATE POLICY "public_insert_family_members" ON public.family_members FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(full_name)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_members" ON public.family_members TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(full_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_update_family_members') THEN
    CREATE POLICY "public_update_family_members" ON public.family_members FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(full_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_members" ON public.family_members TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(full_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_members' AND policyname = 'public_delete_family_members') THEN
    CREATE POLICY "public_delete_family_members" ON public.family_members FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_members" ON public.family_members TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_generations (Anggota hanya baca; Admin & Kepala Keluarga kelola keluarganya)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_generations' AND policyname = 'rbac_select_family_generations') THEN
    CREATE POLICY "rbac_select_family_generations" ON public.family_generations FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "rbac_select_family_generations" ON public.family_generations TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_generations' AND policyname = 'rbac_insert_family_generations') THEN
    CREATE POLICY "rbac_insert_family_generations" ON public.family_generations FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "rbac_insert_family_generations" ON public.family_generations TO anon, authenticated WITH CHECK (public.can_write_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_generations' AND policyname = 'rbac_update_family_generations') THEN
    CREATE POLICY "rbac_update_family_generations" ON public.family_generations FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "rbac_update_family_generations" ON public.family_generations TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_generations' AND policyname = 'rbac_delete_family_generations') THEN
    CREATE POLICY "rbac_delete_family_generations" ON public.family_generations FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "rbac_delete_family_generations" ON public.family_generations TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_relationships
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_select_family_relationships') THEN
    CREATE POLICY "public_select_family_relationships" ON public.family_relationships FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_relationships" ON public.family_relationships TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_insert_family_relationships') THEN
    CREATE POLICY "public_insert_family_relationships" ON public.family_relationships FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND person_id <> related_person_id);
  ELSE
    ALTER POLICY "public_insert_family_relationships" ON public.family_relationships TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND person_id <> related_person_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_update_family_relationships') THEN
    CREATE POLICY "public_update_family_relationships" ON public.family_relationships FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND person_id <> related_person_id);
  ELSE
    ALTER POLICY "public_update_family_relationships" ON public.family_relationships TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND person_id <> related_person_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_relationships' AND policyname = 'public_delete_family_relationships') THEN
    CREATE POLICY "public_delete_family_relationships" ON public.family_relationships FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_relationships" ON public.family_relationships TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_guardians
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_guardians' AND policyname = 'rbac_select_family_guardians') THEN
    CREATE POLICY "rbac_select_family_guardians" ON public.family_guardians FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "rbac_select_family_guardians" ON public.family_guardians TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_guardians' AND policyname = 'rbac_insert_family_guardians') THEN
    CREATE POLICY "rbac_insert_family_guardians" ON public.family_guardians FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND member_id <> guardian_member_id);
  ELSE
    ALTER POLICY "rbac_insert_family_guardians" ON public.family_guardians TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND member_id <> guardian_member_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_guardians' AND policyname = 'rbac_update_family_guardians') THEN
    CREATE POLICY "rbac_update_family_guardians" ON public.family_guardians FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND member_id <> guardian_member_id);
  ELSE
    ALTER POLICY "rbac_update_family_guardians" ON public.family_guardians TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND member_id <> guardian_member_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_guardians' AND policyname = 'rbac_delete_family_guardians') THEN
    CREATE POLICY "rbac_delete_family_guardians" ON public.family_guardians FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "rbac_delete_family_guardians" ON public.family_guardians TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_marriages
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_select_family_marriages') THEN
    CREATE POLICY "public_select_family_marriages" ON public.family_marriages FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_marriages" ON public.family_marriages TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_insert_family_marriages') THEN
    CREATE POLICY "public_insert_family_marriages" ON public.family_marriages FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND person_one_id <> person_two_id);
  ELSE
    ALTER POLICY "public_insert_family_marriages" ON public.family_marriages TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND person_one_id <> person_two_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_update_family_marriages') THEN
    CREATE POLICY "public_update_family_marriages" ON public.family_marriages FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND person_one_id <> person_two_id);
  ELSE
    ALTER POLICY "public_update_family_marriages" ON public.family_marriages TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND person_one_id <> person_two_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_marriages' AND policyname = 'public_delete_family_marriages') THEN
    CREATE POLICY "public_delete_family_marriages" ON public.family_marriages FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_marriages" ON public.family_marriages TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_events
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_select_family_events') THEN
    CREATE POLICY "public_select_family_events" ON public.family_events FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_events" ON public.family_events TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_insert_family_events') THEN
    CREATE POLICY "public_insert_family_events" ON public.family_events FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_events" ON public.family_events TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_update_family_events') THEN
    CREATE POLICY "public_update_family_events" ON public.family_events FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_events" ON public.family_events TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_events' AND policyname = 'public_delete_family_events') THEN
    CREATE POLICY "public_delete_family_events" ON public.family_events FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_events" ON public.family_events TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_event_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_select_family_event_members') THEN
    CREATE POLICY "public_select_family_event_members" ON public.family_event_members FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_event_members" ON public.family_event_members TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_insert_family_event_members') THEN
    CREATE POLICY "public_insert_family_event_members" ON public.family_event_members FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND event_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_insert_family_event_members" ON public.family_event_members TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND event_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_update_family_event_members') THEN
    CREATE POLICY "public_update_family_event_members" ON public.family_event_members FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND event_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_update_family_event_members" ON public.family_event_members TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND event_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_event_members' AND policyname = 'public_delete_family_event_members') THEN
    CREATE POLICY "public_delete_family_event_members" ON public.family_event_members FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_event_members" ON public.family_event_members TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_gallery
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_select_family_gallery') THEN
    CREATE POLICY "public_select_family_gallery" ON public.family_gallery FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_gallery" ON public.family_gallery TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_insert_family_gallery') THEN
    CREATE POLICY "public_insert_family_gallery" ON public.family_gallery FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1 AND char_length(trim(image_url)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_gallery" ON public.family_gallery TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1 AND char_length(trim(image_url)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_update_family_gallery') THEN
    CREATE POLICY "public_update_family_gallery" ON public.family_gallery FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_gallery" ON public.family_gallery TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(title)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery' AND policyname = 'public_delete_family_gallery') THEN
    CREATE POLICY "public_delete_family_gallery" ON public.family_gallery FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_gallery" ON public.family_gallery TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_gallery_members
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_select_family_gallery_members') THEN
    CREATE POLICY "public_select_family_gallery_members" ON public.family_gallery_members FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_insert_family_gallery_members') THEN
    CREATE POLICY "public_insert_family_gallery_members" ON public.family_gallery_members FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND gallery_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_insert_family_gallery_members" ON public.family_gallery_members TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND gallery_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_update_family_gallery_members') THEN
    CREATE POLICY "public_update_family_gallery_members" ON public.family_gallery_members FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND gallery_id IS NOT NULL AND member_id IS NOT NULL);
  ELSE
    ALTER POLICY "public_update_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND gallery_id IS NOT NULL AND member_id IS NOT NULL);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_gallery_members' AND policyname = 'public_delete_family_gallery_members') THEN
    CREATE POLICY "public_delete_family_gallery_members" ON public.family_gallery_members FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_gallery_members" ON public.family_gallery_members TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_documents
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_select_family_documents') THEN
    CREATE POLICY "public_select_family_documents" ON public.family_documents FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_documents" ON public.family_documents TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_insert_family_documents') THEN
    CREATE POLICY "public_insert_family_documents" ON public.family_documents FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(document_name)) >= 1 AND char_length(trim(file_url)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_documents" ON public.family_documents TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(document_name)) >= 1 AND char_length(trim(file_url)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_update_family_documents') THEN
    CREATE POLICY "public_update_family_documents" ON public.family_documents FOR UPDATE TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(document_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_documents" ON public.family_documents TO anon, authenticated USING (public.can_write_family(family_id)) WITH CHECK (public.can_write_family(family_id) AND char_length(trim(document_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_documents' AND policyname = 'public_delete_family_documents') THEN
    CREATE POLICY "public_delete_family_documents" ON public.family_documents FOR DELETE TO anon, authenticated USING (public.can_write_family(family_id));
  ELSE
    ALTER POLICY "public_delete_family_documents" ON public.family_documents TO anon, authenticated USING (public.can_write_family(family_id));
  END IF;

  -- family_settings (Pengaturan Silsilah & Keamanan: hanya ADMIN yang boleh ubah!)
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_select_family_settings') THEN
    CREATE POLICY "public_select_family_settings" ON public.family_settings FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_settings" ON public.family_settings TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_insert_family_settings') THEN
    CREATE POLICY "public_insert_family_settings" ON public.family_settings FOR INSERT TO anon, authenticated WITH CHECK (public.is_app_admin() AND char_length(trim(family_name)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_settings" ON public.family_settings TO anon, authenticated WITH CHECK (public.is_app_admin() AND char_length(trim(family_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_update_family_settings') THEN
    CREATE POLICY "public_update_family_settings" ON public.family_settings FOR UPDATE TO anon, authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin() AND char_length(trim(family_name)) >= 1);
  ELSE
    ALTER POLICY "public_update_family_settings" ON public.family_settings TO anon, authenticated USING (public.is_app_admin()) WITH CHECK (public.is_app_admin() AND char_length(trim(family_name)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_settings' AND policyname = 'public_delete_family_settings') THEN
    CREATE POLICY "public_delete_family_settings" ON public.family_settings FOR DELETE TO anon, authenticated USING (public.is_app_admin());
  ELSE
    ALTER POLICY "public_delete_family_settings" ON public.family_settings TO anon, authenticated USING (public.is_app_admin());
  END IF;

  -- family_activity_logs
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_select_family_activity_logs') THEN
    CREATE POLICY "public_select_family_activity_logs" ON public.family_activity_logs FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "public_select_family_activity_logs" ON public.family_activity_logs TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_insert_family_activity_logs') THEN
    CREATE POLICY "public_insert_family_activity_logs" ON public.family_activity_logs FOR INSERT TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(description)) >= 1);
  ELSE
    ALTER POLICY "public_insert_family_activity_logs" ON public.family_activity_logs TO anon, authenticated WITH CHECK (public.can_write_family(family_id) AND char_length(trim(description)) >= 1);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_activity_logs' AND policyname = 'public_delete_family_activity_logs') THEN
    CREATE POLICY "public_delete_family_activity_logs" ON public.family_activity_logs FOR DELETE TO anon, authenticated USING (public.is_app_admin());
  ELSE
    ALTER POLICY "public_delete_family_activity_logs" ON public.family_activity_logs TO anon, authenticated USING (public.is_app_admin());
  END IF;
END $$;

-- ============================================================================
-- 10. SUPABASE REALTIME PUBLICATION (TANPA TABEL SENSITIF)
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOR tbl IN
      SELECT unnest(ARRAY[
        'families',
        'family_members',
        'family_generations',
        'family_relationships',
        'family_guardians',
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
-- 11. SUPABASE STORAGE BUCKETS & STORAGE RLS PER KELUARGA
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
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_read_storage_object(bucket_id, name));
  ELSE
    ALTER POLICY "storage_public_read_photos" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_read_storage_object(bucket_id, name));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_insert_files') THEN
    CREATE POLICY "storage_public_insert_files" ON storage.objects
      FOR INSERT TO anon, authenticated
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  ELSE
    ALTER POLICY "storage_public_insert_files" ON storage.objects
      TO anon, authenticated
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_update_files') THEN
    CREATE POLICY "storage_public_update_files" ON storage.objects
      FOR UPDATE TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name))
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  ELSE
    ALTER POLICY "storage_public_update_files" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name))
      WITH CHECK (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'storage_public_delete_files') THEN
    CREATE POLICY "storage_public_delete_files" ON storage.objects
      FOR DELETE TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  ELSE
    ALTER POLICY "storage_public_delete_files" ON storage.objects
      TO anon, authenticated
      USING (bucket_id IN ('family-photos', 'family-gallery', 'family-documents') AND public.can_write_storage_object(bucket_id, name));
  END IF;
END $$;

-- ============================================================================
-- 12. OTOMATISASI RELASI KEKERABATAN, GENERASI BIOLOGIS & STATUS PERNIKAHAN
-- ============================================================================

-- Tabel materialisasi relasi otomatis (read-only bagi anggota, disinkronkan oleh trigger/RPC)
CREATE TABLE IF NOT EXISTS public.family_derived_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  related_member_id UUID NOT NULL REFERENCES public.family_members(id) ON DELETE CASCADE,
  relationship_type TEXT NOT NULL,
  relationship_label TEXT NOT NULL,
  relationship_side TEXT NOT NULL DEFAULT 'neutral' CHECK (
    relationship_side IN ('paternal', 'maternal', 'both', 'neutral')
  ),
  relationship_category TEXT NOT NULL DEFAULT 'biological' CHECK (
    relationship_category IN ('biological', 'marriage', 'adoptive', 'step', 'guardian', 'foster', 'extended', 'custom')
  ),
  depth INTEGER NOT NULL DEFAULT 1,
  is_auto BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_derived_no_self CHECK (member_id <> related_member_id),
  CONSTRAINT uq_family_derived_rel UNIQUE (family_id, member_id, related_member_id, relationship_type)
);

ALTER TABLE public.family_derived_relationships ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_derived_rel_family_id ON public.family_derived_relationships (family_id);
CREATE INDEX IF NOT EXISTS idx_derived_rel_member_id ON public.family_derived_relationships (member_id);
CREATE INDEX IF NOT EXISTS idx_derived_rel_related_id ON public.family_derived_relationships (related_member_id);

GRANT SELECT ON public.family_derived_relationships TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'family_derived_relationships' AND policyname = 'rbac_select_derived_relationships') THEN
    CREATE POLICY "rbac_select_derived_relationships" ON public.family_derived_relationships
      FOR SELECT TO anon, authenticated USING (public.can_read_family(family_id));
  ELSE
    ALTER POLICY "rbac_select_derived_relationships" ON public.family_derived_relationships
      TO anon, authenticated USING (public.can_read_family(family_id));
  END IF;
END $$;

-- Backfill aman father_id & mother_id dari family_relationships yang sudah ada (tanpa menghapus data)
UPDATE public.family_members child_m
SET father_id = COALESCE(
  child_m.father_id,
  (
    SELECT r.person_id
    FROM public.family_relationships r
    INNER JOIN public.family_members pm ON pm.id = r.person_id
    WHERE r.related_person_id = child_m.id
      AND r.family_id = child_m.family_id
      AND (r.relationship_type = 'father' OR (r.relationship_type = 'parent' AND pm.gender = 'male'))
    ORDER BY r.created_at ASC
    LIMIT 1
  ),
  (
    SELECT r.related_person_id
    FROM public.family_relationships r
    INNER JOIN public.family_members pm ON pm.id = r.related_person_id
    WHERE r.person_id = child_m.id
      AND r.family_id = child_m.family_id
      AND r.relationship_type IN ('child', 'son', 'daughter')
      AND pm.gender = 'male'
    ORDER BY r.created_at ASC
    LIMIT 1
  )
),
mother_id = COALESCE(
  child_m.mother_id,
  (
    SELECT r.person_id
    FROM public.family_relationships r
    INNER JOIN public.family_members pm ON pm.id = r.person_id
    WHERE r.related_person_id = child_m.id
      AND r.family_id = child_m.family_id
      AND (r.relationship_type = 'mother' OR (r.relationship_type = 'parent' AND pm.gender = 'female'))
    ORDER BY r.created_at ASC
    LIMIT 1
  ),
  (
    SELECT r.related_person_id
    FROM public.family_relationships r
    INNER JOIN public.family_members pm ON pm.id = r.related_person_id
    WHERE r.person_id = child_m.id
      AND r.family_id = child_m.family_id
      AND r.relationship_type IN ('child', 'son', 'daughter')
      AND pm.gender = 'female'
    ORDER BY r.created_at ASC
    LIMIT 1
  )
)
WHERE child_m.father_id IS NULL OR child_m.mother_id IS NULL;

-- Validasi father_id / mother_id pada family_members agar bebas siklus & lintas keluarga
CREATE OR REPLACE FUNCTION public.validate_member_parents()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  f_fam UUID;
  m_fam UUID;
  has_cycle BOOLEAN;
  has_spouse_conflict BOOLEAN;
BEGIN
  IF NEW.father_id = NEW.id OR NEW.mother_id = NEW.id THEN
    RAISE EXCEPTION 'Anggota tidak dapat ditetapkan sebagai orang tua bagi dirinya sendiri.';
  END IF;

  IF NEW.father_id IS NOT NULL AND NEW.mother_id IS NOT NULL AND NEW.father_id = NEW.mother_id THEN
    RAISE EXCEPTION 'Ayah biologis dan Ibu biologis harus merupakan dua anggota yang berbeda.';
  END IF;

  IF NEW.father_id IS NOT NULL THEN
    SELECT family_id INTO f_fam FROM public.family_members WHERE id = NEW.father_id;
    IF f_fam IS NULL OR f_fam <> NEW.family_id THEN
      RAISE EXCEPTION 'Ayah biologis harus berasal dari pohon keluarga yang sama.';
    END IF;
  END IF;

  IF NEW.mother_id IS NOT NULL THEN
    SELECT family_id INTO m_fam FROM public.family_members WHERE id = NEW.mother_id;
    IF m_fam IS NULL OR m_fam <> NEW.family_id THEN
      RAISE EXCEPTION 'Ibu biologis harus berasal dari pohon keluarga yang sama.';
    END IF;
  END IF;

  IF NEW.father_id IS NOT NULL OR NEW.mother_id IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.family_marriages mr
      WHERE mr.family_id = NEW.family_id
        AND (
          (mr.person_one_id = NEW.id AND mr.person_two_id IN (NEW.father_id, NEW.mother_id))
          OR (mr.person_two_id = NEW.id AND mr.person_one_id IN (NEW.father_id, NEW.mother_id))
        )
    ) INTO has_spouse_conflict;

    IF has_spouse_conflict THEN
      RAISE EXCEPTION 'Pasangan pernikahan tidak dapat ditetapkan sebagai orang tua biologis.';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      WITH RECURSIVE bio_anc AS (
        SELECT p_id AS anc_id
        FROM (VALUES (NEW.father_id), (NEW.mother_id)) AS v(p_id)
        WHERE p_id IS NOT NULL
        UNION
        SELECT parent_id
        FROM (
          SELECT fm.father_id AS parent_id, fm.id AS child_id
          FROM public.family_members fm WHERE fm.family_id = NEW.family_id AND fm.father_id IS NOT NULL
          UNION ALL
          SELECT fm.mother_id AS parent_id, fm.id AS child_id
          FROM public.family_members fm WHERE fm.family_id = NEW.family_id AND fm.mother_id IS NOT NULL
          UNION ALL
          SELECT r.person_id AS parent_id, r.related_person_id AS child_id
          FROM public.family_relationships r
          WHERE r.family_id = NEW.family_id AND r.relationship_type IN ('father', 'mother', 'parent')
        ) edges
        INNER JOIN bio_anc a ON edges.child_id = a.anc_id
      )
      SELECT EXISTS (SELECT 1 FROM bio_anc WHERE anc_id = NEW.id) INTO has_cycle;

      IF has_cycle THEN
        RAISE EXCEPTION 'Penetapan orang tua ditolak karena membentuk siklus keturunan melingkar.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_validate_member_parents
  BEFORE INSERT OR UPDATE OF father_id, mother_id, family_id ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.validate_member_parents();

-- Fungsi rekalkulasi seluruh relasi turunan, generasi biologis, deteksi konflik, dan status pernikahan
CREATE OR REPLACE FUNCTION public.recalculate_family_kinship_and_generations(p_family_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_already TEXT;
BEGIN
  IF p_family_id IS NULL THEN
    RETURN;
  END IF;

  v_already := current_setting('app.recalc_running', true);
  IF v_already = 'on' THEN
    RETURN;
  END IF;

  PERFORM set_config('app.recalc_running', 'on', true);

  BEGIN
    CREATE TEMP TABLE IF NOT EXISTS _tmp_bio_edges (
      parent_id UUID NOT NULL,
      child_id UUID NOT NULL,
      PRIMARY KEY (parent_id, child_id)
    ) ON COMMIT DROP;
    TRUNCATE TABLE _tmp_bio_edges;

    CREATE TEMP TABLE IF NOT EXISTS _tmp_spouses (
      a_id UUID NOT NULL,
      b_id UUID NOT NULL,
      PRIMARY KEY (a_id, b_id)
    ) ON COMMIT DROP;
    TRUNCATE TABLE _tmp_spouses;

    CREATE TEMP TABLE IF NOT EXISTS _tmp_gen_levels (
      member_id UUID PRIMARY KEY,
      lvl INTEGER NOT NULL
    ) ON COMMIT DROP;
    TRUNCATE TABLE _tmp_gen_levels;

    -- 1. Kumpulkan semua hubungan orang tua -> anak biologis
    INSERT INTO _tmp_bio_edges (parent_id, child_id)
    SELECT DISTINCT parent_id, child_id
    FROM (
      SELECT fm.father_id AS parent_id, fm.id AS child_id
      FROM public.family_members fm
      WHERE fm.family_id = p_family_id AND fm.father_id IS NOT NULL
      UNION ALL
      SELECT fm.mother_id AS parent_id, fm.id AS child_id
      FROM public.family_members fm
      WHERE fm.family_id = p_family_id AND fm.mother_id IS NOT NULL
      UNION ALL
      SELECT r.person_id AS parent_id, r.related_person_id AS child_id
      FROM public.family_relationships r
      WHERE r.family_id = p_family_id
        AND r.relationship_type IN ('father', 'mother', 'parent')
      UNION ALL
      SELECT r.related_person_id AS parent_id, r.person_id AS child_id
      FROM public.family_relationships r
      WHERE r.family_id = p_family_id
        AND r.relationship_type IN ('child', 'son', 'daughter')
    ) raw_bio
    WHERE parent_id <> child_id
      AND EXISTS (SELECT 1 FROM public.family_members m WHERE m.id = parent_id AND m.family_id = p_family_id)
      AND EXISTS (SELECT 1 FROM public.family_members m WHERE m.id = child_id AND m.family_id = p_family_id)
    ON CONFLICT DO NOTHING;

    -- 2. Kumpulkan seluruh ikatan pasangan simetris
    INSERT INTO _tmp_spouses (a_id, b_id)
    SELECT DISTINCT s1, s2
    FROM (
      SELECT mr.person_one_id AS s1, mr.person_two_id AS s2
      FROM public.family_marriages mr
      WHERE mr.family_id = p_family_id
      UNION ALL
      SELECT mr.person_two_id AS s1, mr.person_one_id AS s2
      FROM public.family_marriages mr
      WHERE mr.family_id = p_family_id
      UNION ALL
      SELECT r.person_id AS s1, r.related_person_id AS s2
      FROM public.family_relationships r
      WHERE r.family_id = p_family_id AND r.relationship_type IN ('spouse', 'husband', 'wife')
      UNION ALL
      SELECT r.related_person_id AS s1, r.person_id AS s2
      FROM public.family_relationships r
      WHERE r.family_id = p_family_id AND r.relationship_type IN ('spouse', 'husband', 'wife')
    ) sp
    WHERE s1 <> s2
      AND EXISTS (SELECT 1 FROM public.family_members m WHERE m.id = s1 AND m.family_id = p_family_id)
      AND EXISTS (SELECT 1 FROM public.family_members m WHERE m.id = s2 AND m.family_id = p_family_id)
    ON CONFLICT DO NOTHING;

    -- 3. Hitung generasi biologis secara topologis (akar = Gen 1, anak = ayah/ibu + 1)
    -- 3a. Inisialisasi dari custom_generation yang ditentukan eksplisit
    INSERT INTO _tmp_gen_levels (member_id, lvl)
    SELECT fm.id, fm.custom_generation
    FROM public.family_members fm
    WHERE fm.family_id = p_family_id
      AND fm.custom_generation IS NOT NULL
      AND fm.custom_generation BETWEEN 1 AND 30
    ON CONFLICT (member_id) DO UPDATE
    SET lvl = EXCLUDED.lvl;

    -- 3b. Inisialisasi akar yang belum memiliki level
    INSERT INTO _tmp_gen_levels (member_id, lvl)
    SELECT fm.id, 1
    FROM public.family_members fm
    WHERE fm.family_id = p_family_id
      AND NOT EXISTS (SELECT 1 FROM _tmp_bio_edges e WHERE e.child_id = fm.id)
      AND (
        EXISTS (SELECT 1 FROM _tmp_bio_edges e WHERE e.parent_id = fm.id)
        OR EXISTS (SELECT 1 FROM _tmp_spouses sp WHERE sp.a_id = fm.id)
      )
    ON CONFLICT (member_id) DO NOTHING;

    -- Propagasi berulang (maks 30 kedalaman generasi)
    FOR i IN 1..30 LOOP
      INSERT INTO _tmp_gen_levels (member_id, lvl)
      SELECT e.child_id, MAX(g.lvl) + 1
      FROM _tmp_bio_edges e
      INNER JOIN _tmp_gen_levels g ON g.member_id = e.parent_id
      GROUP BY e.child_id
      ON CONFLICT (member_id) DO UPDATE
      SET lvl = CASE
        -- Jika anggota memiliki custom_generation eksplisit, pertahankan custom_generation
        WHEN EXISTS (
          SELECT 1 FROM public.family_members fm
          WHERE fm.id = _tmp_gen_levels.member_id AND fm.custom_generation IS NOT NULL
        ) THEN _tmp_gen_levels.lvl
        ELSE GREATEST(_tmp_gen_levels.lvl, EXCLUDED.lvl)
      END;

      -- Selaraskan pasangan yang belum memiliki level dari pasangannya
      INSERT INTO _tmp_gen_levels (member_id, lvl)
      SELECT sp.b_id, g.lvl
      FROM _tmp_spouses sp
      INNER JOIN _tmp_gen_levels g ON g.member_id = sp.a_id
      WHERE NOT EXISTS (SELECT 1 FROM _tmp_bio_edges e WHERE e.child_id = sp.b_id)
        AND NOT EXISTS (
          SELECT 1 FROM public.family_members fm
          WHERE fm.id = sp.b_id AND fm.custom_generation IS NOT NULL
        )
      ON CONFLICT (member_id) DO NOTHING;

      -- Propagasi balik bila salah satu pasangan punya orang tua di komponen terhubung
      INSERT INTO _tmp_gen_levels (member_id, lvl)
      SELECT sp.b_id, g.lvl
      FROM _tmp_spouses sp
      INNER JOIN _tmp_gen_levels g ON g.member_id = sp.a_id
      WHERE EXISTS (SELECT 1 FROM _tmp_bio_edges e WHERE e.child_id = sp.b_id)
        AND NOT EXISTS (
          SELECT 1 FROM public.family_members fm
          WHERE fm.id = sp.b_id AND fm.custom_generation IS NOT NULL
        )
      ON CONFLICT (member_id) DO UPDATE
      SET lvl = GREATEST(_tmp_gen_levels.lvl, EXCLUDED.lvl)
      WHERE _tmp_gen_levels.lvl < EXCLUDED.lvl;
    END LOOP;

    -- Perbarui generasi, status konflik orang tua berbeda generasi, & status pernikahan di family_members
    UPDATE public.family_members fm
    SET
      generation_number = COALESCE(fm.custom_generation, computed.next_gen),
      generation_conflict = computed.has_conflict,
      generation_conflict_note = computed.conflict_note,
      marital_status = computed.next_marital
    FROM (
      SELECT
        m.id AS target_id,
        gl.lvl AS next_gen,
        COALESCE(conf.has_diff, FALSE) AS has_conflict,
        conf.note AS conflict_note,
        COALESCE(ms.derived_status, 'unmarried') AS next_marital
      FROM public.family_members m
      LEFT JOIN _tmp_gen_levels gl ON gl.member_id = m.id
      LEFT JOIN LATERAL (
        SELECT
          COUNT(DISTINCT pg.lvl) > 1 AS has_diff,
          CASE
            WHEN COUNT(DISTINCT pg.lvl) > 1 THEN
              'Orang tua biologis berada pada generasi berbeda (' ||
              string_agg(DISTINCT (pm.full_name || ': Gen ' || pg.lvl), ' vs ' ORDER BY (pm.full_name || ': Gen ' || pg.lvl)) ||
              '). Harap periksa keterkaitan orang tua.'
            ELSE NULL
          END AS note
        FROM _tmp_bio_edges pe
        INNER JOIN _tmp_gen_levels pg ON pg.member_id = pe.parent_id
        INNER JOIN public.family_members pm ON pm.id = pe.parent_id
        WHERE pe.child_id = m.id
      ) conf ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          CASE
            WHEN EXISTS (
              SELECT 1 FROM public.family_marriages mr
              WHERE mr.family_id = p_family_id
                AND (mr.person_one_id = m.id OR mr.person_two_id = m.id)
                AND mr.marriage_status = 'married'
            ) THEN 'married'
            WHEN EXISTS (
              SELECT 1 FROM public.family_marriages mr
              WHERE mr.family_id = p_family_id
                AND (mr.person_one_id = m.id OR mr.person_two_id = m.id)
            ) THEN (
              SELECT mr2.marriage_status
              FROM public.family_marriages mr2
              WHERE mr2.family_id = p_family_id
                AND (mr2.person_one_id = m.id OR mr2.person_two_id = m.id)
              ORDER BY COALESCE(mr2.divorce_date, mr2.marriage_date, mr2.created_at::date) DESC, mr2.updated_at DESC
              LIMIT 1
            )
            WHEN EXISTS (
              SELECT 1 FROM public.family_relationships r
              WHERE r.family_id = p_family_id
                AND r.relationship_type IN ('spouse', 'husband', 'wife')
                AND (r.person_id = m.id OR r.related_person_id = m.id)
            ) THEN 'married'
            ELSE 'unmarried'
          END AS derived_status
      ) ms ON TRUE
      WHERE m.family_id = p_family_id
    ) computed
    WHERE fm.id = computed.target_id
      AND (
        fm.generation_number IS DISTINCT FROM computed.next_gen
        OR fm.generation_conflict IS DISTINCT FROM computed.has_conflict
        OR fm.generation_conflict_note IS DISTINCT FROM computed.conflict_note
        OR fm.marital_status IS DISTINCT FROM computed.next_marital
      );

    -- 4. Bangun ulang tabel family_derived_relationships tanpa duplikasi
    DELETE FROM public.family_derived_relationships WHERE family_id = p_family_id;

    -- Orang tua biologis
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT
      p_family_id, e.child_id, e.parent_id,
      CASE WHEN pm.gender = 'male' THEN 'father' WHEN pm.gender = 'female' THEN 'mother' ELSE 'parent' END,
      CASE WHEN pm.gender = 'male' THEN 'Ayah' WHEN pm.gender = 'female' THEN 'Ibu' ELSE 'Orang Tua' END,
      CASE WHEN pm.gender = 'male' THEN 'paternal' WHEN pm.gender = 'female' THEN 'maternal' ELSE 'neutral' END,
      'biological', 1
    FROM _tmp_bio_edges e
    INNER JOIN public.family_members pm ON pm.id = e.parent_id
    ON CONFLICT DO NOTHING;

    -- Anak biologis
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT
      p_family_id, e.parent_id, e.child_id,
      CASE WHEN cm.gender = 'male' THEN 'son' WHEN cm.gender = 'female' THEN 'daughter' ELSE 'child' END,
      CASE WHEN cm.gender = 'male' THEN 'Anak Laki-laki' WHEN cm.gender = 'female' THEN 'Anak Perempuan' ELSE 'Anak' END,
      'neutral', 'biological', 1
    FROM _tmp_bio_edges e
    INNER JOIN public.family_members cm ON cm.id = e.child_id
    ON CONFLICT DO NOTHING;

    -- Saudara kandung (otomatis dari orang tua biologis yang sama)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e1.child_id, e2.child_id,
      CASE WHEN s2.gender = 'male' THEN 'brother' WHEN s2.gender = 'female' THEN 'sister' ELSE 'sibling' END,
      CASE
        WHEN s2.birth_date IS NOT NULL AND s1.birth_date IS NOT NULL AND s2.birth_date < s1.birth_date THEN 'Kakak'
        WHEN s2.birth_date IS NOT NULL AND s1.birth_date IS NOT NULL AND s2.birth_date > s1.birth_date THEN 'Adik'
        WHEN s2.gender = 'male' THEN 'Saudara Laki-laki'
        WHEN s2.gender = 'female' THEN 'Saudara Perempuan'
        ELSE 'Saudara Kandung'
      END,
      'neutral', 'biological', 1
    FROM _tmp_bio_edges e1
    INNER JOIN _tmp_bio_edges e2 ON e1.parent_id = e2.parent_id AND e1.child_id <> e2.child_id
    INNER JOIN public.family_members s1 ON s1.id = e1.child_id
    INNER JOIN public.family_members s2 ON s2.id = e2.child_id
    ON CONFLICT DO NOTHING;

    -- Kakek & Nenek (dari pihak Ayah maupun Ibu)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e_child.child_id, e_parent.parent_id,
      CASE
        WHEN pm.gender = 'male' AND gpm.gender = 'female' THEN 'paternal_grandmother'
        WHEN pm.gender = 'male' THEN 'paternal_grandfather'
        WHEN pm.gender = 'female' AND gpm.gender = 'female' THEN 'maternal_grandmother'
        WHEN pm.gender = 'female' THEN 'maternal_grandfather'
        ELSE 'grandparent'
      END,
      CASE
        WHEN pm.gender = 'male' AND gpm.gender = 'female' THEN 'Nenek dari pihak Ayah'
        WHEN pm.gender = 'male' THEN 'Kakek dari pihak Ayah'
        WHEN pm.gender = 'female' AND gpm.gender = 'female' THEN 'Nenek dari pihak Ibu'
        WHEN pm.gender = 'female' THEN 'Kakek dari pihak Ibu'
        WHEN gpm.gender = 'female' THEN 'Nenek'
        ELSE 'Kakek'
      END,
      CASE WHEN pm.gender = 'male' THEN 'paternal' WHEN pm.gender = 'female' THEN 'maternal' ELSE 'neutral' END,
      'biological', 2
    FROM _tmp_bio_edges e_child
    INNER JOIN _tmp_bio_edges e_parent ON e_parent.child_id = e_child.parent_id
    INNER JOIN public.family_members pm ON pm.id = e_child.parent_id
    INNER JOIN public.family_members gpm ON gpm.id = e_parent.parent_id
    WHERE e_child.child_id <> e_parent.parent_id
    ON CONFLICT DO NOTHING;

    -- Cucu (balikan dari Kakek/Nenek)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e_parent.parent_id, e_child.child_id,
      CASE WHEN gcm.gender = 'male' THEN 'grandson' WHEN gcm.gender = 'female' THEN 'granddaughter' ELSE 'grandchild' END,
      CASE WHEN gcm.gender = 'male' THEN 'Cucu Laki-laki' WHEN gcm.gender = 'female' THEN 'Cucu Perempuan' ELSE 'Cucu' END,
      'neutral', 'biological', 2
    FROM _tmp_bio_edges e_child
    INNER JOIN _tmp_bio_edges e_parent ON e_parent.child_id = e_child.parent_id
    INNER JOIN public.family_members gcm ON gcm.id = e_child.child_id
    WHERE e_child.child_id <> e_parent.parent_id
    ON CONFLICT DO NOTHING;

    -- Paman & Bibi (saudara kandung Ayah/Ibu)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e_child.child_id, e_sib.child_id,
      CASE
        WHEN pm.gender = 'female' AND ua.gender = 'female' THEN 'maternal_aunt'
        WHEN pm.gender = 'female' THEN 'maternal_uncle'
        WHEN ua.gender = 'female' THEN 'paternal_aunt'
        ELSE 'paternal_uncle'
      END,
      CASE
        WHEN pm.gender = 'female' AND ua.gender = 'female' THEN 'Bibi dari pihak Ibu'
        WHEN pm.gender = 'female' THEN 'Paman dari pihak Ibu'
        WHEN ua.gender = 'female' THEN 'Bibi dari pihak Ayah'
        ELSE 'Paman dari pihak Ayah'
      END,
      CASE WHEN pm.gender = 'female' THEN 'maternal' ELSE 'paternal' END,
      'extended', 2
    FROM _tmp_bio_edges e_child
    INNER JOIN public.family_members pm ON pm.id = e_child.parent_id
    INNER JOIN _tmp_bio_edges e_gp ON e_gp.child_id = e_child.parent_id
    INNER JOIN _tmp_bio_edges e_sib ON e_sib.parent_id = e_gp.parent_id AND e_sib.child_id <> e_child.parent_id
    INNER JOIN public.family_members ua ON ua.id = e_sib.child_id
    WHERE e_child.child_id <> e_sib.child_id
    ON CONFLICT DO NOTHING;

    -- Sepupu (anak dari saudara kandung orang tua)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e_child.child_id, e_cousin.child_id,
      CASE WHEN pm.gender = 'female' THEN 'maternal_cousin' ELSE 'paternal_cousin' END,
      CASE
        WHEN pm.gender = 'female' AND cm.gender = 'male' THEN 'Sepupu Laki-laki dari pihak Ibu'
        WHEN pm.gender = 'female' AND cm.gender = 'female' THEN 'Sepupu Perempuan dari pihak Ibu'
        WHEN pm.gender = 'female' THEN 'Sepupu dari pihak Ibu'
        WHEN cm.gender = 'male' THEN 'Sepupu Laki-laki dari pihak Ayah'
        WHEN cm.gender = 'female' THEN 'Sepupu Perempuan dari pihak Ayah'
        ELSE 'Sepupu dari pihak Ayah'
      END,
      CASE WHEN pm.gender = 'female' THEN 'maternal' ELSE 'paternal' END,
      'extended', 2
    FROM _tmp_bio_edges e_child
    INNER JOIN public.family_members pm ON pm.id = e_child.parent_id
    INNER JOIN _tmp_bio_edges e_gp ON e_gp.child_id = e_child.parent_id
    INNER JOIN _tmp_bio_edges e_sib ON e_sib.parent_id = e_gp.parent_id AND e_sib.child_id <> e_child.parent_id
    INNER JOIN _tmp_bio_edges e_cousin ON e_cousin.parent_id = e_sib.child_id
    INNER JOIN public.family_members cm ON cm.id = e_cousin.child_id
    WHERE e_child.child_id <> e_cousin.child_id
    ON CONFLICT DO NOTHING;

    -- Keponakan (anak dari saudara kandung)
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e1.child_id, e_kid.child_id,
      CASE WHEN km.gender = 'female' THEN 'niece' ELSE 'nephew' END,
      CASE WHEN km.gender = 'male' THEN 'Keponakan Laki-laki' WHEN km.gender = 'female' THEN 'Keponakan Perempuan' ELSE 'Keponakan' END,
      'neutral', 'extended', 2
    FROM _tmp_bio_edges e1
    INNER JOIN _tmp_bio_edges e2 ON e1.parent_id = e2.parent_id AND e1.child_id <> e2.child_id
    INNER JOIN _tmp_bio_edges e_kid ON e_kid.parent_id = e2.child_id
    INNER JOIN public.family_members km ON km.id = e_kid.child_id
    WHERE e1.child_id <> e_kid.child_id
    ON CONFLICT DO NOTHING;

    -- Mertua & Menantu & Ipar dari ikatan pasangan
    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, sp.a_id, e_sp.parent_id,
      'parent_in_law',
      CASE WHEN pm.gender = 'male' THEN 'Ayah Mertua' WHEN pm.gender = 'female' THEN 'Ibu Mertua' ELSE 'Mertua' END,
      'neutral', 'marriage', 1
    FROM _tmp_spouses sp
    INNER JOIN _tmp_bio_edges e_sp ON e_sp.child_id = sp.b_id
    INNER JOIN public.family_members pm ON pm.id = e_sp.parent_id
    WHERE sp.a_id <> e_sp.parent_id
    ON CONFLICT DO NOTHING;

    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, e_ch.parent_id, sp.b_id,
      'child_in_law', 'Menantu', 'neutral', 'marriage', 1
    FROM _tmp_bio_edges e_ch
    INNER JOIN _tmp_spouses sp ON sp.a_id = e_ch.child_id
    WHERE e_ch.parent_id <> sp.b_id
    ON CONFLICT DO NOTHING;

    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, sp.a_id, sib2.child_id,
      'sibling_in_law', 'Saudara Ipar', 'neutral', 'marriage', 1
    FROM _tmp_spouses sp
    INNER JOIN _tmp_bio_edges sib1 ON sib1.child_id = sp.b_id
    INNER JOIN _tmp_bio_edges sib2 ON sib2.parent_id = sib1.parent_id AND sib2.child_id <> sp.b_id
    WHERE sp.a_id <> sib2.child_id
    ON CONFLICT DO NOTHING;

    INSERT INTO public.family_derived_relationships (
      family_id, member_id, related_member_id, relationship_type, relationship_label, relationship_side, relationship_category, depth
    )
    SELECT DISTINCT
      p_family_id, sib1.child_id, sp.b_id,
      'sibling_in_law', 'Saudara Ipar', 'neutral', 'marriage', 1
    FROM _tmp_bio_edges sib1
    INNER JOIN _tmp_bio_edges sib2 ON sib2.parent_id = sib1.parent_id AND sib2.child_id <> sib1.child_id
    INNER JOIN _tmp_spouses sp ON sp.a_id = sib2.child_id
    WHERE sib1.child_id <> sp.b_id
    ON CONFLICT DO NOTHING;

    PERFORM set_config('app.recalc_running', 'off', true);
  EXCEPTION WHEN OTHERS THEN
    PERFORM set_config('app.recalc_running', 'off', true);
    RAISE;
  END;
END;
$$;

-- Validasi integritas orang tua biologis, cegah siklus keturunan, dan pastikan family_id konsisten
CREATE OR REPLACE FUNCTION public.trg_fn_validate_family_member()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent_fam UUID;
  v_is_cycle BOOLEAN := FALSE;
BEGIN
  IF NEW.full_name IS NULL OR char_length(trim(NEW.full_name)) < 2 THEN
    RAISE EXCEPTION 'Nama lengkap wajib diisi minimal 2 karakter.';
  END IF;

  IF NEW.father_id IS NOT NULL AND NEW.father_id = NEW.id THEN
    RAISE EXCEPTION 'Anggota tidak dapat menjadi ayah bagi dirinya sendiri.';
  END IF;

  IF NEW.mother_id IS NOT NULL AND NEW.mother_id = NEW.id THEN
    RAISE EXCEPTION 'Anggota tidak dapat menjadi ibu bagi dirinya sendiri.';
  END IF;

  IF NEW.father_id IS NOT NULL AND NEW.mother_id IS NOT NULL AND NEW.father_id = NEW.mother_id THEN
    RAISE EXCEPTION 'Ayah dan Ibu biologis tidak boleh merupakan orang yang sama.';
  END IF;

  IF NEW.father_id IS NOT NULL THEN
    SELECT family_id INTO v_parent_fam FROM public.family_members WHERE id = NEW.father_id;
    IF v_parent_fam IS DISTINCT FROM NEW.family_id THEN
      RAISE EXCEPTION 'Ayah biologis harus berada di dalam pohon keluarga yang sama.';
    END IF;
  END IF;

  IF NEW.mother_id IS NOT NULL THEN
    SELECT family_id INTO v_parent_fam FROM public.family_members WHERE id = NEW.mother_id;
    IF v_parent_fam IS DISTINCT FROM NEW.family_id THEN
      RAISE EXCEPTION 'Ibu biologis harus berada di dalam pohon keluarga yang sama.';
    END IF;
  END IF;

  -- Pencegahan siklus keturunan pada update atau insert
  IF (NEW.father_id IS NOT NULL OR NEW.mother_id IS NOT NULL) AND NEW.id IS NOT NULL THEN
    WITH RECURSIVE ancestors AS (
      SELECT NEW.father_id AS parent_id
      WHERE NEW.father_id IS NOT NULL
      UNION
      SELECT NEW.mother_id AS parent_id
      WHERE NEW.mother_id IS NOT NULL
      UNION
      SELECT m.father_id
      FROM public.family_members m
      INNER JOIN ancestors a ON a.parent_id = m.id
      WHERE m.father_id IS NOT NULL
      UNION
      SELECT m.mother_id
      FROM public.family_members m
      INNER JOIN ancestors a ON a.parent_id = m.id
      WHERE m.mother_id IS NOT NULL
    )
    SELECT EXISTS (SELECT 1 FROM ancestors WHERE parent_id = NEW.id) INTO v_is_cycle;

    IF v_is_cycle THEN
      RAISE EXCEPTION 'Relasi membentuk siklus silsilah (anggota tidak dapat menjadi keturunan dari anak atau cucunya sendiri).';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_family_member ON public.family_members;
CREATE TRIGGER trg_validate_family_member
  BEFORE INSERT OR UPDATE OF full_name, father_id, mother_id, family_id
  ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_validate_family_member();

-- Trigger sinkronisasi otomatis saat family_members, family_relationships, atau family_marriages berubah
CREATE OR REPLACE FUNCTION public.trg_fn_recalc_after_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_fid UUID;
BEGIN
  IF current_setting('app.recalc_running', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_fid := OLD.family_id;
  ELSE
    v_fid := NEW.family_id;
  END IF;

  IF v_fid IS NOT NULL THEN
    PERFORM public.recalculate_family_kinship_and_generations(v_fid);
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE TRIGGER trg_recalc_on_members
  AFTER INSERT OR UPDATE OF father_id, mother_id, custom_generation, gender, birth_date, family_id OR DELETE
  ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_recalc_after_change();

CREATE OR REPLACE TRIGGER trg_recalc_on_relationships
  AFTER INSERT OR UPDATE OR DELETE
  ON public.family_relationships
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_recalc_after_change();

CREATE OR REPLACE TRIGGER trg_recalc_on_marriages
  AFTER INSERT OR UPDATE OR DELETE
  ON public.family_marriages
  FOR EACH ROW EXECUTE FUNCTION public.trg_fn_recalc_after_change();

-- RPC eksplisit yang dapat dipanggil klien untuk memastikan rekalkulasi penuh
CREATE OR REPLACE FUNCTION public.rpc_recalculate_family(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.can_write_family(p_family_id) THEN
    RAISE EXCEPTION 'Akses ditolak untuk menghitung ulang silsilah keluarga ini.';
  END IF;
  PERFORM public.recalculate_family_kinship_and_generations(p_family_id);
  RETURN TRUE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_recalculate_family(UUID) TO anon, authenticated;

-- Tambahkan tabel turunan ke realtime publication
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'family_derived_relationships'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.family_derived_relationships;
    END IF;
  END IF;
END $$;

-- Jalankan backfill awal untuk seluruh keluarga yang sudah ada (aman & non-destruktif)
DO $$
DECLARE
  fam RECORD;
BEGIN
  FOR fam IN SELECT id FROM public.families LOOP
    PERFORM public.recalculate_family_kinship_and_generations(fam.id);
  END LOOP;
END $$;

