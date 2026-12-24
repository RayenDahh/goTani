# GoTani Frontend UI/UX — Design Specification

**Tanggal:** 2026-12-12
**Branch:** `feat/fe-ui`
**Folder Target:** `D:\Lomba GDGoC\goTani\frontend\`
**Sumber Desain:** Figma `GoTani Smart Farming Mobile App` (`fileKey: kvDHGFusEIo1IxTdElByPb`, page `0:1`)

---

## 1. Tujuan & Alasan (Intent & Why)
Mengimplementasikan seluruh rancangan UI/UX **GoTani** (16 layar dari Figma) menjadi aplikasi web **Next.js** yang responsif (mobile-first sesuai desain `402×874` dan adaptif di layar laptop/desktop) di dalam folder `frontend/`.

Fokus tahap ini adalah **implementasi murni UI/UX** (tampilan visual persis Figma + navigasi dan interaktivitas lokal tanpa koneksi backend/API/Supabase) agar hasil desain dapat langsung dijalankan, didemokan, dan nanti mudah disambungkan dengan modul `backend/` dan `ai-agent/` oleh tim.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Mengimplementasikan **seluruh 16 layar Figma** dengan kesetiaan visual tinggi terhadap *Design System — GoTani* (*Fresh Organic Modern*, font `Plus Jakarta Sans`, palet warna & logo bawaan screen Figma).
- Menyediakan **navigasi penuh** antar semua layar, plus interaktivitas lokal (pindah tab, toggle flash kamera `02` ↔ `02b`, toggle pengaturan, input form interaktif, dan tombol *human-in-the-loop* UI seperti persetujuan jadwal di layar Diagnosa & Agen AI).
- **Responsif penuh:** tampil persis seperti mobile app (`402×874` dengan *Bottom Navigation*) di layar HP, dan otomatis melebar menjadi layout web modern (*Left Sidebar* + grid multi-kolom) di layar laptop/desktop.
- Menggunakan teks contoh bawaan Figma agar setiap layar langsung tampak hidup dan siap demo.

### Non-Goals (Di luar cakupan tahap ini)
- Tidak ada integrasi HTTP/API ke `backend/` (`localhost:8000`) maupun `ai-agent/` (`localhost:8001`).
- Tidak ada autentikasi Supabase, penyimpanan database, atau pemanggilan API BMKG nyata.
- Tidak mengubah file apa pun di `backend/`, `ai-agent/`, atau `docs/contracts/`.

### Anti-Goals (Yang harus dihindari)
- Tampilan desktop yang sekadar membentangkan kartu mobile secara tidak proporsional (harus punya layout desktop yang rapi: sidebar + grid/max-width yang nyaman dibaca).
- Mengabaikan aset visual/ikon dari Figma atau menyisakan URL aset sementara Figma yang bisa kedaluwarsa.
- Meng-commit `.env` atau rahasia apa pun.

---

## 3. Batasan & Konteks Repo (Constraints)
- **Lokasi kode:** Seluruh kode aplikasi berada di `frontend/` (tidak menyentuh folder modul lain).
- **Port pengembangan:** `http://localhost:5173` (`next dev -p 5173`) agar konsisten dengan `README.md` tim.
- **Konvensi Git:** Dikerjakan di branch `feat/fe-ui`, commit dengan format Conventional Commits (`feat(frontend): ...`), dan digabung ke `dev` melalui Pull Request.
- **Kesesuaian desain:** Setiap layar yang dibangun harus mengambil konteks desain dan screenshot referensi langsung dari Figma MCP (`get_design_context` + `get_screenshot`) sesuai panduan `figma-design-to-code`.

---

## 4. Pendekatan Arsitektur (Approaches)

Dua pendekatan telah dipertimbangkan:
1. **Pendekatan A (Dipilih): Next.js App Router + Route Groups `(auth)` & `(app)` + Responsive `AppShell` + Tailwind CSS**
   - *Trade-off:* Lebih banyak file route terpisah, tetapi URL tiap layar bersih, tombol Back browser bekerja alami, dan setiap halaman terisolasi rapi sehingga nanti sangat mudah disambungkan ke API di `docs/contracts/`.
2. **Pendekatan B (Ditolak): Single-Page Screen Switcher di satu route `/`**
   - *Trade-off:* Transisi cepat seperti prototipe Figma, tetapi tidak mendukung deep-link/browser Back dan harus dirombak ulang saat integrasi backend & auth dimulai.

**Keputusan:** Menggunakan **Pendekatan A**.

---

## 5. Arsitektur UI & Pemetaan 16 Layar Figma

### 5.1 Design Tokens (dari `Design System — GoTani`, node `1:40`)
- **Font:** `Plus Jakarta Sans` (dimuat via `next/font/google`)
- **Palet Warna:**
  - `forest-900`: `#143D22` (Primary Dark)
  - `forest-700`: `#1E6B38` (Brand Primary)
  - `leaf-500`: `#2E9E53` (Active / Healthy)
  - `sage-100`: `#E6F4EA` (Soft Tint)
  - `earth-amber`: `#D97706` (Warning / Sun)
  - `sky-blue`: `#0284C7` (Water / Humidity)
  - `danger-red`: `#DC2626` (Disease Alert)
  - `surface-bg`: `#F6F8F4` (App Canvas)
- **Logo:** Menggunakan logo yang sudah terpasang langsung pada layar Figma (`00a Onboarding` / `00b Masuk` / `01 Beranda`).

### 5.2 Pemetaan Route Next.js (`src/app/`)

#### Route Group `(auth)` — Tanpa Bottom Nav / Sidebar
| Route | Layar Figma | Node ID | Catatan Interaksi Lokal |
|---|---|---|---|
| `/` | `00a — Onboarding` | `8:2` | Landing page awal; CTA ke `/login`, `/register`, serta tombol cepat "Lewati / Masuk Demo" ke `/beranda` |
| `/login` | `00b — Masuk Akun Petani` | `8:58` | Form input interaktif lokal, submit langsung arahkan ke `/beranda` |
| `/register` | `00c — Daftar Akun & Lahan` | `50:2` | Form pendaftaran akun & lahan lokal, submit langsung arahkan ke `/beranda` |

#### Route Group `(app)` — Dibungkus Responsive `AppShell`
| Route | Layar Figma | Node ID | Catatan Interaksi Lokal |
|---|---|---|---|
| `/beranda` | `01 — Beranda Smart Farming` | `2:2` | Dashboard utama (info lahan, cuaca, status agen AI, jadwal cepat, akses notifikasi) |
| `/scan` | `02 — Scan Penyakit AI` & `02b — Flash Aktif` | `4:2`, `76:230` | Layar kamera/scan dengan **toggle Flash** (beralih mulus antara state `02` dan `02b`), pilih galeri/ambil foto menuju `/analisis` |
| `/analisis` | `03 — Analisis Lahan AI` | `5:2` | Hasil diagnosa AI, tingkat keyakinan, rekomendasi PHT, dan tombol persetujuan jadwal (lokal) |
| `/jadwal` | `04 — Jadwal & Agen AI` | `6:2` | Filter/tab jadwal, centang selesai secara lokal, kartu persetujuan agen AI, tombol tambah ke `/jadwal/tambah` |
| `/asisten` | `05 — Agen AI GoTani` | `32:8` | Antarmuka chat asisten AI dengan input pesan lokal & tombol persetujuan aksi yang disarankan |
| `/profil` | `06 — Profil & Otomasi Agen AI` | `32:78` | Profil petani, toggle otomasi agen AI, navigasi ke `/lahan`, `/pengaturan`, `/bantuan`, `/login` |
| `/lahan` | `07 — Daftar Lahan Saya` | `50:63` | Daftar kartu lahan dengan pilih lahan aktif lokal & tombol ke `/lahan/tambah` |
| `/notifikasi` | `08 — Notifikasi & Peringatan AI` | `50:145` | Daftar notifikasi & filter/tandai dibaca lokal |
| `/pengaturan` | `09 — Pengaturan Aplikasi` | `76:2` | Toggle preferensi aplikasi lokal |
| `/lahan/tambah` | `10a — Tambah Lahan Baru` | `76:110` | Form tambah lahan interaktif lokal, submit kembali ke `/lahan` |
| `/jadwal/tambah` | `10b — Tambah Jadwal Perawatan` | `76:173` | Form tambah jadwal interaktif lokal, submit kembali ke `/jadwal` |
| `/bantuan` | `11 — Pusat Bantuan GoTani` | `76:70` | Accordion FAQ & kontak bantuan lokal |

### 5.3 Perilaku Responsif (`AppShell`)
- **Mobile (`< 1024px`):** Layout 1 kolom persis proporsi Figma `402×874` dengan **Bottom Navigation** tetap di bawah (Beranda, Scan, Jadwal, Agen AI, Profil — disesuaikan persis dengan tab bar Figma).
- **Desktop (`>= 1024px`):** Bottom Navigation berganti menjadi **Sidebar Kiri tetap** (`w-64` / `w-72`) berisi logo GoTani + menu navigasi utama + akses cepat Notifikasi/Lahan/Pengaturan; area konten utama menggunakan container lega (`max-w-6xl`) dengan grid 2–3 kolom untuk kartu dashboard, analisis, jadwal, dan daftar lahan, serta container terpusat yang nyaman dibaca untuk form dan chat.

---

## 6. Keputusan Teknis yang Diserahkan ke Implementer
- Pemilihan versi Next.js terbaru (App Router + TypeScript + Tailwind CSS + ESLint) dan `lucide-react` untuk ikon pendukung di luar aset SVG spesifik Figma.
- Penataan komponen bersama di `frontend/src/components/` (`AppShell`, `BottomNav`, `Sidebar`, `BrandLogo`, kartu-kartu reusable).
- Pengelolaan state lokal ringan (React state / Context ringan untuk status flash, checklist jadwal, toggle otomasi, dan toast umpan balik) tanpa library state management berat.
