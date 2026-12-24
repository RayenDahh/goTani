-- ==========================================
-- goTani - Basis Pengetahuan PHT Padi (Hybrid RAG: pgvector + Full-Text Search)
-- ==========================================

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE TABLE IF NOT EXISTS public.pengetahuan_pht (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    opt_id public.opt_id,
    topik TEXT NOT NULL CHECK (
        topik IN (
            'pengendalian_opt',
            'budidaya_fase',
            'cuaca_drainase',
            'pemupukan',
            'kuningan_lokal'
        )
    ),
    fase_relevan TEXT[] NOT NULL DEFAULT '{}',
    judul TEXT NOT NULL,
    isi TEXT NOT NULL,
    sumber TEXT NOT NULL,
    embedding extensions.vector(768),
    search_vector tsvector GENERATED ALWAYS AS (
        to_tsvector(
            'indonesian',
            coalesce(judul, '') || ' ' ||
            coalesce(isi, '') || ' ' ||
            coalesce(topik, '') || ' ' ||
            coalesce(sumber, '')
        )
    ) STORED,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS pengetahuan_pht_search_idx
    ON public.pengetahuan_pht USING gin (search_vector);

CREATE INDEX IF NOT EXISTS pengetahuan_pht_opt_id_idx
    ON public.pengetahuan_pht (opt_id);

CREATE INDEX IF NOT EXISTS pengetahuan_pht_embedding_hnsw_idx
    ON public.pengetahuan_pht
    USING hnsw (embedding extensions.vector_cosine_ops);

ALTER TABLE public.pengetahuan_pht ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pengetahuan_pht FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pengetahuan_pht TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.pengetahuan_pht TO service_role;

DROP POLICY IF EXISTS pengetahuan_pht_select_authenticated ON public.pengetahuan_pht;
CREATE POLICY pengetahuan_pht_select_authenticated
    ON public.pengetahuan_pht
    FOR SELECT
    TO authenticated
    USING (true);

-- Fungsi Hybrid Search (Semantic pgvector cosine + Full-Text Search tsvector + boost opt_id)
CREATE OR REPLACE FUNCTION public.search_pengetahuan_pht(
    query_text TEXT,
    query_embedding extensions.vector(768) DEFAULT NULL,
    filter_opt_id TEXT DEFAULT NULL,
    match_count INT DEFAULT 3
)
RETURNS TABLE (
    id UUID,
    slug TEXT,
    opt_id TEXT,
    topik TEXT,
    judul TEXT,
    isi TEXT,
    sumber TEXT,
    skor DOUBLE PRECISION,
    metode_pencarian TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
    WITH q AS (
        SELECT
            NULLIF(trim(coalesce(query_text, '')), '') AS txt,
            CASE
                WHEN NULLIF(trim(coalesce(query_text, '')), '') IS NOT NULL
                    THEN websearch_to_tsquery('indonesian', trim(query_text))
                ELSE NULL
            END AS tsq,
            NULLIF(trim(coalesce(filter_opt_id, '')), '') AS opt_filter,
            LEAST(GREATEST(coalesce(match_count, 3), 1), 10) AS lim
    ),
    scored AS (
        SELECT
            p.id,
            p.slug,
            p.opt_id::text AS opt_id,
            p.topik,
            p.judul,
            p.isi,
            p.sumber,
            CASE
                WHEN query_embedding IS NOT NULL AND p.embedding IS NOT NULL
                    THEN GREATEST(0.0, 1.0 - (p.embedding <=> query_embedding))
                ELSE 0.0
            END AS vec_score,
            CASE
                WHEN q.tsq IS NOT NULL AND p.search_vector @@ q.tsq
                    THEN LEAST(1.0, ts_rank_cd(p.search_vector, q.tsq)::double precision)
                ELSE 0.0
            END AS fts_score,
            CASE
                WHEN q.opt_filter IS NOT NULL
                    AND q.opt_filter <> 'tidak_dikenali'
                    AND p.opt_id::text = q.opt_filter
                    THEN 0.18
                ELSE 0.0
            END AS opt_boost,
            CASE
                WHEN query_embedding IS NOT NULL AND p.embedding IS NOT NULL
                    THEN 'hybrid_pgvector'
                ELSE 'fulltext_tsvector'
            END AS metode_pencarian
        FROM public.pengetahuan_pht p
        CROSS JOIN q
    )
    SELECT
        s.id,
        s.slug,
        s.opt_id,
        s.topik,
        s.judul,
        s.isi,
        s.sumber,
        ROUND(
            LEAST(
                1.0,
                CASE
                    WHEN s.metode_pencarian = 'hybrid_pgvector'
                        THEN (s.vec_score * 0.72) + (s.fts_score * 0.18) + s.opt_boost
                    ELSE (s.fts_score * 0.75) + s.opt_boost
                END
            )::numeric,
            4
        )::double precision AS skor,
        s.metode_pencarian
    FROM scored s
    CROSS JOIN q
    WHERE
        s.vec_score > 0.25
        OR s.fts_score > 0.0
        OR s.opt_boost > 0.0
    ORDER BY skor DESC, s.slug ASC
    LIMIT (SELECT lim FROM q);
$$;

REVOKE ALL ON FUNCTION public.search_pengetahuan_pht(TEXT, extensions.vector, TEXT, INT)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_pengetahuan_pht(TEXT, extensions.vector, TEXT, INT)
    TO authenticated, service_role;

-- ==========================================
-- SEED 20 DOKUMEN PENGETAHUAN PHT PADI & KONTEKS KAB. KUNINGAN
-- Bebas dosis pestisida kimia; fokus pengendalian terpadu (PHT) & rujukan PPL.
-- ==========================================

INSERT INTO public.pengetahuan_pht (slug, opt_id, topik, fase_relevan, judul, isi, sumber)
VALUES
(
    'hdb-kresek-pengendalian',
    'hawar_daun_bakteri',
    'pengendalian_opt',
    ARRAY['vegetatif', 'primordia', 'bunting', 'berbunga'],
    'Pengendalian Hawar Daun Bakteri (Kresek / Xanthomonas oryzae)',
    'Hawar Daun Bakteri (kresek) ditandai daun menguning dari tepi hingga mengering berwarna keabu-abuan dan menyebar cepat lewat percikan air hujan serta angin kencang. Langkah PHT utama: (1) terapkan pengairan berselang (intermitten) dan keringkan petakan 3-4 hari untuk menekan kelembapan tajuk; (2) hentikan pemupukan Nitrogen/Urea berlebih dan imbangi dengan Kalium (KCl) agar jaringan daun lebih kuat; (3) hindari pemotongan ujung bibit saat pindah tanam dan bersihkan gulma inang di pematang; (4) jika serangan meluas melebihi ambang kendali, konsultasikan dengan PPL setempat sebelum tindakan pengendalian lanjutan.',
    'Pedoman PHT Padi — Kementerian Pertanian RI'
),
(
    'hdb-pencegahan-musim-hujan',
    'hawar_daun_bakteri',
    'cuaca_drainase',
    ARRAY['persemaian', 'vegetatif', 'berbunga'],
    'Pencegahan Kresek Saat Curah Hujan dan Kelembapan Tinggi',
    'Saat kelembapan udara di atas 85% disertai hujan berturut-turut, bakteri Xanthomonas mudah masuk melalui luka daun akibat gesekan angin. Pastikan saluran pembuangan air lancar agar sawah tidak tergenang tinggi, atur jarak tanam jajar legowo (2:1 atau 4:1) untuk sirkulasi udara antar rumpun, dan tunda pemupukan susulan hingga cuaca membaik. Gunakan varietas tahan seperti Inpari 32 atau Mekongga pada musim tanam berikutnya.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'blast-pengendalian-terpadu',
    'blast',
    'pengendalian_opt',
    ARRAY['vegetatif', 'primordia', 'bunting', 'berbunga', 'pengisian_bulir'],
    'Pengendalian Penyakit Blas Daun dan Blas Leher (Pyricularia oryzae)',
    'Penyakit blas bercirikan bercak berbentuk belah ketupat (wajik) berwarna abu-abu di tengah dengan tepi cokelat kemerahan; pada fase generatif dapat menyerang leher malai (patah leher/neck blast) sehingga bulir hampa. Pengendalian PHT: (1) hindari pupuk Nitrogen berlebihan terutama saat embun lama dan kelembapan >85%; (2) tambahkan bahan organik/jerami terkompos serta pupuk Kalium dan Silika; (3) atur tanam serempak dan sistem jajar legowo agar daun cepat kering oleh sinar matahari pagi; (4) bila gejala mulai muncul pada leher malai, segera lapor ke PPL untuk evaluasi lapangan.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'blast-cuaca-dataran-tinggi-kuningan',
    'blast',
    'kuningan_lokal',
    ARRAY['vegetatif', 'bunting', 'berbunga'],
    'Antisipasi Penyakit Blas di Wilayah Sejuk & Berembun Kab. Kuningan',
    'Kecamatan di lereng Gunung Ciremai (seperti Cigugur, Cilimus, Jalaksana, Darma, Kadugede, dan Mandirancan) memiliki suhu malam sejuk (19-22°C) dan kelembapan pagi tinggi yang sangat mendukung spora jamur blas. Petani disarankan melakukan pemantauan rutin pagi hari pada daun muda, tidak memupuk Urea mendekati fase bunting saat musim hujan, dan menjaga drainase petakan sawah terasering agar embun cepat menguap.',
    'Rujukan Budidaya Padi Lokal — DISKATAN Kab. Kuningan & BB Padi'
),
(
    'bercak-coklat-pengendalian',
    'bercak_coklat',
    'pengendalian_opt',
    ARRAY['vegetatif', 'primordia', 'pengisian_bulir', 'pemasakan'],
    'Pengendalian Bercak Coklat (Bipolaris oryzae) Melalui Perbaikan Hara',
    'Bercak coklat berbentuk oval menyerupai biji wijen berwarna cokelat tua dengan halo kuning di tepinya, dan umumnya muncul berat pada lahan yang kekurangan unsur hara (kahat Kalium/Silika) atau mengalami kekeringan sementara. Langkah PHT utama bukan penyemprotan kimia, melainkan perbaikan kesuburan tanah: berikan pupuk berimbang dengan kecukupan Kalium (KCl) dan bahan organik/kompos, jaga ketersediaan air tanah agar tanaman tidak stres kekeringan, serta gunakan benih sehat bersertifikat.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'tungro-pengendalian-vektor',
    'tungro',
    'pengendalian_opt',
    ARRAY['persemaian', 'vegetatif', 'primordia'],
    'Pengendalian Penyakit Virus Tungro dan Vektor Wereng Hijau',
    'Tungro disebabkan oleh infeksi virus yang ditularkan wereng hijau (Nephotettix virescens), dengan gejala tanaman kerdil, anakan berkurang, dan daun menguning oranye mulai dari ujung daun muda. Karena disebabkan virus, tanaman terinfeksi tidak dapat disembuhkan. Langkah PHT wajib: (1) segera cabut dan benamkan rumpun terinfeksi berat ke dalam lumpur agar tidak menjadi sumber penularan; (2) lakukan tanam serempak dalam satu hamparan dan rotasi varietas tahan (mis. Inpari 7/8/9/36); (3) amati populasi wereng hijau sejak persemaian dan hubungi PPL jika populasi meningkat tajam.',
    'Pedoman PHT Padi — Kementerian Pertanian RI'
),
(
    'wereng-coklat-pht',
    'wereng_coklat',
    'pengendalian_opt',
    ARRAY['vegetatif', 'primordia', 'bunting', 'pengisian_bulir'],
    'Pengendalian Wereng Batang Coklat (Nilaparvata lugens / WBC)',
    'Wereng batang coklat menghisap cairan pangkal batang padi sehingga rumpun menguning, mengering seperti terbakar (hopperburn), dan cepat meledak bila musuh alami terbunuh oleh penyemprotan insektisida yang tidak tepat. Langkah PHT: (1) keringkan petakan sawah hingga retak rambut secara berkala untuk menurunkan kelembapan pangkal batang; (2) periksa bagian pangkal rumpun secara acak setiap 3-5 hari; (3) lestarikan musuh alami seperti laba-laba, kepik mirid (Cyrtorhinus), dan kumbang kubah dengan menanam refugia bunga di pematang; (4) hindari penyemprotan spektrum luas tanpa rekomendasi PPL karena memicu resurjensi wereng.',
    'Pedoman PHT Padi — Kementerian Pertanian RI'
),
(
    'penggerek-batang-sundep-beluk',
    'penggerek_batang',
    'pengendalian_opt',
    ARRAY['persemaian', 'vegetatif', 'primordia', 'bunting', 'berbunga'],
    'Pengendalian Penggerek Batang Padi (Sundep pada Vegetatif & Beluk pada Generatif)',
    'Larva penggerek batang padi (Scirpophaga incertulas) memotong titik tumbuh anakan sehingga pucuk daun mengering dan mudah dicabut (sundep) pada fase vegetatif, atau menyebabkan malai putih hampa (beluk) pada fase berbunga. Langkah PHT: (1) kumpulkan dan musnahkan kelompok telur ngengat pada ujung daun sejak di persemaian; (2) pasang perangkap lampu (light trap) pada malam hari untuk memantau puncak penerbangan ngengat; (3) jaga parasitoid telur alami (Trichogramma) dengan tidak menyemprot sembarangan; (4) potong jerami pendek dan olah tanah segera pascapanen untuk memutus pupa di pangkal batang.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'keong-mas-pengendalian-mekanis',
    'keong_mas',
    'pengendalian_opt',
    ARRAY['persemaian', 'vegetatif'],
    'Pengendalian Hama Keong Mas (Pomacea canaliculata) pada Padi Muda',
    'Keong mas merusak berat tanaman padi umur 0-21 HST dengan memotong pangkal batang muda di petakan tergenang. Langkah PHT ramah lingkungan: (1) pasang saringan kawat/jaring di pintu masuk saluran irigasi agar keong dari saluran utama tidak masuk petakan; (2) buat parit keliling (caren) di tepi petakan dan kurangi tinggi genangan air (macak-macak) selama 2 minggu awal tanam; (3) pasang ajir bambu di petakan untuk memancing peletakan telur keong mas berwarna merah muda, lalu kumpulkan dan hancurkan telur serta keong secara mekanis atau gunakan umpan daun pepaya/talas.',
    'Pedoman PHT Padi — Kementerian Pertanian RI'
),
(
    'padi-sehat-pemeliharaan-rutin',
    'sehat',
    'budidaya_fase',
    ARRAY['persemaian', 'vegetatif', 'primordia', 'bunting', 'berbunga', 'pengisian_bulir', 'pemasakan'],
    'Standar Pemeliharaan Tanaman Padi Sehat dan Pemantauan Ekosistem',
    'Ketika tanaman padi terpantau sehat tanpa gejala OPT utama, fokuskan kegiatan pada pencegahan: (1) lakukan pengamatan agroekosistem mingguan pada 10-20 rumpun acak (amati daun, pangkal batang, hama, dan musuh alami); (2) terapkan pengairan berselang (Alternate Wetting and Drying / AWD) agar akar kuat dan anakan produktif; (3) jaga kebersihan pematang dari gulma inang dan tanam tanaman berbunga (refugia) untuk mendukung predator alami.',
    'Standar Budidaya Padi Sehat — BB Padi'
),
(
    'fase-persemaian-vegetatif-awal',
    NULL,
    'budidaya_fase',
    ARRAY['persemaian', 'vegetatif'],
    'Panduan Perawatan Fase Persemaian hingga Vegetatif (0-35 HST)',
    'Pada fase vegetatif awal (0-35 HST), target utama adalah pembentukan akar kuat dan jumlah anakan produktif maksimal. Gunakan bibit umur muda (15-21 HSS), tanam 1-3 bibit per lubang dengan sistem jajar legowo, jaga kondisi air macak-macak (2-3 cm) pada 10 hari pertama untuk menekan keong mas, lakukan penyulaman maksimal 7-10 HST, dan kendalikan gulma pada umur 14-21 HST sebelum penutupan tajuk.',
    'Pedoman PTT Padi Sawah — Kementerian Pertanian RI'
),
(
    'fase-primordia-bunting-berbunga',
    NULL,
    'budidaya_fase',
    ARRAY['primordia', 'bunting', 'berbunga'],
    'Panduan Perawatan Fase Primordia, Bunting, dan Berbunga (36-75 HST)',
    'Fase primordia hingga berbunga adalah masa paling kritis terhadap ketersediaan air dan serangan hama/penyakit malai. Pertahankan genangan air tipis merata (3-5 cm) mulai 10 hari sebelum berbunga hingga selesai berbunga agar penyerbukan optimal dan gabah tidak hampa. Hindari penyemprotan saat bunga mekar (pukul 08.00-11.00 WIB) karena dapat merusak serbuk sari, serta pantau ketat gejala blas leher dan penggerek batang (beluk).',
    'Pedoman PTT Padi Sawah — Kementerian Pertanian RI'
),
(
    'fase-pengisian-bulir-panen',
    NULL,
    'budidaya_fase',
    ARRAY['pengisian_bulir', 'pemasakan', 'panen'],
    'Panduan Fase Pengisian Bulir, Pemasakan, dan Panen (76-115 HST)',
    'Pada fase pengisian bulir, lindungi daun bendera karena menyumbang sebagian besar pengisian gabah. Waspadai serangan walang sangit pada stadia masak susu dan burung pipit saat bulir mulai menguning. Keringkan petakan sawah 10-14 hari sebelum panen agar pemasakan gabah serempak, kadar air turun merata, dan memudahkan pemanenan. Panen dilakukan ketika 90-95% bulir pada malai telah menguning.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'pemupukan-berimbang-bwd',
    NULL,
    'pemupukan',
    ARRAY['vegetatif', 'primordia', 'bunting'],
    'Pemupukan Padi Berimbang Berdasarkan Fase Tanam dan Bagan Warna Daun (BWD)',
    'Pemupukan berimbang menghindari kelebihan Nitrogen yang memicu serangan kresek, blas, dan wereng. Prinsip umum pemupukan sawah: (1) Pemupukan dasar (7-10 HST): berikan pupuk Fosfat (SP-36/NPK) dan sebagian Nitrogen + Kalium; (2) Susulan I (21-25 HST / anakan aktif): berikan Nitrogen sesuai kebutuhan warna daun (BWD) bila cuaca cerah; (3) Susulan II (35-42 HST / primordia): berikan sisa Nitrogen dan Kalium (KCl) untuk pengisian malai. Selalu sesuaikan takaran tepat berdasarkan uji tanah (PUTS) atau anjuran PPL setempat.',
    'Pedoman Pemupukan Berimbang — BB Padi Kementan'
),
(
    'cuaca-hujan-waktu-pemupukan',
    NULL,
    'cuaca_drainase',
    ARRAY['vegetatif', 'primordia', 'bunting'],
    'Aturan Cuaca untuk Pemupukan dan Penyemprotan PHT',
    'Jangan melakukan pemupukan sebar atau penyemprotan perlakuan PHT ketika hujan sedang turun atau diprediksi hujan dalam 3-6 jam ke depan karena pupuk dan bahan nabati akan tercuci aliran air (runoff) sehingga tidak terserap tanaman. Kondisi ideal adalah pagi hari (pukul 06.30-09.30 WIB) atau sore hari saat angin tenang, cuaca cerah/berawan, dan tinggi air petakan dalam kondisi macak-macak (pintu air ditutup sementara 24-48 jam setelah pemupukan).',
    'Pedoman Operasional PHT & Agroklimat — Kementan RI'
),
(
    'drainase-intermitten-awd',
    NULL,
    'cuaca_drainase',
    ARRAY['vegetatif', 'primordia'],
    'Teknik Pengairan Berselang (Intermitten / AWD) untuk Padi Sehat',
    'Pengairan berselang (Alternate Wetting and Drying) menghemat air irigasi hingga 25-30% sekaligus menekan kelembapan mikro penyebab jamur blas, hawar daun bakteri, dan wereng batang coklat. Caranya: genangi sawah 3-5 cm, lalu biarkan air surut alami hingga permukaan tanah lembap (macak-macak / 5-15 cm di bawah permukaan tanah pada pipa pantau) selama 2-4 hari sebelum diairi kembali. Hentikan pengeringan saat memasuki fase berbunga penuh.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
),
(
    'kuningan-varietas-agroklimat',
    NULL,
    'kuningan_lokal',
    ARRAY['persemaian', 'vegetatif', 'panen'],
    'Karakteristik Budidaya Padi di Kabupaten Kuningan, Jawa Barat',
    'Kabupaten Kuningan memiliki topografi beragam dari dataran tinggi lereng Gunung Ciremai (Cigugur, Cilimus, Jalaksana, Darma, Kadugede) hingga dataran rendah bagian timur (Ciawigebang, Luragung, Cibingbin, Cidahu, Cimahi). Varietas padi yang umum dibudidayakan petani Kuningan antara lain Ciherang, Inpari 32 HDB, Mekongga, dan Inpari 42. Wilayah barat cenderung bercurah hujan dan kelembapan lebih tinggi (rawan blas & kresek), sedangkan wilayah timur saat kemarau perlu efisiensi pengairan berselang.',
    'Profil Pertanian Padi — DISKATAN Kabupaten Kuningan'
),
(
    'pengendalian-nabati-hayati-pht',
    NULL,
    'pengendalian_opt',
    ARRAY['vegetatif', 'primordia', 'bunting'],
    'Pengendalian Hayati dan Pestisida Nabati Aman Lingkungan dalam PHT',
    'Dalam sistem Pengendalian Hama Terpadu (PHT), pengendalian hayati dan nabati diprioritaskan sebelum opsi kimia sintetis. Contoh aman: penggunaan agens hayati Trichoderma untuk menyehatkan perakaran dan menekan jamur patogen tanah, Beauveria bassiana untuk hama penghisap, serta ekstrak daun mimba atau serai wangi untuk pengusir hama awal. Untuk setiap aplikasi bahan pengendali atau pestisida terdaftar, petani wajib berkonsultasi dengan PPL atau petugas POPT kecamatan guna memastikan ketepatan sasaran dan keamanan.',
    'Pedoman PHT Ramah Lingkungan — Ditlin TP Kementan'
),
(
    'rujukan-ppl-ambang-kendali',
    'tidak_dikenali',
    'pengendalian_opt',
    ARRAY['persemaian', 'vegetatif', 'primordia', 'bunting', 'berbunga', 'pengisian_bulir'],
    'Prosedur Rujukan ke Penyuluh Pertanian Lapangan (PPL) & POPT',
    'Jika gejala penyakit atau hama tidak dapat dikenali dengan pasti (foto buram, pencahayaan kurang, gejala ganda, atau serangan meluas cepat di atas 20% rumpun), jangan mengambil tindakan penyemprotan kimia sendiri. Ambil ulang foto jarak dekat (15-30 cm) pada daun bergejala dengan cahaya matahari pagi yang cukup, catat luas hamparan terdampak, dan hubungi PPL atau Petugas Pengamat OPT (POPT) Balai Penyuluhan Pertanian (BPP) kecamatan setempat di Kabupaten Kuningan.',
    'Prosedur Pengamatan OPT — BPP / DISKATAN Kab. Kuningan'
),
(
    'sanitasi-pascapanen-siklus-opt',
    NULL,
    'budidaya_fase',
    ARRAY['pemasakan', 'panen'],
    'Sanitasi Lahan Pascapanen untuk Memutus Siklus Hama dan Penyakit',
    'Sisa jerami, tunggul padi, dan singgang (ratun) sering menjadi tempat bertahan hidup spora blas, bakteri kresek, virus tungro, dan pupa penggerek batang antar musim tanam. Setelah panen, segera bersihkan pematang, benamkan dan komposkan jerami menggunakan dekomposer hayati (bukan dibakar), serta terapkan masa bera minimal 2-4 minggu dan tanam serempak bersama kelompok tani untuk memutus siklus hidup OPT.',
    'Balai Besar Penelitian Tanaman Padi (BB Padi)'
)
ON CONFLICT (slug) DO UPDATE SET
    opt_id = EXCLUDED.opt_id,
    topik = EXCLUDED.topik,
    fase_relevan = EXCLUDED.fase_relevan,
    judul = EXCLUDED.judul,
    isi = EXCLUDED.isi,
    sumber = EXCLUDED.sumber,
    updated_at = NOW();
