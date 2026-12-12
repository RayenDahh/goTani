
-- ==========================================
-- goTani - Initial Database Schema
-- ==========================================

-- 1. ENUM TYPES

CREATE TYPE public.fase_tanam AS ENUM (
  'persemaian',
  'vegetatif',
  'primordia',
  'bunting',
  'berbunga',
  'pengisian_bulir',
  'pemasakan',
  'panen'
);

CREATE TYPE public.opt_id AS ENUM (
  'sehat',
  'blast',
  'hawar_daun_bakteri',
  'bercak_coklat',
  'tungro',
  'wereng_coklat',
  'penggerek_batang',
  'keong_mas',
  'tidak_dikenali'
);

CREATE TYPE public.kategori_opt AS ENUM (
  'penyakit_jamur',
  'penyakit_bakteri',
  'penyakit_virus',
  'hama',
  'sehat',
  'tidak_dikenali'
);

CREATE TYPE public.status_keyakinan AS ENUM (
  'tinggi',
  'sedang',
  'rendah'
);

CREATE TYPE public.prioritas AS ENUM (
  'rendah',
  'sedang',
  'tinggi'
);

CREATE TYPE public.sumber_jadwal AS ENUM (
  'fase_tanam',
  'diagnosa_ai',
  'asisten_chat',
  'manual'
);

CREATE TYPE public.jenis_aktivitas AS ENUM (
  'tanam',
  'pemupukan',
  'penyemprotan',
  'pengairan',
  'penyiangan',
  'pemantauan',
  'panen',
  'lainnya'
);

CREATE TYPE public.status_penanganan AS ENUM (
  'baru',
  'dalam_pemantauan',
  'selesai',
  'dirujuk'
);

-- 2. PROFIL PETANI

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama_petani TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. DATA LAHAN

CREATE TABLE public.lahan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  nama_lahan TEXT NOT NULL,
  provinsi TEXT NOT NULL,
  kabupaten TEXT NOT NULL,
  kecamatan TEXT NOT NULL,
  desa TEXT NOT NULL,
  kode_adm4 TEXT NOT NULL,

  lat DOUBLE PRECISION,
  lon DOUBLE PRECISION,

  luas_lahan_m2 NUMERIC(14,2) NOT NULL
    CHECK (luas_lahan_m2 > 0),

  komoditas TEXT NOT NULL DEFAULT 'padi',
  varietas_padi TEXT NOT NULL,

  tanggal_mulai_tanam DATE NOT NULL,
  fase_tanam public.fase_tanam,
  estimasi_panen DATE,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (id, user_id),

  CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  CHECK (lon IS NULL OR lon BETWEEN -180 AND 180),
  CHECK (
    (lat IS NULL AND lon IS NULL)
    OR
    (lat IS NOT NULL AND lon IS NOT NULL)
  )
);

-- 4. DIAGNOSIS TANAMAN

CREATE TABLE public.diagnosa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lahan_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  image_path TEXT NOT NULL,
  fase_tanam public.fase_tanam NOT NULL,
  usia_hst INTEGER CHECK (usia_hst IS NULL OR usia_hst >= 0),
  catatan_petani TEXT,

  nama_opt TEXT NOT NULL,
  opt_id public.opt_id NOT NULL,
  kategori public.kategori_opt NOT NULL,

  tingkat_keyakinan NUMERIC(4,3) NOT NULL
    CHECK (tingkat_keyakinan BETWEEN 0 AND 1),

  status_keyakinan public.status_keyakinan NOT NULL,

  perlu_foto_ulang BOOLEAN NOT NULL DEFAULT FALSE,
  pesan_foto_ulang TEXT,
  rujuk_penyuluh BOOLEAN NOT NULL DEFAULT FALSE,
  alasan_rujukan TEXT,

  analisis_cuaca JSONB,
  rekomendasi_pht TEXT[] NOT NULL DEFAULT '{}',

  disclaimer TEXT NOT NULL,

  status_penanganan public.status_penanganan
    NOT NULL DEFAULT 'baru',

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (id, user_id),

  FOREIGN KEY (lahan_id, user_id)
    REFERENCES public.lahan(id, user_id)
    ON DELETE CASCADE,

  CHECK (
    (status_keyakinan = 'tinggi' AND tingkat_keyakinan >= 0.80)
    OR
    (status_keyakinan = 'sedang'
      AND tingkat_keyakinan >= 0.50
      AND tingkat_keyakinan < 0.80)
    OR
    (status_keyakinan = 'rendah' AND tingkat_keyakinan < 0.50)
  ),

  CHECK (
    status_keyakinan <> 'rendah'
    OR (
      perlu_foto_ulang = TRUE
      AND rujuk_penyuluh = TRUE
      AND CARDINALITY(rekomendasi_pht) = 0
    )
  )
);

-- 5. JADWAL KEGIATAN

CREATE TABLE public.jadwal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lahan_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  diagnosa_id UUID,

  tanggal DATE NOT NULL,
  aktivitas TEXT NOT NULL,
  jenis_aktivitas public.jenis_aktivitas NOT NULL,
  sumber public.sumber_jadwal NOT NULL DEFAULT 'manual',
  prioritas public.prioritas NOT NULL DEFAULT 'sedang',

  status_selesai BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (id, user_id),

  FOREIGN KEY (lahan_id, user_id)
    REFERENCES public.lahan(id, user_id)
    ON DELETE CASCADE,

  FOREIGN KEY (diagnosa_id, user_id)
    REFERENCES public.diagnosa(id, user_id)
);

-- 6. LOG AKTIVITAS PETANI

CREATE TABLE public.log_aktivitas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lahan_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  jadwal_id UUID,

  tanggal DATE NOT NULL,
  jenis_aktivitas public.jenis_aktivitas NOT NULL,
  judul TEXT NOT NULL,
  detail TEXT,
  catatan TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  FOREIGN KEY (lahan_id, user_id)
    REFERENCES public.lahan(id, user_id)
    ON DELETE CASCADE,

  FOREIGN KEY (jadwal_id, user_id)
    REFERENCES public.jadwal(id, user_id)
);

-- 7. INDEXES

CREATE INDEX lahan_user_id_idx
  ON public.lahan(user_id);

CREATE INDEX diagnosa_user_lahan_created_idx
  ON public.diagnosa(user_id, lahan_id, created_at DESC);

CREATE INDEX jadwal_user_lahan_tanggal_idx
  ON public.jadwal(user_id, lahan_id, tanggal);

CREATE INDEX log_user_lahan_tanggal_idx
  ON public.log_aktivitas(user_id, lahan_id, tanggal DESC);

-- 8. ENABLE ROW LEVEL SECURITY

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lahan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnosa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jadwal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_aktivitas ENABLE ROW LEVEL SECURITY;

-- 9. PRIVILEGES

REVOKE ALL ON TABLE
  public.profiles,
  public.lahan,
  public.diagnosa,
  public.jadwal,
  public.log_aktivitas
FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE
  ON TABLE public.profiles TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.lahan TO authenticated;

-- Diagnosis dibuat oleh backend tepercaya.
-- User yang login hanya dapat membaca diagnosis miliknya.
GRANT SELECT ON TABLE public.diagnosa TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.diagnosa TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.jadwal TO authenticated;

GRANT SELECT, INSERT
  ON TABLE public.log_aktivitas TO authenticated;

-- 10. RLS POLICIES: PROFILES

CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id);

CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id);

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

-- 11. RLS POLICIES: LAHAN

CREATE POLICY lahan_select_own
  ON public.lahan FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY lahan_insert_own
  ON public.lahan FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY lahan_update_own
  ON public.lahan FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY lahan_delete_own
  ON public.lahan FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 12. RLS POLICIES: DIAGNOSA

CREATE POLICY diagnosa_select_own
  ON public.diagnosa FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Tidak ada INSERT policy untuk authenticated.
-- Penulisan hasil AI dilakukan melalui backend tepercaya.

-- 13. RLS POLICIES: JADWAL

CREATE POLICY jadwal_select_own
  ON public.jadwal FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY jadwal_insert_own
  ON public.jadwal FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY jadwal_update_own
  ON public.jadwal FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY jadwal_delete_own
  ON public.jadwal FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 14. RLS POLICIES: LOG AKTIVITAS

CREATE POLICY log_select_own
  ON public.log_aktivitas FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY log_insert_own
  ON public.log_aktivitas FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
