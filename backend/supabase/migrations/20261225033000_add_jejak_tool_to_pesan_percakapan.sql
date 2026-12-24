-- Menyimpan jejak pemanggilan tool agen AI (observability trace) pada setiap balasan asisten.
ALTER TABLE public.pesan_percakapan
  ADD COLUMN IF NOT EXISTS jejak_tool JSONB NOT NULL DEFAULT '[]'::jsonb;
