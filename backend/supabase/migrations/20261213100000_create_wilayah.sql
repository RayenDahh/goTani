-- ==========================================
-- goTani - Tabel Wilayah Administratif
-- Demo Kabupaten Kuningan
-- ==========================================

CREATE TABLE public.wilayah (
    kode TEXT PRIMARY KEY,
    nama TEXT NOT NULL,
    tingkat TEXT NOT NULL CHECK (
        tingkat IN ('provinsi', 'kabupaten', 'kecamatan', 'desa')
    ),
    induk_kode TEXT REFERENCES public.wilayah(kode)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    lat DOUBLE PRECISION,
    lon DOUBLE PRECISION,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CHECK (
        (tingkat = 'provinsi' AND induk_kode IS NULL)
        OR
        (tingkat <> 'provinsi' AND induk_kode IS NOT NULL)
    ),

    CHECK (
        (lat IS NULL AND lon IS NULL)
        OR
        (lat IS NOT NULL AND lon IS NOT NULL)
    ),

    CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
    CHECK (lon IS NULL OR lon BETWEEN -180 AND 180)
);

-- Aktifkan RLS
ALTER TABLE public.wilayah ENABLE ROW LEVEL SECURITY;

-- Hanya pengguna login yang boleh membaca data wilayah.
REVOKE ALL ON TABLE public.wilayah FROM anon, authenticated;
GRANT SELECT ON TABLE public.wilayah TO authenticated;

CREATE POLICY wilayah_select_authenticated
ON public.wilayah
FOR SELECT
TO authenticated
USING (true);

-- ==========================================
-- DATA WILAYAH DEMO KUNINGAN
-- Sumber: Contoh kontrak API v1.2
-- ==========================================

INSERT INTO public.wilayah
    (kode, nama, tingkat, induk_kode)
VALUES
    ('32', 'Jawa Barat', 'provinsi', NULL);

INSERT INTO public.wilayah
    (kode, nama, tingkat, induk_kode)
VALUES
    ('32.08', 'Kuningan', 'kabupaten', '32');

INSERT INTO public.wilayah
    (kode, nama, tingkat, induk_kode)
VALUES
    ('32.08.09', 'Kuningan', 'kecamatan', '32.08');

INSERT INTO public.wilayah
    (kode, nama, tingkat, induk_kode, lat, lon)
VALUES
    ('32.08.09.1002', 'Kuningan', 'desa', '32.08.09', -6.9788, 108.4771);