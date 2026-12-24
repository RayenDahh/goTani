# Catatan perubahan kontrak

## v1.4 (riwayat Asisten AI tersimpan; 25 Desember 2026)

Perubahan kontrak:

- **Asisten (`06`)**: menambahkan `GET /api/v1/asisten/chat?lahan_id=...` untuk memuat percakapan terbaru milik pengguna.
- **Asisten (`06`)**: pesan petani dan balasan asisten disimpan di Supabase dan percakapan dilanjutkan melalui `percakapan_id`.
- **Database**: skema percakapan dan pesan ditambahkan melalui migration `20261225010000_create_asisten_chat.sql`, dengan isolasi data berdasarkan pengguna dan lahan.

Catatan implementasi:

- Terapkan migration pada project Supabase sebelum menjalankan fitur chat.
- AI Agent tetap stateless; backend mengirim riwayat yang tersimpan pada setiap request.

## v1.3 (perbaikan integrasi cuaca BMKG; 21 Desember 2026)

Perubahan kontrak:

- **Curah hujan BMKG**: `curah_hujan_mm` pada cuaca saat ini dan prakiraan bertipe number atau null. `null` berarti BMKG tidak menyediakan nilai pengukuran; `0` berarti nilai terukur nol milimeter.
- **Dashboard (`02`)**: data cuaca tetap dapat dikirim ketika BMKG tidak menyediakan field `tp`. Nilai curah hujan menjadi null. Total curah hujan harian juga null jika ada interval prakiraan 3-jam yang tidak lengkap.
- **Diagnosa (`01`)**: `analisis_cuaca` dapat bernilai null jika pengambilan data BMKG gagal. Jika objek cuaca tersedia, nilai `curah_hujan_mm` tetap dapat null.
- **AI Agent (`07`)**: tool `cek_cuaca` mendokumentasikan respons sukses dan respons tidak tersedia (`tersedia: false`, `alasan`). Mode live tidak boleh mengganti kegagalan BMKG dengan data cuaca statis.
- **Keamanan informasi**: AI Agent wajib mempertahankan nilai null dan tidak mengarang angka curah hujan.

Catatan kompatibilitas:

- Konsumen API harus menangani `curah_hujan_mm: null` secara eksplisit. Jangan mengubahnya menjadi angka nol.

---


## v1.2 (hasil QA Sprint 1)

Perubahan yang memengaruhi kode (breaking):

- **`POST /api/v1/lahan`**: field `nama_petani` dihapus. Nama petani ada di profil (`08-profil.json`).
- **Bahasa**: pilihan bahasa hanya `id` dan `en` (bahasa daerah dihapus). Teks hasil AI mengikuti `profil.bahasa`. Agen menerima `konteks_lahan.bahasa`.
- **Autentikasi**: opsi WhatsApp dihapus. Hanya Google dan email + password (lihat `09-auth.json`).
- **Endpoint internal** (`/internal/*`) wajib header `X-Internal-Key`.

Tambahan (tidak merusak kode lama):

- `08-profil.json` baru: `GET` dan `PATCH /api/v1/profil`.
- `09-auth.json` baru: alur daftar/masuk, aturan password, RLS, Google OAuth.
- `03-profil-lahan-awal.json`: tambah `GET /api/v1/wilayah`, `GET`, `PATCH`, `DELETE /api/v1/lahan/{id}`. Respons lahan memuat `usia_hst`, `fase_tanam`, `estimasi_panen`.
- `05-jadwal.json`: tambah `GET /api/v1/jadwal` (filter lahan, tanggal, status), `DELETE /api/v1/jadwal/{id}`. `PATCH` kini bisa mengubah tanggal, aktivitas, jenis, prioritas, dan catatan.
- `00-konvensi-dan-enum.json`: enum `bahasa`, `metode_masuk`, `status_jadwal_filter`; kode error `PROFIL_NOT_FOUND` dan `LAHAN_ARCHIVED`.
- `07-ai-agent-tools.json`: penjelasan tugas AI Engineer, mode mock (`AGENT_MODE=mock`), dan `X-Internal-Key`.
- `01` dan `06`: hanya catatan bahasa, bentuk data tidak berubah.
- Dokumen sprint: `docs/SPRINT-2.md`, `docs/ISSUES-SPRINT-2.md`, template issue.

File yang berubah dibanding v1.1: `00`, `01`, `03`, `05`, `06`, `07`, `README.md` (root dan contracts), `.env.example`, `CHANGELOG`. File baru: `08`, `09`, dokumen sprint. `02` dan `04` tidak berubah.

## v1.1 (revisi Project Lead)

Perubahan yang memengaruhi kode:

- **Nama field disamakan**: `tingkat_keyakinan` (bukan `keyakinan`), `nama_opt` (bukan `penyakit`).
- **Data teks dipecah**: `fase_tanam` + `usia_hst`; cuaca jadi `kondisi`, `suhu_celcius`, `kelembapan_persen`, `curah_hujan_mm`.
- **Enum** ditetapkan (fase, kategori OPT, prioritas, sumber jadwal, jenis aktivitas, status penanganan). Nilai memakai huruf kecil dan `snake_case`.
- **Status keyakinan** memakai ambang: tinggi >= 0.80, sedang 0.50-0.79, rendah < 0.50.
- **`user_id` dihapus dari body request**. Diambil dari token Supabase.
- **`03-profil-lahan-awal`**: tambah `desa`, `kode_adm4`, `lat`, `lon` (dibutuhkan untuk BMKG), dan `GET /api/v1/lahan`.
- **Hasil diagnosa** menambah `opt_id`, `rujuk_penyuluh`, `alasan_rujukan`, `disclaimer`.
- **Dashboard** menambah `prakiraan_mendatang`, `estimasi_panen`, dan `prioritas`/`jenis_aktivitas` pada jadwal.
- Format **error** seragam dan daftar kode error.

File baru:

- `00-konvensi-dan-enum.json`
- `05-jadwal.json` (`POST` dan `PATCH` jadwal)
- `06-asisten-chat.json`
- `07-ai-agent-tools.json`
- `POST /api/v1/log` ditambahkan di `04-riwayat-dan-log.json`

Dipindah: `05-referensi-bmkg-kuningan.json` menjadi `docs/references/bmkg-prakiraan-kuningan.json` (dirapikan formatnya, isi tidak berubah).
