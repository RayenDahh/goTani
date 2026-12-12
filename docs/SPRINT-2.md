# Sprint 2: Integrasi dan Penyempurnaan

Dasar: hasil review dan QA Sprint 1 (UI frontend sudah sesuai desain). Kontrak yang berlaku: **v1.2**.

## Tujuan sprint

Satu alur nyata dari ujung ke ujung: **daftar/masuk, tambah lahan, tambah jadwal, foto tanaman, hasil diagnosa, riwayat tersimpan.**

## Pembagian tugas (sudah dikoreksi)

### Frontend (04)
- Pengaturan: hapus bahasa daerah, sisakan Indonesia dan Inggris.
- Auth: ganti WhatsApp menjadi Masuk dengan Google. Halaman daftar: tambah Password, Konfirmasi Password, dan validasinya.
- Form Tambah Lahan, Tambah Jadwal, Edit Profil berfungsi dengan localStorage dulu, memakai nama field persis seperti kontrak, lewat satu lapisan `src/api/`.
- Setelah backend siap: ganti lapisan `src/api/` ke API asli.

### Backend (03)
- Supabase Auth: Google OAuth dan email + password (`09-auth.json`).
- Tabel, trigger profil otomatis, dan **Row Level Security**.
- Endpoint profil (08), lahan (03), jadwal (05) sesuai kontrak.
- Endpoint `POST /api/v1/diagnosa` (01) dan `POST /api/v1/asisten/chat` (06) yang **memanggil agen**.
- Endpoint internal untuk agen (`/internal/*`, kontrak 07) dan akses BMKG dengan cache.

### AI Agent (02)
- Endpoint **`POST /agent/diagnosa`** dan **`POST /agent/chat`** sesuai **kontrak 07** (bukan 01 dan 06: itu endpoint Backend).
- Tool: `deteksi_gambar`, `cari_pengetahuan`, `cek_cuaca`, `ambil_riwayat_lahan`, `usulkan_jadwal`.
- **Mode mock** (`AGENT_MODE=mock`) dikerjakan **paling awal** supaya Backend dan Frontend bisa menyambung.
- Aturan keamanan: tanpa dosis pestisida, ambang keyakinan, foto ulang, rujuk penyuluh.

### Project Lead (01)
- Merge kontrak v1.2, umumkan, jaga kontrak tidak berubah sembarangan.
- Putuskan keputusan terbuka (di bawah), kelola issue, review PR, uji integrasi.

## Keputusan sementara (bisa diubah lewat PR kontrak)

| Topik | Keputusan | Alasan |
|---|---|---|
| Bahasa | UI id dan en. AI mengikuti `profil.bahasa`, boleh membalas id jika en belum siap | Waktu terbatas |
| Konfirmasi email | Mati selama demo, aktifkan di produksi | Alur daftar lancar |
| Akun Google Cloud | Akun tim, bukan akun pribadi | Akses tidak bergantung satu orang |
| Hapus lahan | Arsip (soft delete) | Riwayat tidak hilang |
| Agen | Stateless, backend yang menyimpan | Lebih sederhana dan mudah dites |
| Wilayah | Dibatasi Kabupaten Kuningan untuk demo | Cukup untuk uji lapangan |

## Urutan dan ketergantungan

```
Paralel dari hari 1:
  Lead      : merge kontrak v1.2
  Frontend  : UI (bahasa, Google, register), lapisan api/ + localStorage
  Backend   : Supabase Auth, tabel + RLS
  AI        : agen mode mock

Lalu:
  Backend   : CRUD profil/lahan/jadwal  (butuh Auth)
  AI        : agen asli (Gemini + tool)
  Backend   : /diagnosa dan /chat memanggil agen (butuh agen mock)

Terakhir:
  Frontend  : pindah dari localStorage ke API (butuh CRUD backend)
  Lead      : uji integrasi
```

## Definisi selesai (berlaku untuk semua tugas)

- Sesuai kontrak (nama field, tipe, enum, format error).
- Sudah dites lokal (atau dengan data contoh).
- Tidak ada rahasia di kode, `.env` tidak ter-commit.
- PR ke `dev` sudah di-review Project Lead.

## Uji integrasi akhir sprint

Skenario yang dijalankan bersama:

1. Daftar dengan email + password (konfirmasi password harus sama), lalu keluar dan masuk lagi.
2. Masuk dengan Google.
3. Edit profil, ganti bahasa ke Inggris, lalu kembali ke Indonesia.
4. Tambah lahan (pilih wilayah, kode adm4 tersimpan), dashboard menampilkan cuaca.
5. Tambah jadwal manual, tandai selesai, hapus.
6. Kirim foto: hasil diagnosa tampil dengan tingkat keyakinan, muncul di riwayat, saran jadwal bisa diterima.
7. Kirim foto buram: muncul permintaan foto ulang, tidak ada rekomendasi tindakan.
8. Chat: tanya soal cuaca dan pemupukan, jawaban tanpa dosis pestisida.
9. Dengan dua akun: akun B tidak bisa melihat data akun A (cek RLS).
10. Matikan koneksi BMKG: dashboard tetap tampil tanpa cuaca (tidak error).
