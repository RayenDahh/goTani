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

const SUMBER_JADWAL = [
    "fase_tanam",
    "diagnosa_ai",
    "asisten_chat",
    "manual"
] as const;

const PRIORITAS = [
    "rendah",
    "sedang",
    "tinggi"
] as const;

interface JadwalRow {
    id: string;
    lahan_id: string;
    tanggal: string;
    aktivitas: string;
    jenis_aktivitas: string;
    sumber: string;
    prioritas: string;
    status_selesai: boolean;
    catatan: string | null;
    diagnosa_id: string | null;
    completed_at: string | null;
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

function mapJadwal(row: JadwalRow) {
    return {
        jadwal_id: row.id,
        lahan_id: row.lahan_id,
        tanggal: row.tanggal,
        aktivitas: row.aktivitas,
        jenis_aktivitas: row.jenis_aktivitas,
        sumber: row.sumber,
        prioritas: row.prioritas,
        status_selesai: row.status_selesai,
        catatan: row.catatan,
        diagnosa_id: row.diagnosa_id
    };
}

const JADWAL_COLUMNS = [
    "id",
    "lahan_id",
    "tanggal",
    "aktivitas",
    "jenis_aktivitas",
    "sumber",
    "prioritas",
    "status_selesai",
    "catatan",
    "diagnosa_id",
    "completed_at"
].join(", ");

const isEnumValue = (
    value: unknown,
    values: readonly string[]
): value is string =>
    typeof value === "string" && values.includes(value);

// ============================================
// GET /api/v1/jadwal
// Daftar jadwal milik pengguna.
// ============================================

router.get(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const query = req.query;

        const lahanRaw = query.lahan_id;
        const dariRaw = query.dari;
        const sampaiRaw = query.sampai;
        const statusRaw = query.status;

        if (
            (lahanRaw !== undefined && typeof lahanRaw !== "string") ||
            (dariRaw !== undefined && typeof dariRaw !== "string") ||
            (sampaiRaw !== undefined && typeof sampaiRaw !== "string") ||
            (statusRaw !== undefined && typeof statusRaw !== "string")
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Parameter filter jadwal tidak valid."
            );
        }

        const lahanId = typeof lahanRaw === "string"
            ? lahanRaw.trim()
            : "";

        const dari = typeof dariRaw === "string"
            ? dariRaw.trim()
            : "";

        const sampai = typeof sampaiRaw === "string"
            ? sampaiRaw.trim()
            : "";

        const status = typeof statusRaw === "string" && statusRaw
            ? statusRaw
            : "semua";

        if (lahanId && !isValidUuid(lahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        if (dari && !isValidDate(dari)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Format tanggal dari tidak valid."
            );
        }

        if (sampai && !isValidDate(sampai)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Format tanggal sampai tidak valid."
            );
        }

        if (dari && sampai && dari > sampai) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Tanggal dari tidak boleh melebihi tanggal sampai."
            );
        }

        if (!["semua", "belum", "selesai"].includes(status)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Status jadwal tidak valid."
            );
        }

        try {
            let request = supabase
                .from("jadwal")
                .select(JADWAL_COLUMNS)
                .eq("user_id", userId)
                .order("tanggal", { ascending: true });

            if (lahanId) {
                request = request.eq("lahan_id", lahanId);
            }

            if (dari) {
                request = request.gte("tanggal", dari);
            }

            if (sampai) {
                request = request.lte("tanggal", sampai);
            }

            if (status === "belum") {
                request = request.eq("status_selesai", false);
            }

            if (status === "selesai") {
                request = request.eq("status_selesai", true);
            }

            const { data, error } = await request;

            if (error) {
                console.error("Gagal mengambil jadwal:", error.message);

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil daftar jadwal."
                );
            }

            const jadwal = (data ?? []).map(item =>
                mapJadwal(item as unknown as JadwalRow)
            );

            return res.status(200).json({
                status: "success",
                data: {
                    jadwal
                }
            });

        } catch (error) {
            console.error("Kesalahan GET jadwal:", error);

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
// POST /api/v1/jadwal
// Menambahkan jadwal kegiatan.
// ============================================

router.post(
    "/",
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
                    "Data jadwal tidak valid."
                );
            }

            const input = body as Record<string, unknown>;

            const allowedFields = [
                "lahan_id",
                "tanggal",
                "aktivitas",
                "jenis_aktivitas",
                "sumber",
                "prioritas",
                "catatan",
                "diagnosa_id"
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
                    "Data jadwal mengandung field yang tidak diizinkan."
                );
            }

            const {
                lahan_id,
                tanggal,
                aktivitas,
                jenis_aktivitas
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
                    "Tanggal jadwal tidak valid."
                );
            }

            if (
                typeof aktivitas !== "string" ||
                !aktivitas.trim()
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Aktivitas wajib diisi."
                );
            }

            if (!isEnumValue(jenis_aktivitas, JENIS_AKTIVITAS)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Jenis aktivitas tidak valid."
                );
            }

            const sumber = input.sumber ?? "manual";
            const prioritas = input.prioritas ?? "sedang";

            if (!isEnumValue(sumber, SUMBER_JADWAL)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Sumber jadwal tidak valid."
                );
            }

            if (!isEnumValue(prioritas, PRIORITAS)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Prioritas tidak valid."
                );
            }

            const catatan = input.catatan ?? null;

            if (
                catatan !== null &&
                typeof catatan !== "string"
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Catatan harus berupa teks atau null."
                );
            }

            const diagnosaId = input.diagnosa_id ?? null;

            if (
                diagnosaId !== null &&
                (
                    typeof diagnosaId !== "string" ||
                    !isValidUuid(diagnosaId)
                )
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "ID diagnosa tidak valid."
                );
            }

            // Pastikan lahan dimiliki pengguna dan belum diarsipkan.
            const { data: lahan, error: lahanError } = await supabase
                .from("lahan")
                .select("id, archived_at")
                .eq("id", lahan_id)
                .eq("user_id", userId)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "Gagal memeriksa lahan jadwal:",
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

            // Jika diagnosis diberikan, pastikan terkait dengan lahan ini.
            if (diagnosaId !== null) {
                const { data: diagnosa, error: diagnosaError } =
                    await supabase
                        .from("diagnosa")
                        .select("id")
                        .eq("id", diagnosaId)
                        .eq("user_id", userId)
                        .eq("lahan_id", lahan_id)
                        .maybeSingle();

                if (diagnosaError) {
                    console.error(
                        "Gagal memeriksa diagnosa:",
                        diagnosaError.message
                    );

                    return sendError(
                        res,
                        500,
                        "INTERNAL_ERROR",
                        "Gagal memeriksa data diagnosa."
                    );
                }

                if (!diagnosa) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Diagnosa tidak ditemukan atau bukan milik lahan ini."
                    );
                }
            }

            const { data: jadwal, error } = await supabase
                .from("jadwal")
                .insert({
                    user_id: userId,
                    lahan_id,
                    tanggal,
                    aktivitas: aktivitas.trim(),
                    jenis_aktivitas,
                    sumber,
                    prioritas,
                    status_selesai: false,
                    catatan,
                    diagnosa_id: diagnosaId
                })
                .select("id")
                .single();

            if (error) {
                console.error("Gagal menyimpan jadwal:", error.message);

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal menyimpan jadwal."
                );
            }

            return res.status(201).json({
                status: "success",
                data: {
                    jadwal_id: jadwal.id
                }
            });

        } catch (error) {
            console.error("Kesalahan POST jadwal:", error);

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
// PATCH /api/v1/jadwal/:jadwal_id
// Memperbarui jadwal.
// ============================================

router.patch(
    "/:jadwal_id",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawId = req.params.jadwal_id;
        const jadwalId = Array.isArray(rawId) ? rawId[0] : rawId;

        if (!jadwalId || !isValidUuid(jadwalId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID jadwal tidak valid."
            );
        }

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
                    "Data jadwal tidak valid."
                );
            }

            const input = body as Record<string, unknown>;

            const allowedFields = [
                "tanggal",
                "aktivitas",
                "jenis_aktivitas",
                "prioritas",
                "status_selesai",
                "catatan"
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
                    "Data jadwal kosong atau mengandung field yang tidak diizinkan."
                );
            }

            const updates: Record<string, unknown> = {};

            // Null pada field yang wajib diisi berarti tidak diubah.
            if (input.tanggal !== undefined && input.tanggal !== null) {
                if (!isValidDate(input.tanggal)) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Tanggal jadwal tidak valid."
                    );
                }

                updates.tanggal = input.tanggal;
            }

            if (input.aktivitas !== undefined && input.aktivitas !== null) {
                if (
                    typeof input.aktivitas !== "string" ||
                    !input.aktivitas.trim()
                ) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Aktivitas tidak valid."
                    );
                }

                updates.aktivitas = input.aktivitas.trim();
            }

            if (
                input.jenis_aktivitas !== undefined &&
                input.jenis_aktivitas !== null
            ) {
                if (!isEnumValue(input.jenis_aktivitas, JENIS_AKTIVITAS)) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Jenis aktivitas tidak valid."
                    );
                }

                updates.jenis_aktivitas = input.jenis_aktivitas;
            }

            if (input.prioritas !== undefined && input.prioritas !== null) {
                if (!isEnumValue(input.prioritas, PRIORITAS)) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Prioritas tidak valid."
                    );
                }

                updates.prioritas = input.prioritas;
            }

            if (
                input.status_selesai !== undefined &&
                input.status_selesai !== null
            ) {
                if (typeof input.status_selesai !== "boolean") {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Status selesai harus berupa boolean."
                    );
                }

                updates.status_selesai = input.status_selesai;
                updates.completed_at = input.status_selesai
                    ? new Date().toISOString()
                    : null;
            }

            // Catatan boleh diisi teks atau null untuk menghapus catatan.
            if (input.catatan !== undefined) {
                if (
                    input.catatan !== null &&
                    typeof input.catatan !== "string"
                ) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Catatan harus berupa teks atau null."
                    );
                }

                updates.catatan =
                    typeof input.catatan === "string"
                        ? input.catatan.trim() || null
                        : null;
            }

            if (Object.keys(updates).length === 0) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Tidak ada perubahan jadwal yang dikirim."
                );
            }

            const { data, error } = await supabase
                .from("jadwal")
                .update(updates)
                .eq("id", jadwalId)
                .eq("user_id", userId)
                .select(JADWAL_COLUMNS)
                .maybeSingle();

            if (error) {
                console.error("Gagal memperbarui jadwal:", error.message);

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal memperbarui jadwal."
                );
            }

            if (!data) {
                return sendError(
                    res,
                    404,
                    "JADWAL_NOT_FOUND",
                    "Jadwal tidak ditemukan."
                );
            }

            return res.status(200).json({
                status: "success",
                data: mapJadwal(data as unknown as JadwalRow)
            });

        } catch (error) {
            console.error("Kesalahan PATCH jadwal:", error);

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
// DELETE /api/v1/jadwal/:jadwal_id
// Menghapus jadwal, riwayat aktivitas tetap ada.
// ============================================

router.delete(
    "/:jadwal_id",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawId = req.params.jadwal_id;
        const jadwalId = Array.isArray(rawId) ? rawId[0] : rawId;

        if (!jadwalId || !isValidUuid(jadwalId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID jadwal tidak valid."
            );
        }

        try {
            const { data, error } = await supabase
                .from("jadwal")
                .delete()
                .eq("id", jadwalId)
                .eq("user_id", userId)
                .select("id")
                .maybeSingle();

            if (error) {
                console.error("Gagal menghapus jadwal:", error.message);

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal menghapus jadwal."
                );
            }

            if (!data) {
                return sendError(
                    res,
                    404,
                    "JADWAL_NOT_FOUND",
                    "Jadwal tidak ditemukan."
                );
            }

            return res.status(200).json({
                status: "success",
                data: {
                    jadwal_id: data.id,
                    dihapus: true
                }
            });

        } catch (error) {
            console.error("Kesalahan DELETE jadwal:", error);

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