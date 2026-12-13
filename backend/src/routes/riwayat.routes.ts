import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

const router = Router();

const JENIS_AKTIVITAS = [
    "tanam",
    "pemupukan",
    "penyemprotan",
    "pengairan",
    "penyiangan",
    "pemantauan",
    "panen",
    "lainnya"
] as const;

interface DiagnosaRow {
    id: string;
    image_path: string;
    nama_opt: string;
    opt_id: string;
    tingkat_keyakinan: number | string;
    status_penanganan: string;
    created_at: string;
}

interface LogRow {
    id: string;
    tanggal: string;
    jenis_aktivitas: string;
    judul: string;
    detail: string | null;
    catatan: string | null;
    created_at: string;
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

function isValidDate(value: unknown): value is string {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return false;
    }

    const date = new Date(`${value}T00:00:00.000Z`);

    return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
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

function isJenisAktivitas(value: unknown): value is string {
    return (
        typeof value === "string" &&
        (JENIS_AKTIVITAS as readonly string[]).includes(value)
    );
}

// ============================================
// POST /api/v1/log
// Menyimpan catatan aktivitas petani.
// Jika jadwal_id dikirim, jadwal otomatis selesai.
// ============================================

router.post(
    "/log",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        try {
            const body: unknown = req.body;

            if (
                !body ||
                typeof body !== "object" ||
                Array.isArray(body)
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Data catatan belum lengkap."
                );
            }

            const input = body as Record<string, unknown>;

            const allowedFields = [
                "lahan_id",
                "tanggal",
                "jenis_aktivitas",
                "judul",
                "detail",
                "catatan",
                "jadwal_id"
            ];

            const keys = Object.keys(input);

            if (
                keys.length === 0 ||
                keys.some(key => !allowedFields.includes(key))
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Data catatan mengandung field yang tidak diizinkan."
                );
            }

            const {
                lahan_id,
                tanggal,
                jenis_aktivitas,
                judul
            } = input;

            if (
                typeof lahan_id !== "string" ||
                !isValidUuid(lahan_id)
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "ID lahan tidak valid."
                );
            }

            if (!isValidDate(tanggal)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Tanggal aktivitas tidak valid."
                );
            }

            if (!isJenisAktivitas(jenis_aktivitas)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Jenis aktivitas tidak valid."
                );
            }

            if (
                typeof judul !== "string" ||
                !judul.trim()
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Judul aktivitas wajib diisi."
                );
            }

            const detail = input.detail ?? null;
            const catatan = input.catatan ?? null;
            const jadwalId = input.jadwal_id ?? null;

            if (
                (detail !== null && typeof detail !== "string") ||
                (catatan !== null && typeof catatan !== "string")
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Detail dan catatan harus berupa teks atau null."
                );
            }

            if (
                jadwalId !== null &&
                (
                    typeof jadwalId !== "string" ||
                    !isValidUuid(jadwalId)
                )
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "ID jadwal tidak valid."
                );
            }

            // Pastikan lahan milik pengguna dan belum diarsipkan.
            const { data: lahan, error: lahanError } = await supabase
                .from("lahan")
                .select("id, archived_at")
                .eq("id", lahan_id)
                .eq("user_id", userId)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "Gagal memeriksa lahan:",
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

            // Jika jadwal dikirim, periksa kepemilikannya.
            let previousSchedule: {
                status_selesai: boolean;
                completed_at: string | null;
            } | null = null;

            if (jadwalId !== null) {
                const { data: schedule, error: scheduleError } =
                    await supabase
                        .from("jadwal")
                        .select("id, status_selesai, completed_at")
                        .eq("id", jadwalId)
                        .eq("user_id", userId)
                        .eq("lahan_id", lahan_id)
                        .maybeSingle();

                if (scheduleError) {
                    console.error(
                        "Gagal memeriksa jadwal:",
                        scheduleError.message
                    );

                    return sendError(
                        res,
                        500,
                        "INTERNAL_ERROR",
                        "Gagal memeriksa jadwal."
                    );
                }

                if (!schedule) {
                    return sendError(
                        res,
                        404,
                        "JADWAL_NOT_FOUND",
                        "Jadwal tidak ditemukan."
                    );
                }

                previousSchedule = {
                    status_selesai: schedule.status_selesai,
                    completed_at: schedule.completed_at
                };

                // Tandai jadwal selesai.
                const { data: updatedSchedule, error: updateError } =
                    await supabase
                        .from("jadwal")
                        .update({
                            status_selesai: true,
                            completed_at: new Date().toISOString()
                        })
                        .eq("id", jadwalId)
                        .eq("user_id", userId)
                        .eq("lahan_id", lahan_id)
                        .select("id")
                        .maybeSingle();

                if (updateError || !updatedSchedule) {
                    console.error(
                        "Gagal menyelesaikan jadwal:",
                        updateError?.message
                    );

                    return sendError(
                        res,
                        500,
                        "INTERNAL_ERROR",
                        "Gagal menyelesaikan jadwal."
                    );
                }
            }

            // Simpan catatan aktivitas.
            const { data: log, error: logError } = await supabase
                .from("log_aktivitas")
                .insert({
                    user_id: userId,
                    lahan_id,
                    tanggal,
                    jenis_aktivitas,
                    judul: judul.trim(),
                    detail,
                    catatan,
                    jadwal_id: jadwalId
                })
                .select("id")
                .single();

            if (logError) {
                console.error(
                    "Gagal menyimpan log aktivitas:",
                    logError.message
                );

                // Kembalikan status jadwal sebelumnya jika log gagal.
                if (jadwalId && previousSchedule) {
                    const { error: rollbackError } = await supabase
                        .from("jadwal")
                        .update({
                            status_selesai: previousSchedule.status_selesai,
                            completed_at: previousSchedule.completed_at
                        })
                        .eq("id", jadwalId)
                        .eq("user_id", userId)
                        .eq("lahan_id", lahan_id);

                    if (rollbackError) {
                        console.error(
                            "Gagal mengembalikan status jadwal:",
                            rollbackError.message
                        );
                    }
                }

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal menyimpan catatan aktivitas."
                );
            }

            return res.status(201).json({
                status: "success",
                data: {
                    log_id: log.id
                }
            });

        } catch (error) {
            console.error("Kesalahan POST log:", error);

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan pada server."
            );
        }
    }
);

// ============================================
// GET /api/v1/riwayat
// Mengambil riwayat diagnosis dan aktivitas.
// ============================================

router.get(
    "/riwayat",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.query.lahan_id;
        const rawLimit = req.query.limit;

        if (
            (rawLahanId !== undefined &&
                typeof rawLahanId !== "string") ||
            (rawLimit !== undefined &&
                typeof rawLimit !== "string")
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Parameter riwayat tidak valid."
            );
        }

        const lahanId = typeof rawLahanId === "string"
            ? rawLahanId.trim()
            : "";

        const limit = rawLimit === undefined
            ? 20
            : Number(rawLimit);

        if (lahanId && !isValidUuid(lahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            limit > 100
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Limit harus berupa bilangan bulat antara 1 sampai 100."
            );
        }

        try {
            // Ambil riwayat diagnosis milik pengguna.
            let diagnosaQuery = supabase
                .from("diagnosa")
                .select(
                    "id, image_path, nama_opt, opt_id, tingkat_keyakinan, status_penanganan, created_at"
                )
                .eq("user_id", userId)
                .order("created_at", { ascending: false })
                .limit(limit);

            // Ambil catatan aktivitas milik pengguna.
            let logQuery = supabase
                .from("log_aktivitas")
                .select(
                    "id, tanggal, jenis_aktivitas, judul, detail, catatan, created_at"
                )
                .eq("user_id", userId)
                .order("tanggal", { ascending: false })
                .limit(limit);

            if (lahanId) {
                diagnosaQuery = diagnosaQuery.eq("lahan_id", lahanId);
                logQuery = logQuery.eq("lahan_id", lahanId);
            }

            const [
                { data: diagnosaData, error: diagnosaError },
                { data: logData, error: logError }
            ] = await Promise.all([
                diagnosaQuery,
                logQuery
            ]);

            if (diagnosaError || logError) {
                console.error(
                    "Gagal mengambil riwayat:",
                    diagnosaError?.message,
                    logError?.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil riwayat."
                );
            }

            const diagnosa = (
                (diagnosaData ?? []) as unknown as DiagnosaRow[]
            );

            const logs = (
                (logData ?? []) as unknown as LogRow[]
            );

            // Buat signed URL untuk gambar diagnosis.
            const riwayatDiagnosa = await Promise.all(
                diagnosa.map(async item => {
                    let thumbnailUrl: string | null = null;

                    const imagePath = item.image_path;

                    // Pastikan file berada di folder pengguna sendiri.
                    const pathIsOwned =
                        imagePath.startsWith(`${userId}/`) &&
                        !imagePath.split("/").some(
                            segment => segment === ".." || segment === ""
                        );

                    if (pathIsOwned) {
                        const { data: signedData, error: signedError } =
                            await supabase.storage
                                .from("padi")
                                .createSignedUrl(imagePath, 3600);

                        if (signedError) {
                            console.error(
                                "Gagal membuat signed URL:",
                                signedError.message
                            );
                        } else {
                            thumbnailUrl = signedData.signedUrl;
                        }
                    }

                    return {
                        diagnosa_id: item.id,
                        tanggal: getJakartaDate(item.created_at),
                        nama_opt: item.nama_opt,
                        opt_id: item.opt_id,
                        tingkat_keyakinan: Number(
                            item.tingkat_keyakinan
                        ),
                        thumbnail_url: thumbnailUrl,
                        status_penanganan: item.status_penanganan
                    };
                })
            );

            const catatanPupukAktivitas = logs.map(item => ({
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
                    catatan_pupuk_aktivitas: catatanPupukAktivitas
                }
            });

        } catch (error) {
            console.error("Kesalahan GET riwayat:", error);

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