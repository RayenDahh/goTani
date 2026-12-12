# Kontrak API goTani

Kontrak ini adalah kesepakatan format data antar modul. **Semua modul wajib mengikutinya.**

## Daftar file

| File | Isi | Pengguna |
|---|---|---|
| `00-konvensi-dan-enum.json` | Konvensi, enum, ambang keyakinan, kode error | Semua |
| `01-diagnosa-tanaman.json` | `POST /api/v1/diagnosa` | Frontend, Backend, AI |
| `02-dashboard-cuaca-jadwal.json` | `GET /api/v1/dashboard` | Frontend, Backend |
| `03-profil-lahan-awal.json` | `POST` dan `GET /api/v1/lahan` | Frontend, Backend |
| `04-riwayat-dan-log.json` | `GET /api/v1/riwayat`, `POST /api/v1/log` | Frontend, Backend |
| `05-jadwal.json` | `POST /api/v1/jadwal`, `PATCH /api/v1/jadwal/{id}` | Frontend, Backend |
| `06-asisten-chat.json` | `POST /api/v1/asisten/chat` | Frontend, Backend, AI |
| `07-ai-agent-tools.json` | Kontrak internal backend dan ai-agent, definisi tool | Backend, AI |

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

## Cara mengubah kontrak

1. Buat branch `docs/ubah-kontrak-<topik>` dari `dev`.
2. Ubah file kontrak, naikkan `_meta.versi`, catat di `docs/CHANGELOG-kontrak.md`.
3. Buka PR ke `dev` dan tandai modul yang terdampak. Project Lead menyetujui.
4. Setelah merge, Project Lead mengabari semua anggota.

## Menguji sesuai kontrak

- Backend: validasi respons dengan Pydantic/Zod atau JSON Schema yang diturunkan dari contoh.
- Frontend: pakai contoh respons di file ini sebagai data tiruan (mock) saat backend belum siap.
- AI: tool di `07-ai-agent-tools.json` bisa dipakai langsung sebagai function declarations.
