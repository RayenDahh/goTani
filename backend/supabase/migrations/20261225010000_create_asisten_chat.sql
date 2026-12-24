-- Create the chat schema when it is missing and align access for existing tables.
DO $$
BEGIN
  CREATE TYPE public.peran_pesan AS ENUM ('petani', 'asisten');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS public.percakapan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lahan_id UUID NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  judul TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id, user_id),
  FOREIGN KEY (lahan_id, user_id)
    REFERENCES public.lahan(id, user_id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.pesan_percakapan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  percakapan_id UUID NOT NULL
    REFERENCES public.percakapan(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  peran public.peran_pesan NOT NULL,
  teks TEXT NOT NULL,
  image_path TEXT,
  tingkat_keyakinan NUMERIC,
  rujuk_penyuluh BOOLEAN NOT NULL DEFAULT FALSE,
  aksi_disarankan JSONB NOT NULL DEFAULT '[]'::jsonb,
  disclaimer TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS percakapan_user_lahan_updated_idx
  ON public.percakapan(user_id, lahan_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS pesan_percakapan_history_idx
  ON public.pesan_percakapan(percakapan_id, created_at, id);

ALTER TABLE public.percakapan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pesan_percakapan ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.percakapan, public.pesan_percakapan
  FROM anon, authenticated;

GRANT SELECT ON TABLE public.percakapan, public.pesan_percakapan
  TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.percakapan, public.pesan_percakapan
  TO service_role;

DROP POLICY IF EXISTS percakapan_select_own ON public.percakapan;
CREATE POLICY percakapan_select_own
  ON public.percakapan
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS pesan_percakapan_select_own
  ON public.pesan_percakapan;
CREATE POLICY pesan_percakapan_select_own
  ON public.pesan_percakapan
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
