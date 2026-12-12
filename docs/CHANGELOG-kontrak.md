# Catatan perubahan kontrak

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
