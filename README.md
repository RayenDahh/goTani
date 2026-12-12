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
5. Jangan commit rahasia. Salin `.env.example` menjadi `.env` dan isi sendiri.

## Menjalankan secara lokal

1. `cp .env.example .env`, lalu isi nilainya.
2. Jalankan tiap modul sesuai README di foldernya (akan ditambahkan oleh pemilik modul):
   - `backend/`: API di `http://localhost:4000`
   - `ai-agent/`: agen di `http://localhost:8001`
   - `frontend/`: UI di `http://localhost:5173`

## Dokumen

- Kontrak API: `docs/contracts/README.md`
- Pengaturan GitHub: `docs/SETUP-GITHUB.md`
- Rencana sprint: `docs/SPRINT-2.md` dan `docs/ISSUES-SPRINT-2.md`
- Perubahan kontrak: `docs/CHANGELOG-kontrak.md`
