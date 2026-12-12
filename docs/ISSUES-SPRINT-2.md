# Daftar Issue Sprint 2

Salin tiap blok menjadi satu issue di GitHub (template: Tugas). Isi penanggung jawab dan tenggat. Label usulan: `lead`, `backend`, `ai`, `frontend`, `kontrak`.

## Project Lead

**[S2-01] Merge kontrak v1.2 dan umumkan** (`lead`, `kontrak`)
- [ ] PR kontrak v1.2 disetujui tim dan di-merge ke `dev`
- [ ] Beri tag `contracts-v1.2`
- [ ] Umumkan di grup beserta `docs/CHANGELOG-kontrak.md`

**[S2-02] Putuskan hal terbuka** (`lead`)
- [ ] Bahasa jawaban AI, konfirmasi email, pemilik akun Google Cloud
- [ ] Daftar 3-5 penyakit/hama padi final (bersama penyuluh jika bisa)
- [ ] Catat keputusan di `docs/SPRINT-2.md`

**[S2-03] Uji integrasi akhir sprint** (`lead`)
- [ ] Jalankan 10 skenario di `docs/SPRINT-2.md`
- [ ] Catat temuan sebagai issue baru

## Backend (03)

**[S2-B1] Supabase Auth: Google dan email + password** (`backend`) — kontrak `09-auth.json`
- [ ] Provider email + password aktif, konfirmasi email mati untuk demo
- [ ] Google OAuth aktif (Client ID/Secret di dashboard, bukan di repo)
- [ ] Site URL dan Redirect URLs terdaftar (localhost dan deploy)

**[S2-B2] Tabel, trigger profil, dan RLS** (`backend`) — `09-auth.json`
- [ ] Tabel: profil, lahan, jadwal, log_aktivitas, diagnosa, percakapan, wilayah
- [ ] Trigger membuat profil otomatis saat user baru
- [ ] RLS `user_id = auth.uid()` aktif di semua tabel data pengguna
- [ ] Storage bucket `padi` privat dengan path `<user_id>/`
- [ ] Diuji dengan dua akun

**[S2-B3] Endpoint profil** (`backend`) — `08-profil.json`
- [ ] `GET` dan `PATCH /api/v1/profil`

**[S2-B4] CRUD lahan dan wilayah** (`backend`) — `03-profil-lahan-awal.json`
- [ ] `POST`, `GET`, `GET/{id}`, `PATCH/{id}`, `DELETE/{id}` (arsip)
- [ ] `GET /api/v1/wilayah` (minimal Kabupaten Kuningan)
- [ ] Hitung `usia_hst`, `fase_tanam`, `estimasi_panen`
- [ ] Buat jadwal awal otomatis saat lahan dibuat

**[S2-B5] CRUD jadwal** (`backend`) — `05-jadwal.json`
- [ ] `GET` (filter lahan, tanggal, status), `POST`, `PATCH/{id}`, `DELETE/{id}`

**[S2-B6] Cuaca BMKG dengan cache dan endpoint internal** (`backend`) — `07-ai-agent-tools.json`
- [ ] Ambil BMKG per `kode_adm4`, cache sesuai `BMKG_CACHE_MENIT`
- [ ] `GET /internal/v1/cuaca` dan `GET /internal/v1/lahan/{id}/riwayat` dengan `X-Internal-Key`
- [ ] BMKG gagal: dashboard dan diagnosa tetap jalan (cuaca `null`)

**[S2-B7] Diagnosa, chat, dashboard, riwayat, log** (`backend`) — `01`, `02`, `04`, `06`
- [ ] `POST /api/v1/diagnosa` memanggil `POST /agent/diagnosa`, lalu menyimpan hasil
- [ ] `POST /api/v1/asisten/chat` memanggil `POST /agent/chat`
- [ ] `GET /api/v1/dashboard`, `GET /api/v1/riwayat`, `POST /api/v1/log`
- [ ] Mulai dengan agen mode mock

## AI Agent (02)

**[S2-A1] Agen mode mock** (`ai`) — `07-ai-agent-tools.json` — **kerjakan pertama**
- [ ] `POST /agent/diagnosa` dan `POST /agent/chat` mengembalikan contoh respons kontrak
- [ ] Aktif dengan `AGENT_MODE=mock`
- [ ] Beri tahu Backend begitu siap

**[S2-A2] Tool deteksi_gambar (Gemini)** (`ai`)
- [ ] Mengenali kelas di daftar `opt_id`, mengembalikan `tingkat_keyakinan` dan `kualitas_foto`
- [ ] Foto buruk atau keyakinan rendah: `perlu_foto_ulang = true`

**[S2-A3] Tool cari_pengetahuan (RAG PHT)** (`ai`)
- [ ] Basis pengetahuan awal dari panduan PHT (Kementan/BPTP) untuk kelas yang dipilih
- [ ] Hasil memuat `sumber`

**[S2-A4] Endpoint /agent/diagnosa asli** (`ai`)
- [ ] Alur: deteksi, cuaca (via backend), pengetahuan, rekomendasi, saran jadwal
- [ ] Ambang keyakinan sesuai `00-konvensi-dan-enum.json`
- [ ] Tanpa dosis pestisida, ada rujukan penyuluh saat ragu
- [ ] `jejak_tool` terisi

**[S2-A5] Endpoint /agent/chat asli** (`ai`)
- [ ] Memakai konteks lahan, cuaca, riwayat percakapan
- [ ] `aksi_disarankan` berformat sesuai kontrak
- [ ] Mengikuti `konteks_lahan.bahasa`

## Frontend (04)

**[S2-F1] Pengaturan: bahasa Indonesia dan Inggris** (`frontend`)
- [ ] Hapus bahasa daerah
- [ ] Pilihan tersimpan ke profil (`PATCH /api/v1/profil`, sementara localStorage)

**[S2-F2] Auth: Masuk dengan Google dan register password** (`frontend`) — `09-auth.json`
- [ ] Ganti tombol WhatsApp menjadi Masuk dengan Google (`/login` dan `/register`)
- [ ] Register: Password, Konfirmasi Password, validasi (min 8, harus sama), pesan error jelas
- [ ] Konfirmasi password tidak dikirim ke server

**[S2-F3] Lapisan api/ dan penyimpanan sementara** (`frontend`)
- [ ] Semua akses data lewat satu lapisan (`src/api/`)
- [ ] localStorage memakai nama field persis seperti kontrak

**[S2-F4] Form Tambah Lahan** (`frontend`) — `03-profil-lahan-awal.json`
- [ ] Dropdown wilayah bertingkat sampai desa, `kode_adm4` tersimpan
- [ ] Validasi luas lahan dan tanggal tanam
- [ ] Alur tambah, lihat, edit, hapus (arsip) jalan

**[S2-F5] Form Tambah Jadwal** (`frontend`) — `05-jadwal.json`
- [ ] Tambah, tandai selesai, edit, hapus jadwal

**[S2-F6] Edit Profil** (`frontend`) — `08-profil.json`
- [ ] Ubah nama, nomor telepon, bahasa, foto

**[S2-F7] Pindah ke API asli** (`frontend`) — bergantung S2-B3 sampai S2-B5
- [ ] Ganti isi `src/api/` dari localStorage ke API, halaman tidak berubah
- [ ] Tangani error `error.code` (diterjemahkan sesuai bahasa)
