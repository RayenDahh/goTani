# Catatan perubahan kontrak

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
