# Asisten Digital Budidaya Padi (AI Agent + Vision)

## Pembagian Peran Tim
- **01 — Project Lead:** Arsitektur, koordinasi, integrasi (`docs/`)
- **02 — AI Engineer:** Gemini API, agent, tool calling (`ai-agent/`)
- **03 — Backend Engineer:** Supabase, API, database (`backend/`)
- **04 — Frontend Engineer:** UI/UX, dashboard, integrasi tampilan (`frontend/`)

## Aturan Kerja Git & API
1. Kontrak format data JSON berada di `docs/contracts/`. Semua modul wajib mengikuti struktur tersebut.
2. Dilarang melakukan `push` langsung ke branch `main`.
3. Kerjakan fitur di branch masing-masing (`feat/ai-gemini`, `feat/be-supabase`, `feat/fe-dashboard`) lalu buat Pull Request ke `dev`.