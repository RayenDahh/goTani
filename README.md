# GoTani — Asisten Digital Smart Farming Berbasis Agentic AI

**GoTani** adalah aplikasi web *smart farming* berbasis **Agentic AI + Vision** yang dirancang untuk membantu petani (fokus utama: petani padi dan hortikultura di **Kabupaten Kuningan, Jawa Barat**) mengambil keputusan budidaya harian yang lebih tepat, aman, dan efisien secara ekonomi.

> **Tema Kompetisi:** *Agentic Era: Human-AI Collaboration in the Digital Economy* — Tech League GDGoC IPB (Software Development)
>
> **Aplikasi Live:** https://go-tani-zo99.vercel.app  
> **Backend API Health:** https://go-tani-c3rb.vercel.app/api/v1/health

---

## Mengapa GoTani? (Masalah & Nilai Ekonomi Digital)

Di lapangan, petani sering mengalami kerugian biaya input (pupuk tercuci hujan, penyemprotan di waktu tidak tepat) dan penurunan hasil panen akibat keterlambatan identifikasi Organisme Pengganggu Tanaman (OPT). GoTani menjembatani kesenjangan tersebut tanpa memerlukan sensor IoT mahal—cukup kamera ponsel dan kolaborasi proaktif **Manusia–Agen AI**:

- **Mencegah pemborosan biaya pupuk & pestisida** lewat audit jadwal proaktif terhadap prakiraan cuaca **BMKG resmi (32 kecamatan & 376 desa Kab. Kuningan)**.
- **Deteksi dini penyakit & hama multi-tanaman** (padi, cabai, kol/kubis, bawang, ubi jalar, dll.) dari foto daun menggunakan **AI Vision**.
- **Keamanan agronomi terjamin** melalui panduan **Pengendalian Hama Terpadu (PHT)** berbasis **Hybrid RAG (`pgvector`)**, **Guardrail Deterministik anti-dosis pestisida kimia**, serta rujukan otomatis ke Penyuluh Pertanian Lapangan (PPL).

---

## Pilar Agentic AI & Human-in-the-Loop

GoTani dirancang **bukan sekadar chatbot pembungkus teks (*prompt-response wrapper*)**, melainkan sistem agen otonom terintegrasi dengan kendali manusia:

| Pilar Agentic AI | Implementasi Nyata di GoTani |
| :--- | :--- |
| **Beyond Text Generation** | Diagnosa visual daun (*AI Vision* multi-tanaman), **Proactive Schedule Optimizer** di `/jadwal`, serta asisten multimodal (upload foto, input suara Bahasa Indonesia & **Bahasa Sunda `su-ID`**, dan *Text-to-Speech*). |
| **Tool Calling & Action Execution** | 5 tool terprogram yang dieksekusi agen secara nyata: `cek_cuaca` (BMKG), `cari_pengetahuan` (Hybrid RAG `pgvector` + FTS), `ambil_riwayat_lahan` (Supabase), `ambil_jadwal_lahan` (Supabase), dan `usulkan_jadwal`. Seluruh eksekusi tampil transparan di UI melalui **Jejak Eksekusi Agen (`jejak_tool`)** lengkap dengan durasi (ms) dan sumber data. |
| **Reasoning & Proactive Autonomy** | Agen memecah tugas secara bertahap: membaca jadwal aktif → mengecek prakiraan BMKG 3 hari → memeriksa riwayat OPT → mencari panduan PHT → mendeteksi konflik hujan → menyusun rencana multi-aksi (`ubah_jadwal` + `buat_jadwal`). Mendukung *Mode Agen AI Proaktif* otomatis saat BMKG mendeteksi risiko hujan/kelembapan tinggi. |
| **Human-in-the-Loop (HITL)** | Agen **tidak pernah** mengubah data jadwal secara sepihak. Setiap rencana aksi masuk ke gerbang persetujuan petani dengan 3 kontrol lengkap: **Setujui**, **Ubah Tanggal**, atau **Tolak** (dengan persistensi keputusan anti-duplikasi) sebelum disimpan ke Supabase. |
| **Deterministic Safety Guardrail** | Filter deterministik di backend (`pesticideGuardrail.ts`, mendukung Bahasa Indonesia & Inggris) secara otomatis menyensor takaran/dosis pestisida kimia baik pada teks balasan, rekomendasi PHT, maupun rencana jadwal, sekaligus mengaktifkan `rujuk_penyuluh = true`. |
| **Resilient Multi-LLM Failover** | Rute otomatis **3 lapis** pada `ai-agent`: **Google Gemini (`gemini-3.5-flash-lite`)** → **Groq (`qwen/qwen3.8-27b`)** → **OpenRouter Free (`openrouter/free`)** untuk menjaga keandalan layanan saat trafik tinggi. |

---

## Arsitektur Sistem

```mermaid
flowchart TD
    U["Petani / Pengguna (Web & Mobile Browser)"] -->|HTTPS| FE["Frontend Next.js 15 + React 19\n(Vercel)"]
    FE -->|"Supabase Auth & Signed Upload"| SB[("Supabase\nPostgreSQL + RLS + pgvector + Storage")]
    FE -->|"REST API + Bearer JWT"| BE["Backend Express + TypeScript\n(API Gateway + Guardrail PHT)"]
    BE -->|"SQL / RPC / Admin"| SB
    BE -->|"Prakiraan 32 Kec / 376 Desa"| BMKG["API Resmi BMKG"]
    BE -->|"Internal HTTP + X-Internal-Key"| AI["Stateless AI Agent Service\n(Gemini -> Groq -> OpenRouter)"]

    AI --> T1["cek_cuaca"]
    AI --> T2["cari_pengetahuan (Hybrid RAG)"]
    AI --> T3["ambil_riwayat_lahan"]
    AI --> T4["ambil_jadwal_lahan"]
    AI --> T5["usulkan_jadwal (HITL)"]

    T1 --> BE
    T2 --> BE
    T3 --> BE
    T4 --> BE
```

**Prinsip keamanan & desain:**
- **Stateless AI Agent:** Seluruh persistensi database, validasi kepemilikan data (RLS), dan akses API BMKG berada di `backend`.
- **Komunikasi internal terkunci:** Jalur `backend` ↔ `ai-agent` menggunakan header `X-Internal-Key` (*timing-safe comparison*) dan penerusan token `Authorization` pengguna.
- **Hybrid RAG PHT:** 20 dokumen pedoman PHT Kementan & BB Padi (termasuk konteks lokal Kab. Kuningan) disimpan di tabel `public.pengetahuan_pht` dengan vektor 768-dim (`gemini-embedding-001`) dan indeks FTS Indonesia.

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Web Speech API |
| **Backend API** | Node.js, Express 5, TypeScript, `@supabase/supabase-js`, BMKG Open Data API |
| **AI Agent** | Node.js, Express 5, `@google/genai` (`gemini-3.5-flash-lite` + `gemini-embedding-001`), Groq API (`qwen/qwen3.8-27b`), OpenRouter API (`openrouter/free`) |
| **Database & Storage** | Supabase (PostgreSQL 17, Row Level Security, `pgvector` HNSW, Full-Text Search, Storage Bucket `padi`) |

---

## Struktur Repositori

```text
goTani/
├── frontend/                  # Aplikasi web Next.js 15 (Beranda, Scan AI, Analisis, Jadwal HITL, Asisten AI)
├── backend/                   # REST API Express + TypeScript, BMKG service, Hybrid RAG RPC, Pesticide Guardrail
│   ├── src/
│   │   ├── lib/               # pesticideGuardrail.ts, agentActions.ts, ownedPadiImage.ts, toolTrace.ts
│   │   ├── routes/            # diagnosa, asisten, asisten-optimasi, jadwal, lahan, cuaca, wilayah, internal-*
│   │   └── services/          # bmkg.service.ts
│   ├── supabase/migrations/   # Skema tabel, RLS, seed 32 kec/376 desa Kuningan, pgvector RAG PHT
│   └── tests/                 # Unit test (BMKG cadence, keamanan signed URL, guardrail pestisida ID/EN)
├── ai-agent/                  # Agen AI stateless (index.js, groqFallback.js, scripts/embed-pengetahuan.mjs)
└── docs/
    ├── contracts/             # Kontrak API JSON (v1.2)
    ├── PANDUAN-SETUP-TIM-AI.md
    └── CHANGELOG-kontrak.md
```

---

## Panduan Singkat Uji Coba (End-to-End 2 Menit)

1. Buka **https://go-tani-zo99.vercel.app**, lalu masuk dengan akun Google atau daftar akun baru.
2. Di **Beranda**, periksa cuaca BMKG live Kabupaten Kuningan (bisa ganti 32 kecamatan atau gunakan tombol **Lokasi Saya**).
3. Buka **Scan Penyakit AI** (`/scan`), unggah/potret foto daun tanaman bergejala → lihat hasil diagnosa AI Vision, 4 langkah PHT, badge **Guardrail PHT Aktif**, dan klik **Jejak Eksekusi Agen AI** untuk melihat tool yang dipanggil beserta durasinya → klik **Tanya AI** untuk *handoff* konteks otomatis ke `/asisten`.
4. Di **Agen AI GoTani** (`/asisten`) atau **Jadwal & Agen AI** (`/jadwal`), jalankan **Analisis & Optimasi Jadwal AI** → amati deteksi konflik cuaca BMKG, lalu uji kontrol **Human-in-the-Loop** (**Ubah Tanggal / Tolak / Setujui**) sebelum jadwal tersimpan permanen.

---

## Menjalankan Secara Lokal

Panduan lengkap tim tersedia di [`docs/PANDUAN-SETUP-TIM-AI.md`](docs/PANDUAN-SETUP-TIM-AI.md).

1. Salin file contoh konfigurasi:
   - `backend/.env.example` → `backend/.env`
   - `ai-agent/.env.example` → `ai-agent/.env`
   - `frontend/.env.example` → `frontend/.env.local`
2. Isi kredensial Supabase yang sama pada `backend/.env` dan `frontend/.env.local`, lalu samakan `INTERNAL_API_KEY` antara `backend/.env` dan `ai-agent/.env`.
3. Pada `ai-agent/.env`, set `AGENT_MODE=live`, `AI_PROVIDER=auto`, isi `GEMINI_API_KEY`, serta sangat disarankan menambahkan `GROQ_API_KEY` (dan opsional `OPENROUTER_API_KEY`) untuk auto-fallback.
4. Jalankan ketiga layanan di terminal terpisah:
   ```bash
   # Terminal 1 — Backend API (http://localhost:4000)
   cd backend && npm install && npm run dev

   # Terminal 2 — AI Agent (http://localhost:5000 atau PORT=8001 di macOS)
   cd ai-agent && npm install && npm run dev

   # Terminal 3 — Frontend UI (http://localhost:5173)
   cd frontend && npm install && npm run dev
   ```

### Menjalankan Unit Test & Build Verification

```bash
# Backend typecheck, build, & 16 unit tests (BMKG, keamanan foto, guardrail pestisida ID/EN)
cd backend && npm run typecheck && npm run build && npm test

# AI Agent syntax check
node --check ai-agent/index.js && node --check ai-agent/groqFallback.js

# Frontend typecheck, lint, & production build
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

---

## Dokumen Referensi

- Kontrak API JSON: [`docs/contracts/README.md`](docs/contracts/README.md)
- Panduan setup AI & multi-API-key tim: [`docs/PANDUAN-SETUP-TIM-AI.md`](docs/PANDUAN-SETUP-TIM-AI.md)
- Perubahan kontrak: [`docs/CHANGELOG-kontrak.md`](docs/CHANGELOG-kontrak.md)
