# GoTani Frontend (Next.js)

Implementasi UI/UX responsif (mobile-first `402×874` + adaptif desktop) untuk **16 layar Figma GoTani** menggunakan **Next.js App Router**, **TypeScript**, dan **Tailwind CSS**.

- **Sumber Desain Figma:** [GoTani Smart Farming Mobile App](https://www.figma.com/design/kvDHGFusEIo1IxTdElByPb/GoTani-Smart-Farming-mobile-App?node-id=0-1)
- **Port Lokal:** `http://localhost:5173`

## Menjalankan Secara Lokal

```bash
cd frontend
npm install
npm run dev
```

Lalu buka [http://localhost:5173](http://localhost:5173).

## Peta Route (16 Layar)

| Route | Layar Figma |
|---|---|
| `/` | `00a — Onboarding` |
| `/login` | `00b — Masuk Akun Petani` |
| `/register` | `00c — Daftar Akun & Lahan` |
| `/beranda` | `01 — Beranda Smart Farming` |
| `/scan` | `02 — Scan Penyakit AI` & `02b — Flash Aktif` (toggle interaktif) |
| `/analisis` | `03 — Analisis Lahan AI` |
| `/jadwal` | `04 — Jadwal & Agen AI` |
| `/jadwal/tambah` | `10b — Tambah Jadwal Perawatan` |
| `/asisten` | `05 — Agen AI GoTani` |
| `/profil` | `06 — Profil & Otomasi Agen AI` |
| `/lahan` | `07 — Daftar Lahan Saya` |
| `/lahan/tambah` | `10a — Tambah Lahan Baru` |
| `/notifikasi` | `08 — Notifikasi & Peringatan AI` |
| `/pengaturan` | `09 — Pengaturan Aplikasi` |
| `/bantuan` | `11 — Pusat Bantuan GoTani` |
