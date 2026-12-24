# Kontrak API goTani

Kontrak ini adalah kesepakatan format data antar modul. **Semua modul wajib mengikutinya.**

## Daftar file

| File | Isi | Pengguna |
|---|---|---|
| `00-konvensi-dan-enum.json` | Konvensi, enum, ambang keyakinan, kode error | Semua |
| `01-diagnosa-tanaman.json` | `POST /api/v1/diagnosa` | Frontend, Backend, AI |
| `02-dashboard-cuaca-jadwal.json` | `GET /api/v1/dashboard` | Frontend, Backend |
| `03-profil-lahan-awal.json` | CRUD `/api/v1/lahan`, `GET /api/v1/wilayah` | Frontend, Backend |
| `04-riwayat-dan-log.json` | `GET /api/v1/riwayat`, `POST /api/v1/log` | Frontend, Backend |
| `05-jadwal.json` | CRUD `/api/v1/jadwal` | Frontend, Backend |
| `06-asisten-chat.json` | `POST /api/v1/asisten/chat` | Frontend, Backend, AI |
| `07-ai-agent-tools.json` | Kontrak internal backend dan ai-agent, definisi tool, mode mock | Backend, AI |
| `08-profil.json` | `GET` dan `PATCH /api/v1/profil` | Frontend, Backend |
| `09-auth.json` | Alur login/daftar, RLS, Google OAuth | Frontend, Backend |

Data referensi (bukan kontrak) ada di `docs/references/`.

## Struktur tiap file

- `_meta`: versi, deskripsi, pemilik.
- `endpoints[]`: tiap endpoint punya `endpoint`, `request`, `response`, dan `response_error`.
- Nilai di `request` dan `response` adalah **contoh**. Tipe dan enum yang berlaku ada di `00-konvensi-dan-enum.json`.

## Aturan umum

1. Semua respons memakai format `{"status": "success", "data": ...}` atau `{"status": "error", "error": {...}}`.
2. Nama field `snake_case`, bahasa Indonesia, konsisten antar kontrak.
3. Field tanpa nilai dikirim `null`, tidak dihilangkan.
4. `user_id` tidak dikirim di body. Diambil dari token Supabase.
5. Agen tidak memberi dosis pestisida. Saat ragu, minta foto ulang atau rujuk penyuluh.
6. Untuk data curah hujan BMKG, null berarti pengukuran tidak tersedia. Angka 0 berarti nilai terukur nol milimeter. Konsumen API wajib menangani kedua kondisi secara berbeda.

## Cara mengubah kontrak

1. Buat branch `docs/ubah-kontrak-<topik>` dari `dev`.
2. Ubah file kontrak, naikkan `_meta.versi`, catat di `docs/CHANGELOG-kontrak.md`.
3. Buka PR ke `dev` dan tandai modul yang terdampak. Project Lead menyetujui.
4. Setelah merge, Project Lead mengabari semua anggota.

## Siapa mengerjakan endpoint apa

| Kontrak | Dikerjakan |
|---|---|
| 01 sampai 06, 08 (`/api/v1/*`) | Backend. Frontend memanggil. |
| 07 (`/agent/*` dan tool) | AI Engineer. Backend memanggil. |
| 07 (`/internal/*`) | Backend. Agen memanggil. |
| 09 (auth) | Backend mengatur Supabase, Frontend memakai SDK. |

## Frontend sebelum API siap

Simpan data sementara di localStorage dengan **nama field persis seperti di kontrak**, lewat satu lapisan (misalnya `src/api/lahan.js`) yang nanti diganti ke API asli tanpa mengubah halaman.

## Menguji sesuai kontrak

- Backend: validasi respons dengan Pydantic/Zod atau JSON Schema yang diturunkan dari contoh.
- Frontend: pakai contoh respons di file ini sebagai data tiruan (mock) saat backend belum siap.
- AI: tool di `07-ai-agent-tools.json` bisa dipakai langsung sebagai function declarations.
