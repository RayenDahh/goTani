-- ============================================================
-- goTani - Contract v1.2 schema additions
-- Migration: 20261212180000_contract_v12_schema.sql
--
-- This migration extends the already-applied initial schema.
-- Do NOT edit or re-run 20261212140000_initial_schema.sql.
--
-- Notes:
-- - The enum values follow docs/contracts/00-konvensi-dan-enum.json.
-- - 09-auth.json currently says "email_password" in one place;
--   the canonical enum and profile example say "email".
-- - The percakapan table is intentionally deferred until its
--   message/history data structure is agreed by the project team.
-- ============================================================

-- 1. PROFILE ENUMS
CREATE TYPE public.bahasa AS ENUM ('id', 'en');

CREATE TYPE public.metode_masuk AS ENUM ('google', 'email');

-- 2. UPGRADE PROFILES TABLE
ALTER TABLE public.profiles
  RENAME COLUMN nama_petani TO nama_lengkap;

ALTER TABLE public.profiles
  ADD COLUMN email TEXT,
  ADD COLUMN nomor_telepon TEXT,
  ADD COLUMN bahasa public.bahasa NOT NULL DEFAULT 'id',
  ADD COLUMN foto_url TEXT,
  ADD COLUMN metode_masuk public.metode_masuk;

-- Backfill from Auth in case profiles already exist.
UPDATE public.profiles AS p
SET
  email = u.email,
  nama_lengkap = COALESCE(
    NULLIF(p.nama_lengkap, ''),
    NULLIF(u.raw_user_meta_data ->> 'nama_lengkap', ''),
    NULLIF(u.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(u.raw_user_meta_data ->> 'name', '')
  ),
  foto_url = COALESCE(
    NULLIF(u.raw_user_meta_data ->> 'foto_url', ''),
    NULLIF(u.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(u.raw_user_meta_data ->> 'picture', '')
  ),
  metode_masuk = CASE
    WHEN u.raw_app_meta_data ->> 'provider' = 'google'
      THEN 'google'::public.metode_masuk
    ELSE 'email'::public.metode_masuk
  END
FROM auth.users AS u
WHERE u.id = p.id;

-- Repair any missing profile rows for users that already exist.
INSERT INTO public.profiles (
  id,
  email,
  nama_lengkap,
  bahasa,
  foto_url,
  metode_masuk
)
SELECT
  u.id,
  u.email,
  COALESCE(
    NULLIF(u.raw_user_meta_data ->> 'nama_lengkap', ''),
    NULLIF(u.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(u.raw_user_meta_data ->> 'name', '')
  ),
  'id'::public.bahasa,
  COALESCE(
    NULLIF(u.raw_user_meta_data ->> 'foto_url', ''),
    NULLIF(u.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(u.raw_user_meta_data ->> 'picture', '')
  ),
  CASE
    WHEN u.raw_app_meta_data ->> 'provider' = 'google'
      THEN 'google'::public.metode_masuk
    ELSE 'email'::public.metode_masuk
  END
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- The application only supports email/password and Google sign-in.
ALTER TABLE public.profiles
  ALTER COLUMN email SET NOT NULL,
  ALTER COLUMN metode_masuk SET DEFAULT 'email',
  ALTER COLUMN metode_masuk SET NOT NULL;

-- The profile is created by the Auth trigger, not by the client.
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;

REVOKE INSERT, UPDATE ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (
  nama_lengkap,
  nomor_telepon,
  bahasa,
  foto_url
) ON TABLE public.profiles TO authenticated;

-- 3. CREATE PROFILE AUTOMATICALLY WHEN AN AUTH USER IS CREATED.
-- SECURITY DEFINER lets the trigger write to profiles without an
-- INSERT policy for authenticated users. The empty search_path and
-- schema-qualified table names are intentional security measures.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    nama_lengkap,
    bahasa,
    foto_url,
    metode_masuk
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data ->> 'nama_lengkap', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'name', '')
    ),
    'id'::public.bahasa,
    COALESCE(
      NULLIF(NEW.raw_user_meta_data ->> 'foto_url', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'avatar_url', ''),
      NULLIF(NEW.raw_user_meta_data ->> 'picture', '')
    ),
    CASE
      WHEN NEW.raw_app_meta_data ->> 'provider' = 'google'
        THEN 'google'::public.metode_masuk
      ELSE 'email'::public.metode_masuk
    END
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 4. AUTOMATIC updated_at FOR PROFILES AND LAHAN.
CREATE OR REPLACE FUNCTION public.set_go_tani_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_set_updated_at ON public.profiles;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_go_tani_updated_at();

DROP TRIGGER IF EXISTS lahan_set_updated_at ON public.lahan;

CREATE TRIGGER lahan_set_updated_at
  BEFORE UPDATE ON public.lahan
  FOR EACH ROW
  EXECUTE FUNCTION public.set_go_tani_updated_at();

-- 5. SOFT ARCHIVE FOR LAND.
-- API queries for active land must add: archived_at IS NULL.
ALTER TABLE public.lahan
  ADD COLUMN archived_at TIMESTAMPTZ;

CREATE INDEX lahan_user_active_idx
  ON public.lahan (user_id, created_at DESC)
  WHERE archived_at IS NULL;

-- 6. OPTIONAL NOTE ON SCHEDULES (contract v1.2).
ALTER TABLE public.jadwal
  ADD COLUMN catatan TEXT;

-- 7. MAKE SURE LINKED RECORDS BELONG TO THE SAME USER AND LAND.
ALTER TABLE public.diagnosa
  ADD CONSTRAINT diagnosa_id_user_lahan_unique
  UNIQUE (id, user_id, lahan_id);

ALTER TABLE public.jadwal
  DROP CONSTRAINT IF EXISTS jadwal_diagnosa_id_user_id_fkey;

ALTER TABLE public.jadwal
  ADD CONSTRAINT jadwal_diagnosa_lahan_fk
  FOREIGN KEY (diagnosa_id, user_id, lahan_id)
  REFERENCES public.diagnosa (id, user_id, lahan_id);

ALTER TABLE public.jadwal
  ADD CONSTRAINT jadwal_id_user_lahan_unique
  UNIQUE (id, user_id, lahan_id);

ALTER TABLE public.log_aktivitas
  DROP CONSTRAINT IF EXISTS log_aktivitas_jadwal_id_user_id_fkey;

ALTER TABLE public.log_aktivitas
  ADD CONSTRAINT log_aktivitas_jadwal_lahan_fk
  FOREIGN KEY (jadwal_id, user_id, lahan_id)
  REFERENCES public.jadwal (id, user_id, lahan_id);

-- 8. PRIVATE STORAGE BUCKET FOR CROP PHOTOS.
-- If the bucket exists already, keep it private; if it is public,
-- stop so the team can review its existing files before changing access.
INSERT INTO storage.buckets (id, name, public)
VALUES ('padi', 'padi', FALSE)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM storage.buckets
    WHERE id = 'padi'
      AND public IS DISTINCT FROM FALSE
  ) THEN
    RAISE EXCEPTION
      'Bucket padi already exists and is public. Review its files and access before continuing.';
  END IF;
END;
$$;

-- The first path segment must be the authenticated user's UUID:
-- <user_id>/<file-name>
DROP POLICY IF EXISTS gotani_padi_select_own ON storage.objects;
CREATE POLICY gotani_padi_select_own
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'padi'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS gotani_padi_insert_own ON storage.objects;
CREATE POLICY gotani_padi_insert_own
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'padi'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS gotani_padi_update_own ON storage.objects;
CREATE POLICY gotani_padi_update_own
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'padi'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  )
  WITH CHECK (
    bucket_id = 'padi'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

DROP POLICY IF EXISTS gotani_padi_delete_own ON storage.objects;
CREATE POLICY gotani_padi_delete_own
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'padi'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );

-- ============================================================
-- MANUAL FOLLOW-UPS (not part of this migration):
-- 1. Resolve email vs email_password naming in 00 and 09 contracts.
-- 2. Define the percakapan/message schema before creating its table.
-- 3. Update backend profile endpoints to map profiles.id -> user_id
--    and profiles.created_at -> dibuat_pada.
-- 4. Make lahan list/detail endpoints exclude archived_at IS NOT NULL.
-- ============================================================
