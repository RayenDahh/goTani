# Panduan Menjalankan AI GoTani untuk Tim

Panduan ini untuk menjalankan frontend, backend, dan AI agent GoTani di komputer masing-masing. Setiap anggota tim mengatur file `.env` lokal sendiri; jangan menyalin file `.env` dari laptop anggota lain atau mengunggahnya ke GitHub.

## API key apa yang diperlukan?

Tidak ada API key yang "berasal dari laptop". Ada beberapa kredensial berbeda:

| Nilai | Untuk apa | Cara mendapatkannya |
|---|---|---|
| `GEMINI_API_KEY` | Memanggil Google Gemini (utama: chat, vision scan daun, dan embedding 768-dim Hybrid RAG) saat AI agent memakai mode `live` | Setiap anggota sebaiknya memakai key Google AI Studio miliknya sendiri (`https://aistudio.google.com/apikey`). Untuk uji integrasi tanpa LLM, gunakan mode `mock`. |
| `GROQ_API_KEY` *(Direkomendasikan)* | **Auto-fallback gratis** saat Gemini sibuk / kena *rate limit* (`429`/`503`), menggunakan Llama 3.3 70B & Llama 4 Scout Vision | Daftar gratis tanpa kartu kredit di `https://console.groq.com/keys`, lalu klik **Create API Key** (awalan `gsk_...`). |
| `AI_PROVIDER` | Menentukan urutan provider LLM (`auto`, `gemini`, atau `groq`) | Default `auto`: memakai Gemini sebagai utama dan otomatis beralih ke Groq jika Gemini sibuk. |
| `INTERNAL_API_KEY` | Mengamankan komunikasi backend dengan AI agent | Buat nilai acak lokal. Isi nilai yang sama di `backend/.env` dan `ai-agent/.env` pada komputer yang sama. Tiap anggota boleh membuat nilai berbeda. |
| `SUPABASE_URL` dan `SUPABASE_PUBLISHABLE_KEY` | Menghubungkan aplikasi ke project Supabase | Gunakan URL dan publishable key dari project Supabase development yang disediakan admin tim. Publishable key boleh dipakai di frontend; kebijakan RLS tetap harus aktif. |
| `SUPABASE_SECRET_KEY` | Akses server backend ke Supabase | Hanya di `backend/.env`. Minta akses project development melalui kanal rahasia yang disetujui tim. Jangan taruh di frontend, chat, atau GitHub. |

Jangan membagikan `GEMINI_API_KEY`, `GROQ_API_KEY`, atau `SUPABASE_SECRET_KEY` melalui chat grup. Jika tim perlu key bersama, simpan di secret manager yang aksesnya dibatasi; penggunaan API akan tercatat pada akun pemilik key dan dapat memakai kuota/biayanya.

## Rekomendasi Tim: Gunakan Beberapa API Key (Multi-Key & Auto-Fallback)

Saat pengujian intensif bersama tim atau presentasi/demo lomba GDGoC, mengandalkan **satu API key Gemini *free tier* saja** rawan terkena *rate limit* (`429`) atau gangguan sementara (`503`) yang memunculkan pesan *"Asisten sedang sibuk"*.

Oleh karena itu, **tim sangat direkomendasikan menyiapkan beberapa API key sekaligus**:

1. **Pasang `GEMINI_API_KEY` + `GROQ_API_KEY` di `ai-agent/.env` (Mode `AI_PROVIDER=auto`)**
   - **Gemini** tetap menjadi model utama (mendukung ekosistem Google untuk lomba GDGoC, Vision scan daun, dan embedding 768-dim `pgvector`).
   - **Groq** (`https://console.groq.com/keys`, 100% gratis tanpa kartu kredit) otomatis aktif sebagai **cadangan (*auto-fallback*)** bila Gemini sedang sibuk/timeout—tanpa menampilkan error ke pengguna.
   - Saat development harian yang intensif, anggota tim juga boleh mengatur `AI_PROVIDER=groq` sementara agar respons lebih cepat (~1–2 detik) dan menghemat kuota Gemini.
2. **Siapkan 2–3 `GEMINI_API_KEY` cadangan dari akun Google berbeda (untuk hari-H demo/deploy)**
   - Masing-masing anggota tim disarankan membuat key Gemini gratis di akun Google sendiri untuk development lokal.
   - Untuk server production / hari penjurian, siapkan minimal 1–2 key Gemini cadangan agar bisa langsung diganti di *Environment Variables* server jika kuota harian key utama habis (tanpa mengubah kode).

## 1. Persiapan

Pasang Git dan Node.js versi LTS, lalu clone repository. Buka PowerShell di folder root `goTani`.

## 2. Buat konfigurasi lokal

Jalankan dari root repository:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item ai-agent\.env.example ai-agent\.env
Copy-Item frontend\.env.example frontend\.env.local
```

Edit ketiga file tersebut dan isi nilainya:

### `backend/.env`

- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, dan `SUPABASE_SECRET_KEY`: nilai dari project Supabase development.
- `AI_AGENT_URL=http://localhost:5000`
- `INTERNAL_API_KEY`: nilai acak yang akan dipakai juga di `ai-agent/.env`.

Untuk membuat `INTERNAL_API_KEY` acak di PowerShell, jalankan:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Salin hasilnya ke kedua file `.env` lokal. Jangan mengirim atau commit hasil tersebut.

### `ai-agent/.env`

- `BACKEND_INTERNAL_URL=http://localhost:4000`
- `INTERNAL_API_KEY`: samakan persis dengan nilai pada `backend/.env`.
- Untuk AI sungguhan, set `AGENT_MODE=live`, `AI_PROVIDER=auto`, isi `GEMINI_API_KEY`, dan **sangat disarankan juga mengisi `GROQ_API_KEY`** sebagai auto-fallback gratis.
- Jika ingin memakai Groq penuh saat development lokal, set `AI_PROVIDER=groq` dan isi `GROQ_API_KEY`.
- Untuk uji tanpa API key LLM, biarkan `AGENT_MODE=mock`. Respons AI akan berupa contoh/mock.
- *Catatan pengguna macOS:* port `5000` sering dipakai oleh AirPlay Receiver. Jika bentrok, ubah `PORT=8001` di `ai-agent/.env` dan `AI_AGENT_URL=http://localhost:8001` di `backend/.env`.

### `frontend/.env.local`

- `NEXT_PUBLIC_API_URL=http://localhost:4000`
- `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: URL dan publishable key dari project Supabase yang sama.
- Jangan pernah menaruh `SUPABASE_SECRET_KEY` atau `GEMINI_API_KEY` pada variabel `NEXT_PUBLIC_*`.

File `.env` diabaikan oleh Git. Pastikan file tersebut tetap lokal dan jangan menghapus aturan `.gitignore`.

## 3. Siapkan database Supabase

Gunakan project Supabase development, bukan production. Chat tersimpan di tabel `percakapan` dan `pesan_percakapan`; migration yang diperlukan adalah:

`backend/supabase/migrations/20261225010000_create_asisten_chat.sql`

Untuk project Supabase yang sebelumnya digunakan, migration ini dilaporkan sudah berhasil dijalankan. Jika tim memakai project yang sama, tidak perlu menjalankannya lagi. Jangan jalankan atau mengubah database production tanpa persetujuan. Untuk project development baru, minta admin project meninjau dan menerapkan migration satu kali sebelum menguji riwayat chat.

Setiap anggota juga perlu akun yang dapat login pada project Supabase tersebut. Jangan menggunakan akun atau data petani sungguhan untuk pengujian.

## 4. Pasang dependency

Buka tiga terminal PowerShell terpisah dari root repository, lalu jalankan perintah berikut pada terminal masing-masing.

Terminal backend:

```powershell
Set-Location .\backend
npm install
npm run dev
```

Terminal AI agent:

```powershell
Set-Location .\ai-agent
npm install
npm run dev
```

Terminal frontend:

```powershell
Set-Location .\frontend
npm install
npm run dev
```

Biarkan ketiga proses tetap berjalan. Buka frontend di <http://localhost:5173>.

## 5. Periksa layanan

Buka URL berikut di browser:

- Backend: <http://localhost:4000/api/v1/health>
- AI agent: <http://localhost:5000/health>

Backend harus merespons status berhasil, dan AI agent harus menunjukkan `mode` sesuai konfigurasi (`mock` atau `live`), `provider` (`auto`/`gemini`/`groq`), serta `"groqFallbackEnabled": true` jika `GROQ_API_KEY` sudah terpasang. Setelah itu login di frontend dan coba halaman Asisten.

## Pemecahan masalah

- **Frontend tidak dapat menghubungi API:** pastikan ketiga layanan berjalan dan `NEXT_PUBLIC_API_URL` menunjuk ke `http://localhost:4000`. Setelah mengubah env frontend, restart proses frontend.
- **AI agent menolak akses internal (401):** pastikan `INTERNAL_API_KEY` di backend dan agent sama persis, lalu restart keduanya.
- **Agent gagal start pada mode `live`:** pastikan minimal salah satu dari `GEMINI_API_KEY` atau `GROQ_API_KEY` sudah diisi dan `AGENT_MODE=live`. Tanpa key, pakai mode `mock`.
- **Sering muncul "Asisten sedang sibuk":** biasanya kuota *free tier* Gemini sedang padat/terkena *rate limit*. Pasang `GROQ_API_KEY` gratis di `ai-agent/.env` dengan `AI_PROVIDER=auto` (atau `AI_PROVIDER=groq`), lalu restart terminal `ai-agent`.
- **Login atau chat gagal terhubung ke Supabase:** pastikan URL dan publishable key menunjuk ke project yang sama, akun dapat login, serta migration chat tersedia di project development.
- **Port sedang dipakai:** hentikan aplikasi lain yang menggunakan port `4000`, `5000`, atau `5173`, lalu jalankan kembali layanan.

## Keamanan singkat

- Jangan commit atau mengirim file `.env`, `.env.local`, token, maupun key rahasia.
- `GEMINI_API_KEY` dan `GROQ_API_KEY` hanya berada di `ai-agent/.env`.
- `SUPABASE_SECRET_KEY` hanya berada di `backend/.env`.
- Kunci `INTERNAL_API_KEY` harus sama hanya antara backend dan agent lokal; jangan gunakan key production.
- Jika key pernah terunggah atau terkirim ke tempat yang tidak aman, cabut/ganti key tersebut di layanan terkait.
