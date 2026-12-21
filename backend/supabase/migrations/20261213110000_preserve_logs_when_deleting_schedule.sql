-- ==========================================
-- goTani - Preserve Activity Logs
-- Saat jadwal dihapus, riwayat tetap tersimpan.
-- ==========================================

-- Hapus foreign key lama.
ALTER TABLE public.log_aktivitas
DROP CONSTRAINT IF EXISTS log_aktivitas_jadwal_lahan_fk;

-- Jadikan jadwal_id NULL saat jadwal dihapus.
-- user_id dan lahan_id tetap dipertahankan.
ALTER TABLE public.log_aktivitas
ADD CONSTRAINT log_aktivitas_jadwal_lahan_fk
FOREIGN KEY (jadwal_id, user_id, lahan_id)
REFERENCES public.jadwal (id, user_id, lahan_id)
ON DELETE SET NULL (jadwal_id);