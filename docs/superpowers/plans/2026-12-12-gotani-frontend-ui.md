# GoTani Frontend UI/UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete responsive Next.js UI/UX for all 16 GoTani Figma screens in `frontend/` with full navigation and local UI interactivity (no backend/API/Supabase integration).

**Architecture:** Next.js App Router (TypeScript + Tailwind CSS) inside `frontend/` running on port `5173`. Screens are split into two route groups: `(auth)` for Onboarding, Login, and Register without app chrome, and `(app)` wrapped in a responsive `AppShell` that renders the Figma-faithful `BottomNav` on mobile (`< 1024px`) and switches to a fixed left `Sidebar` with multi-column grids on desktop (`>= 1024px`).

**Tech Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, `next/font/google` (`Plus Jakarta Sans`), `lucide-react`, Figma MCP (`get_design_context` with `skillNames: "figma-design-to-code"`).

**Spec:** `docs/superpowers/specs/2026-12-12-gotani-frontend-ui-design.md`

## Global Constraints
- All code lives strictly under `D:\Lomba GDGoC\goTani\frontend\`; do not modify `backend/`, `ai-agent/`, or `docs/contracts/`.
- Pure UI/UX only: no backend HTTP calls, no Supabase client/auth, no `.env` secrets committed.
- Dev server script runs on port `5173` (`next dev -p 5173`).
- Font is `Plus Jakarta Sans` and palette uses exact GoTani tokens: `#143D22`, `#1E6B38`, `#2E9E53`, `#E6F4EA`, `#D97706`, `#0284C7`, `#DC2626`, `#F6F8F4`.
- Every screen MUST be inspected via Figma MCP `get_design_context` (with `skillNames: "figma-design-to-code"` and screenshot enabled) before coding, and all static Figma assets must be stored locally under `frontend/public/assets/` with zero temporary Figma URLs left in code.
- Responsive behavior: mobile (`< 1024px`) matches Figma `402×874` with bottom nav; desktop (`>= 1024px`) uses left sidebar + multi-column grids.
- Work on branch `feat/fe-ui` with Conventional Commits (`feat(frontend): ...`).

## Review Focus
- **Desktop viewport stretch:** Cards/forms must not stretch awkwardly full-width on 1440px screens; use `max-w-6xl` grids for dashboards and `max-w-xl` / `max-w-2xl` centered containers for forms and chat.
- **Mobile bottom nav overlap:** Every `(app)` page must include bottom padding (`pb-24 lg:pb-8`) so scrollable content is never obscured by the fixed mobile `BottomNav`.
- **Broken or expired Figma asset URLs:** Verify zero `figma.com` or `s3.amazonaws.com` temporary URLs exist in `frontend/src/`.
- **Dead links / missing routes:** Every clickable button, card, and nav item across all 16 screens must navigate to a valid Next.js route or trigger a visible local state/toast change.
- **Build & TypeScript hygiene:** `npm run build` and `npx tsc --noEmit` must pass cleanly in `frontend/`.

---

## File Structure Overview

```text
frontend/
├── package.json                          # Next.js, React, Tailwind, lucide-react; dev on port 5173
├── next.config.ts
├── tsconfig.json
├── public/assets/                        # Downloaded local Figma SVGs/images
└── src/
    ├── app/
    │   ├── layout.tsx                    # Root layout: Plus Jakarta Sans, metadata, ToastProvider
    │   ├── globals.css                   # GoTani @theme color tokens & base styles
    │   ├── (auth)/
    │   │   ├── layout.tsx                # Centered auth wrapper (full-screen mobile, card desktop)
    │   │   ├── page.tsx                  # 00a — Onboarding (/)
    │   │   ├── login/page.tsx            # 00b — Masuk Akun Petani (/login)
    │   │   └── register/page.tsx         # 00c — Daftar Akun & Lahan (/register)
    │   └── (app)/
    │       ├── layout.tsx                # Wraps children with responsive AppShell
    │       ├── beranda/page.tsx          # 01 — Beranda Smart Farming
    │       ├── scan/page.tsx             # 02 & 02b — Scan Penyakit AI (+ Flash toggle)
    │       ├── analisis/page.tsx         # 03 — Analisis Lahan AI
    │       ├── jadwal/page.tsx           # 04 — Jadwal & Agen AI
    │       ├── jadwal/tambah/page.tsx    # 10b — Tambah Jadwal Perawatan
    │       ├── asisten/page.tsx          # 05 — Agen AI GoTani
    │       ├── profil/page.tsx           # 06 — Profil & Otomasi Agen AI
    │       ├── lahan/page.tsx            # 07 — Daftar Lahan Saya
    │       ├── lahan/tambah/page.tsx     # 10a — Tambah Lahan Baru
    │       ├── notifikasi/page.tsx       # 08 — Notifikasi & Peringatan AI
    │       ├── pengaturan/page.tsx       # 09 — Pengaturan Aplikasi
    │       └── bantuan/page.tsx          # 11 — Pusat Bantuan GoTani
    └── components/
        ├── AppShell.tsx                  # Responsive shell: Sidebar (lg+) + BottomNav (<lg)
        ├── BottomNav.tsx                 # Mobile bottom navigation matching Figma
        ├── Sidebar.tsx                   # Desktop left navigation sidebar
        ├── BrandLogo.tsx                 # GoTani logo mark & wordmark matching Figma screens
        ├── PageHeader.tsx                # Consistent mobile/desktop page header with back button
        └── ToastProvider.tsx             # Lightweight local toast feedback for interactive buttons
```

---

### Task 1: Project Scaffold, Design Tokens & Responsive `AppShell`

**Files:**
- Create: `frontend/package.json`, `frontend/next.config.ts`, `frontend/tsconfig.json`, `frontend/postcss.config.mjs`
- Create: `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`
- Create: `frontend/src/components/BrandLogo.tsx`, `frontend/src/components/ToastProvider.tsx`, `frontend/src/components/BottomNav.tsx`, `frontend/src/components/Sidebar.tsx`, `frontend/src/components/AppShell.tsx`, `frontend/src/components/PageHeader.tsx`
- Create: `frontend/src/app/(app)/layout.tsx`, `frontend/src/app/(auth)/layout.tsx`

**Interfaces:**
- Produces:
  - `BrandLogo({ variant?: "light" | "dark" | "icon", size?: "sm" | "md" | "lg" })`
  - `useToast(): { showToast: (message: string) => void }`
  - `AppShell({ children: React.ReactNode })`
  - `PageHeader({ title: string, subtitle?: string, backHref?: string, rightSlot?: React.ReactNode })`

- [ ] **Step 1: Initialize Next.js (App Router, TypeScript, Tailwind CSS) in `frontend/` and install `lucide-react`**
  Configure `"dev": "next dev -p 5173"` in `frontend/package.json`.
- [ ] **Step 2: Configure `Plus Jakarta Sans` in `frontend/src/app/layout.tsx` and GoTani color tokens in `frontend/src/app/globals.css`**
  Define tokens `#143D22`, `#1E6B38`, `#2E9E53`, `#E6F4EA`, `#D97706`, `#0284C7`, `#DC2626`, `#F6F8F4`.
- [ ] **Step 3: Inspect Figma `2:2` (Beranda) & `8:2` (Onboarding) via `get_design_context` (`skillNames: "figma-design-to-code"`) to extract exact BottomNav items and embedded `BrandLogo` mark**
  Download any referenced static SVG/image assets into `frontend/public/assets/`.
- [ ] **Step 4: Implement `BrandLogo`, `ToastProvider`, `BottomNav`, `Sidebar`, `AppShell`, `PageHeader`, and both route-group layouts**
  Ensure `AppShell` uses `pb-24 lg:pb-8` on `<main>` so mobile content never hides behind `BottomNav`.
- [ ] **Step 5: Verify build**
  Run: `cd "D:\Lomba GDGoC\goTani\frontend"; npx tsc --noEmit`
  Expected: 0 TypeScript errors.
- [ ] **Step 6: Commit**
  `git add frontend/ && git commit -m "feat(frontend): scaffold Next.js app, GoTani design tokens, and responsive AppShell"`

---

### Task 2: Auth & Onboarding Screens (`00a`, `00b`, `00c`)

**Files:**
- Create: `frontend/src/app/(auth)/page.tsx` (`00a — Onboarding`, node `8:2`)
- Create: `frontend/src/app/(auth)/login/page.tsx` (`00b — Masuk Akun Petani`, node `8:58`)
- Create: `frontend/src/app/(auth)/register/page.tsx` (`00c — Daftar Akun & Lahan`, node `50:2`)

**Interfaces:**
- Consumes: `BrandLogo`, `useToast` from Task 1.
- Produces: Entry routes `/`, `/login`, `/register` navigating into `/beranda`.

- [ ] **Step 1: Fetch Figma design context & screenshots for `8:2`, `8:58`, `50:2`**
  Call `get_design_context` (`skillNames: "figma-design-to-code"`) for all three nodes and save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/` (`00a Onboarding`)**
  Match Figma layout/copy, include primary CTA to `/login` or `/register` and quick "Lewati / Masuk Demo" button to `/beranda`. Responsive centered card on desktop.
- [ ] **Step 3: Implement `/login` (`00b Masuk`) and `/register` (`00c Daftar Akun & Lahan`)**
  Interactive local form state (show/hide password, controlled inputs); submitting navigates to `/beranda` with toast confirmation.
- [ ] **Step 4: Verify TypeScript & build**
  Run: `npx tsc --noEmit`
  Expected: 0 errors.
- [ ] **Step 5: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Onboarding, Login, and Register screens"`

---

### Task 3: Beranda Smart Farming (`01`)

**Files:**
- Create: `frontend/src/app/(app)/beranda/page.tsx` (`01 — Beranda Smart Farming`, node `2:2`)

**Interfaces:**
- Consumes: `AppShell`, `BrandLogo`, `useToast` from Task 1.
- Produces: Main dashboard route `/beranda` linking to `/scan`, `/analisis`, `/jadwal`, `/asisten`, `/notifikasi`, `/lahan`.

- [ ] **Step 1: Fetch Figma design context & screenshot for `2:2` (if not already cached from Task 1)**
  Save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/beranda`**
  Reproduce Figma's header, land summary card, weather/BMKG card, AI agent status/alert banner, and upcoming schedule preview. On `lg+`, arrange cards into a clean 2-column grid inside `max-w-6xl`. Wire every card/button to its target route (`/notifikasi`, `/scan`, `/analisis`, `/jadwal`, `/asisten`, `/lahan`).
- [ ] **Step 3: Verify TypeScript**
  Run: `npx tsc --noEmit`
  Expected: 0 errors.
- [ ] **Step 4: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Beranda Smart Farming dashboard"`

---

### Task 4: Scan Penyakit AI (`02`, `02b`) & Analisis Lahan AI (`03`)

**Files:**
- Create: `frontend/src/app/(app)/scan/page.tsx` (`02` node `4:2` & `02b` node `76:230`)
- Create: `frontend/src/app/(app)/analisis/page.tsx` (`03` node `5:2`)

**Interfaces:**
- Consumes: `AppShell`, `PageHeader`, `useToast` from Task 1.
- Produces: `/scan` (with interactive Flash toggle between `02` and `02b`) and `/analisis`.

- [ ] **Step 1: Fetch Figma design context & screenshots for `4:2`, `76:230`, `5:2`**
  Save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/scan`**
  Build camera viewfinder UI matching `4:2` with local `flashOn` state that toggles cleanly to the `76:230` Flash Aktif visual state; shutter/gallery actions navigate to `/analisis`.
- [ ] **Step 3: Implement `/analisis`**
  Build diagnosis result screen matching `5:2` (disease badge, confidence meter, weather impact, PHT recommendations, disclaimer, and interactive local "Terima Jadwal" approval button with toast feedback). Responsive 2-column layout on desktop.
- [ ] **Step 4: Verify TypeScript**
  Run: `npx tsc --noEmit`
  Expected: 0 errors.
- [ ] **Step 5: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Scan Penyakit AI (with flash toggle) and Analisis Lahan AI"`

---

### Task 5: Jadwal & Agen AI (`04`, `10b`) & Agen AI GoTani Chat (`05`)

**Files:**
- Create: `frontend/src/app/(app)/jadwal/page.tsx` (`04`, node `6:2`)
- Create: `frontend/src/app/(app)/jadwal/tambah/page.tsx` (`10b`, node `76:173`)
- Create: `frontend/src/app/(app)/asisten/page.tsx` (`05`, node `32:8`)

**Interfaces:**
- Consumes: `AppShell`, `PageHeader`, `useToast` from Task 1.
- Produces: `/jadwal`, `/jadwal/tambah`, `/asisten`.

- [ ] **Step 1: Fetch Figma design context & screenshots for `6:2`, `76:173`, `32:8`**
  Save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/jadwal` and `/jadwal/tambah`**
  `/jadwal`: interactive filter tabs, local task completion checkboxes, AI suggestion approval/reject card, FAB/button to `/jadwal/tambah`.
  `/jadwal/tambah`: interactive controlled form matching `76:173`, submitting returns to `/jadwal` with toast confirmation.
- [ ] **Step 3: Implement `/asisten`**
  Match `32:8` chat layout with quick-prompt chips, local message composer (appends user bubble to local state), and interactive AI action approval button ("Terima Jadwal"). Centered `max-w-3xl` chat container on desktop.
- [ ] **Step 4: Verify TypeScript**
  Run: `npx tsc --noEmit`
  Expected: 0 errors.
- [ ] **Step 5: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Jadwal, Tambah Jadwal, and Agen AI GoTani chat"`

---

### Task 6: Profil (`06`), Daftar Lahan (`07`) & Tambah Lahan (`10a`)

**Files:**
- Create: `frontend/src/app/(app)/profil/page.tsx` (`06`, node `32:78`)
- Create: `frontend/src/app/(app)/lahan/page.tsx` (`07`, node `50:63`)
- Create: `frontend/src/app/(app)/lahan/tambah/page.tsx` (`10a`, node `76:110`)

**Interfaces:**
- Consumes: `AppShell`, `PageHeader`, `useToast` from Task 1.
- Produces: `/profil`, `/lahan`, `/lahan/tambah`.

- [ ] **Step 1: Fetch Figma design context & screenshots for `32:78`, `50:63`, `76:110`**
  Save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/profil`**
  Match `32:78`: farmer profile header, interactive local AI automation toggle switches, and navigation rows to `/lahan`, `/notifikasi`, `/pengaturan`, `/bantuan`, and `/login` (Keluar).
- [ ] **Step 3: Implement `/lahan` and `/lahan/tambah`**
  `/lahan`: interactive local active-land selection cards + button to `/lahan/tambah`.
  `/lahan/tambah`: interactive controlled form matching `76:110`, submitting returns to `/lahan` with toast confirmation.
- [ ] **Step 4: Verify TypeScript**
  Run: `npx tsc --noEmit`
  Expected: 0 errors.
- [ ] **Step 5: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Profil, Daftar Lahan, and Tambah Lahan screens"`

---

### Task 7: Notifikasi (`08`), Pengaturan (`09`), Bantuan (`11`) & Final Verification

**Files:**
- Create: `frontend/src/app/(app)/notifikasi/page.tsx` (`08`, node `50:145`)
- Create: `frontend/src/app/(app)/pengaturan/page.tsx` (`09`, node `76:2`)
- Create: `frontend/src/app/(app)/bantuan/page.tsx` (`11`, node `76:70`)
- Create: `frontend/README.md` (how to run locally on port `5173` + Figma link)

**Interfaces:**
- Consumes: `AppShell`, `PageHeader`, `useToast` from Task 1.
- Produces: Complete 16-screen verified frontend application.

- [ ] **Step 1: Fetch Figma design context & screenshots for `50:145`, `76:2`, `76:70`**
  Save any static assets locally in `frontend/public/assets/`.
- [ ] **Step 2: Implement `/notifikasi`, `/pengaturan`, and `/bantuan`**
  `/notifikasi`: filter tabs & local "Tandai semua dibaca" action.
  `/pengaturan`: interactive local switches/selectors matching `76:2`.
  `/bantuan`: interactive FAQ accordion & support cards matching `76:70`.
- [ ] **Step 3: Audit assets, routes & build**
  Verify zero temporary Figma URLs remain in `frontend/src/`.
  Run: `cd "D:\Lomba GDGoC\goTani\frontend"; npx tsc --noEmit; npm run build`
  Expected: TypeScript check and Next.js production build both exit 0 with all 15 routes compiled.
- [ ] **Step 4: Commit**
  `git add frontend/ && git commit -m "feat(frontend): implement Notifikasi, Pengaturan, Bantuan, and frontend README"`
