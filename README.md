# goTani: Asisten Digital Budidaya Padi (AI Agent + Vision)

Asisten digital untuk petani padi. Petani memotret tanaman, lalu asisten mengenali penyakit/hama, memeriksa cuaca dan fase tanam, memberi rekomendasi pengendalian hama terpadu (PHT), dan menjadwalkan pemantauan.

> Status: tahap awal (kontrak dan kerangka repo). Fokus komoditas: **padi**.

## Fitur inti

- Diagnosa penyakit/hama dari foto, lengkap dengan tingkat keyakinan.
- Rekomendasi PHT berdasarkan cuaca dan fase tanam.
- Masuk dengan Google atau email + password.
- Dashboard cuaca (BMKG) dan jadwal pekerjaan.
- Catatan pupuk dan aktivitas lahan.
- Tanya jawab dengan asisten digital.
- Pengaman: agen tidak memberi dosis pestisida, dan meminta foto ulang atau merujuk ke penyuluh saat ragu.

## Arsitektur

```mermaid
flowchart TD
    P[Petani] --> F[Frontend]
    F --> B[Backend API + Supabase]
    B --> A[AI Agent - Gemini]
    A --> T1[deteksi_gambar]
    A --> T2[cari_pengetahuan - RAG PHT]
    A --> T3[cek_cuaca]
    A --> T4[ambil_riwayat_lahan]
    T3 --> B
    T4 --> B
    B --> W[API BMKG]
    B --> D[(Supabase: PostgreSQL, Storage, pgvector)]
```

Prinsip: agen **stateless**. Backend yang menyimpan data dan memegang akses BMKG. Rincian ada di `docs/contracts/07-ai-agent-tools.json`.

## Struktur repo

```
goTani/
├── ai-agent/      # agen Gemini, tool calling, RAG
├── backend/       # API, Supabase, integrasi BMKG
├── frontend/      # UI/UX, dashboard
├── docs/
│   ├── contracts/     # kontrak API (JSON), WAJIB diikuti
│   ├── references/    # contoh data luar (BMKG)
│   ├── CHANGELOG-kontrak.md
│   ├── SETUP-GITHUB.md
│   ├── SPRINT-2.md
│   └── ISSUES-SPRINT-2.md
├── .github/pull_request_template.md
├── .env.example
└── .gitignore
```

## Pembagian peran

| No | Peran | Tanggung jawab | Folder |
|---|---|---|---|
| 01 | Project Lead | Arsitektur, koordinasi, integrasi | `docs/` |
| 02 | AI Engineer | Gemini API, agen, tool calling | `ai-agent/` |
| 03 | Backend Engineer | Supabase, API, database | `backend/` |
| 04 | Frontend Engineer | UI/UX, dashboard, integrasi tampilan | `frontend/` |

## Aturan kerja Git dan API

1. Kontrak JSON ada di `docs/contracts/`. Semua modul wajib mengikuti. Mulai dari `docs/contracts/README.md`.
2. Dilarang `push` langsung ke `main` dan `dev`.
3. Buat branch dari `dev` (`feat/ai-gemini`, `feat/be-supabase`, `feat/fe-dashboard`), lalu buka Pull Request ke `dev`.
4. Perubahan kontrak harus lewat PR, dicatat di `docs/CHANGELOG-kontrak.md`, dan disetujui Project Lead.
5. Jangan commit rahasia. Setiap layanan memakai file `.env` lokal masing-masing; jangan commit file tersebut.

## Menjalankan secara lokal

1. Salin contoh konfigurasi, lalu isi nilai lokal:
   - `backend/.env.example` → `backend/.env`
   - `ai-agent/.env.example` → `ai-agent/.env`
   - `frontend/.env.example` → `frontend/.env.local`
2. Gunakan project URL dan publishable key Supabase yang sama. `INTERNAL_API_KEY` di `backend/.env` dan `ai-agent/.env` harus sama. Jangan pernah memasukkan `SUPABASE_SECRET_KEY` ke frontend atau mengirim file `.env` ke GitHub.
3. Untuk Gemini asli, ubah `AGENT_MODE=mock` menjadi `AGENT_MODE=live` di `ai-agent/.env` dan isi `GEMINI_API_KEY`. Mode `mock` dapat dipakai tim untuk menguji integrasi tanpa key Gemini.
4. Terapkan migration Supabase di `backend/supabase/migrations/` pada project Supabase tim. Migration `20261225010000_create_asisten_chat.sql` diperlukan agar riwayat chat tersimpan.
5. Jalankan tiap layanan di terminal terpisah:
   - `cd backend; npm install; npm run dev` — API di `http://localhost:4000`
   - `cd ai-agent; npm install; npm run dev` — agen di `http://localhost:5000`
   - `cd frontend; npm install; npm run dev` — UI di `http://localhost:5173`

## Dokumen

- Kontrak API: `docs/contracts/README.md`
- Panduan setup lokal AI untuk tim: `docs/PANDUAN-SETUP-TIM-AI.md`
- Pengaturan GitHub: `docs/SETUP-GITHUB.md`
- Rencana sprint: `docs/SPRINT-2.md` dan `docs/ISSUES-SPRINT-2.md`
- Perubahan kontrak: `docs/CHANGELOG-kontrak.md`
