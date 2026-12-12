# Pengaturan GitHub (dikerjakan Project Lead)

## 1. Branch
- `main`: kode stabil untuk demo/rilis.
- `dev`: tempat semua PR fitur digabung. Jadikan `dev` sebagai default branch: Settings > Branches > Default branch.

## 2. Proteksi branch
Settings > Branches (atau Rules > Rulesets) > tambah aturan untuk `main` dan `dev`:
- Require a pull request before merging
- Require approvals: 1
- Do not allow bypassing the above settings
- (Opsional) Require status checks, jika sudah ada GitHub Actions

Catatan: tanpa langkah ini, aturan "dilarang push langsung ke `main`" di README hanya imbauan.

## 3. Kolaborator
Settings > Collaborators: undang semua anggota dengan peran Write.

## 4. Info repo
Di halaman utama repo, klik ikon gear di kolom About: isi deskripsi dan topik (misalnya `padi`, `pertanian`, `ai-agent`, `gemini`, `supabase`).

## 5. Papan tugas
Tab Projects > New project (Board). Kolom: Backlog, Sedang dikerjakan, Review, Selesai. Buat satu issue per tugas dengan penanggung jawab dan milestone mingguan.

## 6. Rahasia
- Jangan commit `.env`. Hanya `.env.example`.
- Jika kunci API tidak sengaja ter-commit, anggap bocor: cabut dan buat kunci baru.
- Untuk CI, simpan di Settings > Secrets and variables > Actions.

## 7. Alur kerja harian
1. `git checkout dev && git pull`
2. `git checkout -b feat/nama-fitur`
3. Commit kecil dengan pesan jelas, misalnya `feat(backend): endpoint diagnosa`
4. Push dan buka PR ke `dev`
5. Project Lead me-review dan merge
