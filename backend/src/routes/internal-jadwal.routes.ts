import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";
import { requireInternalKey } from "../middleware/requireInternalKey.js";

const router = Router();

interface InternalJadwalRow {
    id: string;
    tanggal: string;
    aktivitas: string;
    jenis_aktivitas: string;
    prioritas: string;
    sumber: string;
    status_selesai: boolean;
    catatan: string | null;
}

function sendError(
    res: Response,
    status: number,
    code: string,
    message: string
) {
    return res.status(status).json({
        status: "error",
        error: {
            code,
            message,
            detail: null
        }
    });
}

function isValidUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value
    );
}

function getTodayJakarta(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const year = parts.find(p => p.type === "year")?.value;
    const month = parts.find(p => p.type === "month")?.value;
    const day = parts.find(p => p.type === "day")?.value;

    if (!year || !month || !day) {
        throw new Error("Gagal membaca tanggal Jakarta.");
    }

    return `${year}-${month}-${day}`;
}

// ============================================
// GET /internal/v1/lahan/:lahan_id/jadwal
// Mengambil jadwal mendatang belum selesai untuk AI Agent.
// Wajib menggunakan X-Internal-Key + JWT pengguna (RLS).
// ============================================

router.get(
    "/lahan/:lahan_id/jadwal",
    requireInternalKey,
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.params.lahan_id;
        const rawLimit = req.query.limit;

        if (typeof rawLahanId !== "string" || !isValidUuid(rawLahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        const limit =
            typeof rawLimit === "string" && /^\d+$/.test(rawLimit)
                ? Math.min(20, Math.max(1, Number(rawLimit)))
                : 15;

        try {
            const { data: lahan, error: lahanError } = await supabase
                .from("lahan")
                .select("id, archived_at")
                .eq("id", rawLahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "[INTERNAL JADWAL] Gagal memeriksa lahan:",
                    lahanError.message
                );
                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal memeriksa data lahan."
                );
            }

            if (!lahan) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            if (lahan.archived_at !== null) {
                return sendError(
                    res,
                    410,
                    "LAHAN_ARCHIVED",
                    "Lahan sudah diarsipkan."
                );
            }

            const today = getTodayJakarta();

            const { data: jadwalRows, error: jadwalError } = await supabase
                .from("jadwal")
                .select(
                    "id, tanggal, aktivitas, jenis_aktivitas, prioritas, sumber, status_selesai, catatan"
                )
                .eq("user_id", userId)
                .eq("lahan_id", rawLahanId)
                .eq("status_selesai", false)
                .gte("tanggal", today)
                .order("tanggal", { ascending: true })
                .limit(limit);

            if (jadwalError) {
                console.error(
                    "[INTERNAL JADWAL] Gagal mengambil jadwal:",
                    jadwalError.message
                );
                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil daftar jadwal lahan."
                );
            }

            const rows = (jadwalRows ?? []) as unknown as InternalJadwalRow[];

            return res.status(200).json({
                status: "success",
                data: {
                    tanggal_hari_ini: today,
                    jadwal: rows.map(row => ({
                        jadwal_id: row.id,
                        tanggal: row.tanggal,
                        aktivitas: row.aktivitas,
                        jenis_aktivitas: row.jenis_aktivitas,
                        prioritas: row.prioritas,
                        sumber: row.sumber,
                        catatan: row.catatan
                    }))
                }
            });
        } catch (error) {
            console.error(
                "[INTERNAL JADWAL] Kesalahan:",
                error instanceof Error ? error.message : "Unknown error"
            );
            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan saat mengambil jadwal lahan."
            );
        }
    }
);

export default router;
