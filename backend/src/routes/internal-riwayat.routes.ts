import { Router, type Request, type Response } from "express";

import { requireAuth, type AuthenticatedRequest } from "../middleware/requireAuth.js";
import { requireInternalKey } from "../middleware/requireInternalKey.js";

const router = Router();

interface DiagnosaRow {
    id: string;
    nama_opt: string;
    opt_id: string;
    tingkat_keyakinan: number | string;
    status_penanganan: string;
    created_at: string;
}

interface AktivitasRow {
    id: string;
    tanggal: string;
    jenis_aktivitas: string;
    judul: string;
    detail: string | null;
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
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(value);
}

function getJakartaDate(timestamp: string): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date(timestamp));

    const year = parts.find(p => p.type === "year")?.value;
    const month = parts.find(p => p.type === "month")?.value;
    const day = parts.find(p => p.type === "day")?.value;

    if (!year || !month || !day) {
        throw new Error("Gagal mengonversi tanggal riwayat.");
    }

    return `${year}-${month}-${day}`;
}

// ============================================
// GET /internal/v1/lahan/:lahan_id/riwayat
// Riwayat singkat untuk AI Agent.
// ============================================

router.get(
    "/lahan/:lahan_id/riwayat",
    requireInternalKey,
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.params.lahan_id;
        const rawLimit = req.query.limit;

        if (
            typeof rawLahanId !== "string" ||
            !isValidUuid(rawLahanId)
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        const lahanId = rawLahanId;

        if (
            rawLimit !== undefined &&
            typeof rawLimit !== "string"
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Parameter limit tidak valid."
            );
        }

        const limit = rawLimit === undefined ? 5 : Number(rawLimit);

        // Maksimal 20 data agar konteks AI tetap terkontrol.
        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 20
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Limit harus berupa bilangan bulat antara 1 sampai 20."
            );
        }

        try {
            // Pastikan lahan benar-benar milik pengguna.
            const { data: lahan, error: lahanError } = await supabase
                .from("lahan")
                .select("id, archived_at")
                .eq("id", lahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "Gagal memeriksa kepemilikan lahan:",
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
                    "Data lahan sudah diarsipkan."
                );
            }

            // Ambil riwayat diagnosis dan aktivitas secara paralel.
            const [diagnosaResult, aktivitasResult] = await Promise.all([
                supabase
                    .from("diagnosa")
                    .select(
                        "id, nama_opt, opt_id, tingkat_keyakinan, status_penanganan, created_at"
                    )
                    .eq("user_id", userId)
                    .eq("lahan_id", lahanId)
                    .order("created_at", { ascending: false })
                    .limit(limit),

                supabase
                    .from("log_aktivitas")
                    .select(
                        "id, tanggal, jenis_aktivitas, judul, detail, catatan"
                    )
                    .eq("user_id", userId)
                    .eq("lahan_id", lahanId)
                    .order("tanggal", { ascending: false })
                    .limit(limit)
            ]);

            if (diagnosaResult.error || aktivitasResult.error) {
                console.error(
                    "Gagal mengambil riwayat internal:",
                    diagnosaResult.error?.message,
                    aktivitasResult.error?.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil riwayat lahan."
                );
            }

            const diagnosaRows = (
                (diagnosaResult.data ?? []) as unknown as DiagnosaRow[]
            );

            const aktivitasRows = (
                (aktivitasResult.data ?? []) as unknown as AktivitasRow[]
            );

            const riwayatDiagnosa = diagnosaRows.map(item => ({
                diagnosa_id: item.id,
                tanggal: getJakartaDate(item.created_at),
                nama_opt: item.nama_opt,
                opt_id: item.opt_id,
                tingkat_keyakinan: Number(item.tingkat_keyakinan),
                status_penanganan: item.status_penanganan
            }));

            const aktivitasTerakhir = aktivitasRows.map(item => ({
                log_id: item.id,
                tanggal: item.tanggal,
                jenis_aktivitas: item.jenis_aktivitas,
                judul: item.judul,
                detail: item.detail,
                catatan: item.catatan
            }));

            return res.status(200).json({
                status: "success",
                data: {
                    riwayat_diagnosa: riwayatDiagnosa,
                    aktivitas_terakhir: aktivitasTerakhir
                }
            });

        } catch (error) {
            console.error(
                "Kesalahan GET internal riwayat:",
                error
            );

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan pada server."
            );
        }
    }
);

export default router;