
import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

const router = Router();

const LAHAN_COLUMNS = [
    "id",
    "user_id",
    "nama_lahan",
    "provinsi",
    "kabupaten",
    "kecamatan",
    "desa",
    "kode_adm4",
    "lat",
    "lon",
    "luas_lahan_m2",
    "komoditas",
    "varietas_padi",
    "tanggal_mulai_tanam",
    "fase_tanam",
    "estimasi_panen",
    "created_at",
    "archived_at"
].join(", ");

interface LahanRow {
    id: string;
    user_id: string;
    nama_lahan: string;
    provinsi: string;
    kabupaten: string;
    kecamatan: string;
    desa: string;
    kode_adm4: string;
    lat: number | null;
    lon: number | null;
    luas_lahan_m2: number | string;
    komoditas: string;
    varietas_padi: string;
    tanggal_mulai_tanam: string;
    fase_tanam: string | null;
    estimasi_panen: string | null;
    created_at: string;
    archived_at: string | null;
}

function deriveFaseTanam(usiaHst: number | null): string {
    if (usiaHst === null || usiaHst <= 14) return "persemaian";
    if (usiaHst <= 45) return "vegetatif";
    if (usiaHst <= 55) return "primordia";
    if (usiaHst <= 70) return "bunting";
    if (usiaHst <= 80) return "berbunga";
    if (usiaHst <= 95) return "pengisian_bulir";
    if (usiaHst <= 110) return "pemasakan";
    return "panen";
}

function estimateHarvestDate(
    tanggalMulaiTanam: string,
    komoditas = "padi"
): string | null {
    const startMs = Date.parse(`${tanggalMulaiTanam}T00:00:00.000Z`);
    if (!Number.isFinite(startMs)) return null;
    const normalized = komoditas.trim().toLowerCase();
    const cycleDays = normalized.includes("bawang")
        ? 70
        : normalized.includes("cabai")
            ? 90
            : normalized.includes("ubi")
                ? 105
                : 115;
    return new Date(startMs + cycleDays * 86_400_000).toISOString().slice(0, 10);
}

const ADM4_PATTERN = /^\d{2}\.\d{2}\.\d{2}\.\d{4}$/;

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

/**
 * Mendapatkan tanggal hari ini berdasarkan zona waktu WIB.
 */
function getTodayJakarta(): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const year = parts.find(p => p.type === "year")?.value;
    const month = parts.find(p => p.type === "month")?.value;
    const day = parts.find(p => p.type === "day")?.value;

    if (!year || !month || !day) {
        throw new Error("Gagal mendapatkan tanggal Jakarta.");
    }

    return `${year}-${month}-${day}`;
}

/**
 * Menghitung jumlah hari sejak tanggal mulai tanam.
 * Mengikuti contoh kontrak: 6 November sampai 12 Desember = 36 HST.
 * Jika tanggal tanam masih di masa depan, hasilnya null.
 */
function calculateUsiaHst(
    tanggalMulaiTanam: string
): number | null {
    const startTime = Date.parse(
        `${tanggalMulaiTanam}T00:00:00.000Z`
    );

    const todayTime = Date.parse(
        `${getTodayJakarta()}T00:00:00.000Z`
    );

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(todayTime)
    ) {
        return null;
    }

    const difference = todayTime - startTime;

    if (difference < 0) {
        return null;
    }

    return Math.floor(difference / 86_400_000);
}

/**
 * Mengubah bentuk database menjadi respons kontrak API.
 */
function mapLahan(row: LahanRow) {
    return {
        lahan_id: row.id,
        nama_lahan: row.nama_lahan,
        komoditas: row.komoditas,
        varietas_padi: row.varietas_padi,
        luas_lahan_m2: Number(row.luas_lahan_m2),
        provinsi: row.provinsi,
        kabupaten: row.kabupaten,
        kecamatan: row.kecamatan,
        desa: row.desa,
        kode_adm4: row.kode_adm4,
        lat: row.lat,
        lon: row.lon,
        tanggal_mulai_tanam: row.tanggal_mulai_tanam,
        usia_hst: calculateUsiaHst(row.tanggal_mulai_tanam),
        fase_tanam: deriveFaseTanam(calculateUsiaHst(row.tanggal_mulai_tanam)),
        estimasi_panen:
            row.estimasi_panen ??
            estimateHarvestDate(row.tanggal_mulai_tanam, row.komoditas)
    };
}

// ============================================
// GET /api/v1/lahan
// Daftar lahan milik pengguna yang aktif.
// ============================================

router.get(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        try {
            const { data, error } = await supabase
                .from("lahan")
                .select(LAHAN_COLUMNS)
                .eq("user_id", userId)
                .is("archived_at", null)
                .order("created_at", { ascending: false });

            if (error) {
                console.error(
                    "Gagal mengambil daftar lahan:",
                    error.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil daftar lahan."
                );
            }

            const lahan = (data as unknown as LahanRow[]).map(mapLahan);

            return res.status(200).json({
                status: "success",
                data: {
                    lahan
                }
            });

        } catch (error) {
            console.error("Kesalahan GET lahan:", error);

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan pada server."
            );
        }
    }
);

router.post(
    "/",
    requireAuth,
    async (req: Request, res) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const validationError = (message: string) => {
            return res.status(422).json({
                status: "error",
                error: {
                    code: "VALIDATION_ERROR",
                    message,
                    detail: null
                }
            });
        };

        try {
            const body: unknown = req.body;

            if (
                !body ||
                typeof body !== "object" ||
                Array.isArray(body)
            ) {
                return validationError("Data lahan tidak valid.");
            }

            const input = body as Record<string, unknown>;

            const allowedFields = [
                "nama_lahan",
                "provinsi",
                "kabupaten",
                "kecamatan",
                "desa",
                "kode_adm4",
                "lat",
                "lon",
                "luas_lahan_m2",
                "komoditas",
                "varietas_padi",
                "tanggal_mulai_tanam"
            ];

            const keys = Object.keys(input);

            if (
                keys.length === 0 ||
                keys.some(key => !allowedFields.includes(key))
            ) {
                return validationError(
                    "Data lahan tidak valid atau mengandung field yang tidak diizinkan."
                );
            }

            // Validasi field teks wajib
            const textFields = [
                "nama_lahan",
                "provinsi",
                "kabupaten",
                "kecamatan",
                "desa",
                "kode_adm4",
                "varietas_padi"
            ];

            const textValues: Record<string, string> = {};

            for (const field of textFields) {
                const value = input[field];

                if (
                    typeof value !== "string" ||
                    !value.trim()
                ) {
                    return validationError(
                        `Field ${field} wajib diisi.`
                    );
                }

                textValues[field] = value.trim();
            }

            if (!ADM4_PATTERN.test(textValues.kode_adm4)) {
                return validationError(
                    "Format kode_adm4 tidak valid (contoh: 32.08.09.1002)."
                );
            }

            let komoditasValue = "padi";
            if (input.komoditas !== undefined && input.komoditas !== null) {
                if (
                    typeof input.komoditas !== "string" ||
                    !input.komoditas.trim() ||
                    input.komoditas.trim().length > 50
                ) {
                    return validationError(
                        "Field komoditas harus berupa teks maksimal 50 karakter."
                    );
                }
                komoditasValue = input.komoditas.trim().toLowerCase();
            }

            // Validasi luas lahan
            const luas = input.luas_lahan_m2;

            if (
                typeof luas !== "number" ||
                !Number.isFinite(luas) ||
                luas <= 0
            ) {
                return validationError(
                    "Luas lahan harus berupa angka lebih dari 0."
                );
            }

            // Validasi tanggal YYYY-MM-DD
            const tanggal = input.tanggal_mulai_tanam;

            if (
                typeof tanggal !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)
            ) {
                return validationError(
                    "Tanggal mulai tanam harus menggunakan format YYYY-MM-DD."
                );
            }

            const parsedDate = new Date(
                `${tanggal}T00:00:00.000Z`
            );

            if (
                Number.isNaN(parsedDate.getTime()) ||
                parsedDate.toISOString().slice(0, 10) !== tanggal
            ) {
                return validationError(
                    "Tanggal mulai tanam tidak valid."
                );
            }

            // Validasi koordinat
            const latValue = input.lat;
            const lonValue = input.lon;

            const coordinatesEmpty =
                (latValue === undefined || latValue === null) &&
                (lonValue === undefined || lonValue === null);

            const coordinatesValid =
                typeof latValue === "number" &&
                Number.isFinite(latValue) &&
                latValue >= -90 &&
                latValue <= 90 &&
                typeof lonValue === "number" &&
                Number.isFinite(lonValue) &&
                lonValue >= -180 &&
                lonValue <= 180;

            if (!coordinatesEmpty && !coordinatesValid) {
                return validationError(
                    "Koordinat latitude dan longitude tidak valid."
                );
            }

            const lat = coordinatesEmpty
                ? null
                : latValue as number;

            const lon = coordinatesEmpty
                ? null
                : lonValue as number;

            // Simpan lahan ke Supabase
            // user_id selalu berasal dari JWT, bukan request body.
            const { data: lahan, error } = await supabase
                .from("lahan")
                .insert({
                    user_id: userId,
                    nama_lahan: textValues.nama_lahan,
                    provinsi: textValues.provinsi,
                    kabupaten: textValues.kabupaten,
                    kecamatan: textValues.kecamatan,
                    desa: textValues.desa,
                    kode_adm4: textValues.kode_adm4,
                    lat,
                    lon,
                    luas_lahan_m2: luas,
                    komoditas: komoditasValue,
                    varietas_padi: textValues.varietas_padi,
                    tanggal_mulai_tanam: tanggal,
                    fase_tanam: deriveFaseTanam(calculateUsiaHst(tanggal)),
                    estimasi_panen: estimateHarvestDate(tanggal, komoditasValue)
                })
                .select("id, estimasi_panen")
                .single();

            if (error) {
                console.error(
                    "Gagal menyimpan lahan:",
                    error.message
                );

                return res.status(500).json({
                    status: "error",
                    error: {
                        code: "INTERNAL_ERROR",
                        message: "Gagal menyimpan data lahan.",
                        detail: null
                    }
                });
            }

            return res.status(201).json({
                status: "success",
                message: "Data lahan berhasil disimpan.",
                data: {
                    lahan_id: lahan.id,
                    estimasi_panen: lahan.estimasi_panen,
                    jumlah_jadwal_awal: 0
                }
            });

        } catch (error) {
            console.error(
                "Kesalahan endpoint tambah lahan:",
                error
            );

            return res.status(500).json({
                status: "error",
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Terjadi kesalahan pada server.",
                    detail: null
                }
            });
        }
    }
);

// ============================================
// PATCH /api/v1/lahan/:lahan_id
// Memperbarui sebagian data lahan.
// ============================================

router.patch(
    "/:lahan_id",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const validationError = (message: string) =>
            sendError(res, 422, "VALIDATION_ERROR", message);

        const rawLahanId = req.params.lahan_id;
        const lahanId = Array.isArray(rawLahanId)
            ? rawLahanId[0]
            : rawLahanId;

        if (!lahanId || !isValidUuid(lahanId)) {
            return validationError("ID lahan tidak valid.");
        }

        try {
            const body: unknown = req.body;

            if (
                !body ||
                typeof body !== "object" ||
                Array.isArray(body)
            ) {
                return validationError("Data lahan tidak valid.");
            }

            const input = body as Record<string, unknown>;
            const hasField = (field: string) =>
                Object.prototype.hasOwnProperty.call(input, field);

            const allowedFields = [
                "nama_lahan",
                "provinsi",
                "kabupaten",
                "kecamatan",
                "desa",
                "kode_adm4",
                "lat",
                "lon",
                "luas_lahan_m2",
                "komoditas",
                "varietas_padi",
                "tanggal_mulai_tanam",
                "buat_ulang_jadwal_otomatis"
            ];

            const keys = Object.keys(input);

            if (
                keys.length === 0 ||
                keys.some(key => !allowedFields.includes(key))
            ) {
                return validationError(
                    "Data kosong atau mengandung field yang tidak diizinkan."
                );
            }

            // Ambil data lama sekaligus memeriksa kepemilikan.
            const { data: existing, error: findError } = await supabase
                .from("lahan")
                .select(LAHAN_COLUMNS)
                .eq("id", lahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (findError) {
                console.error(
                    "Gagal memeriksa lahan sebelum update:",
                    findError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal memeriksa data lahan."
                );
            }

            if (!existing) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            const current = existing as unknown as LahanRow;

            if (current.archived_at !== null) {
                return sendError(
                    res,
                    410,
                    "LAHAN_ARCHIVED",
                    "Data lahan sudah diarsipkan."
                );
            }

            // Flag pembuatan ulang jadwal belum diaktifkan.
            if (hasField("buat_ulang_jadwal_otomatis")) {
                if (
                    typeof input.buat_ulang_jadwal_otomatis !== "boolean"
                ) {
                    return validationError(
                        "buat_ulang_jadwal_otomatis harus berupa boolean."
                    );
                }

                if (input.buat_ulang_jadwal_otomatis === true) {
                    return validationError(
                        "Pembuatan ulang jadwal otomatis belum tersedia."
                    );
                }
            }

            type EditableTextField =
                | "nama_lahan"
                | "provinsi"
                | "kabupaten"
                | "kecamatan"
                | "desa"
                | "kode_adm4"
                | "komoditas"
                | "varietas_padi";

            const textFields: EditableTextField[] = [
                "nama_lahan",
                "provinsi",
                "kabupaten",
                "kecamatan",
                "desa",
                "kode_adm4",
                "komoditas",
                "varietas_padi"
            ];

            const updates: Partial<
                Pick<
                    LahanRow,
                    | EditableTextField
                    | "luas_lahan_m2"
                    | "lat"
                    | "lon"
                    | "tanggal_mulai_tanam"
                    | "fase_tanam"
                    | "estimasi_panen"
                >
            > = {};

            // Validasi field teks yang dikirim.
            for (const field of textFields) {
                if (!hasField(field)) continue;

                const value = input[field];

                if (
                    typeof value !== "string" ||
                    !value.trim()
                ) {
                    return validationError(
                        `Field ${field} harus berupa teks dan tidak boleh kosong.`
                    );
                }

                const trimmed = value.trim();
                if (field === "kode_adm4" && !ADM4_PATTERN.test(trimmed)) {
                    return validationError(
                        "Format kode_adm4 tidak valid (contoh: 32.08.09.1002)."
                    );
                }

                updates[field] =
                    field === "komoditas" ? trimmed.toLowerCase() : trimmed;
            }

            // Validasi luas lahan.
            if (hasField("luas_lahan_m2")) {
                const luas = input.luas_lahan_m2;

                if (
                    typeof luas !== "number" ||
                    !Number.isFinite(luas) ||
                    luas <= 0
                ) {
                    return validationError(
                        "Luas lahan harus berupa angka lebih dari 0."
                    );
                }

                updates.luas_lahan_m2 = luas;
            }

            // Validasi tanggal mulai tanam.
            if (hasField("tanggal_mulai_tanam")) {
                const tanggal = input.tanggal_mulai_tanam;

                if (
                    typeof tanggal !== "string" ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)
                ) {
                    return validationError(
                        "Tanggal mulai tanam harus menggunakan format YYYY-MM-DD."
                    );
                }

                const parsedDate = new Date(
                    `${tanggal}T00:00:00.000Z`
                );

                if (
                    Number.isNaN(parsedDate.getTime()) ||
                    parsedDate.toISOString().slice(0, 10) !== tanggal
                ) {
                    return validationError(
                        "Tanggal mulai tanam tidak valid."
                    );
                }

                updates.tanggal_mulai_tanam = tanggal;
                updates.fase_tanam = deriveFaseTanam(calculateUsiaHst(tanggal));
                updates.estimasi_panen = estimateHarvestDate(
                    tanggal,
                    updates.komoditas ?? current.komoditas
                );
            } else if (updates.komoditas) {
                updates.estimasi_panen = estimateHarvestDate(
                    current.tanggal_mulai_tanam,
                    updates.komoditas
                );
            }

            // Validasi koordinat berdasarkan gabungan data lama dan baru.
            const hasLat = hasField("lat");
            const hasLon = hasField("lon");

            const latValue = input.lat;
            const lonValue = input.lon;

            if (
                hasLat &&
                latValue !== null &&
                (
                    typeof latValue !== "number" ||
                    !Number.isFinite(latValue) ||
                    latValue < -90 ||
                    latValue > 90
                )
            ) {
                return validationError("Latitude tidak valid.");
            }

            if (
                hasLon &&
                lonValue !== null &&
                (
                    typeof lonValue !== "number" ||
                    !Number.isFinite(lonValue) ||
                    lonValue < -180 ||
                    lonValue > 180
                )
            ) {
                return validationError("Longitude tidak valid.");
            }

            const nextLat = hasLat
                ? latValue as number | null
                : current.lat;

            const nextLon = hasLon
                ? lonValue as number | null
                : current.lon;

            if ((nextLat === null) !== (nextLon === null)) {
                return validationError(
                    "Latitude dan longitude harus diisi berpasangan atau sama-sama null."
                );
            }

            if (hasLat) updates.lat = nextLat;
            if (hasLon) updates.lon = nextLon;

            if (Object.keys(updates).length === 0) {
                return validationError(
                    "Tidak ada perubahan data lahan yang dikirim."
                );
            }

            // Simpan perubahan hanya pada lahan milik pengguna.
            const { data: updated, error: updateError } = await supabase
                .from("lahan")
                .update(updates)
                .eq("id", lahanId)
                .eq("user_id", userId)
                .is("archived_at", null)
                .select(LAHAN_COLUMNS)
                .maybeSingle();

            if (updateError) {
                console.error(
                    "Gagal memperbarui lahan:",
                    updateError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal memperbarui data lahan."
                );
            }

            if (!updated) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan atau sudah tidak aktif."
                );
            }

            return res.status(200).json({
                status: "success",
                message: "Data lahan berhasil diperbarui.",
                data: mapLahan(updated as unknown as LahanRow)
            });

        } catch (error) {
            console.error("Kesalahan PATCH lahan:", error);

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
// GET /api/v1/lahan/:lahan_id
// Detail lahan milik pengguna.
// ============================================

router.get(
    "/:lahan_id",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.params.lahan_id;
        const lahanId = Array.isArray(rawLahanId)
            ? rawLahanId[0]
            : rawLahanId;

        if (!lahanId || !isValidUuid(lahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        try {
            const { data, error } = await supabase
                .from("lahan")
                .select(LAHAN_COLUMNS)
                .eq("id", lahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (error) {
                console.error(
                    "Gagal mengambil detail lahan:",
                    error.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil detail lahan."
                );
            }

            // RLS membuat lahan pengguna lain tidak terlihat.
            if (!data) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            const lahan = data as unknown as LahanRow;

            if (lahan.archived_at !== null) {
                return sendError(
                    res,
                    410,
                    "LAHAN_ARCHIVED",
                    "Data lahan sudah diarsipkan."
                );
            }

            return res.status(200).json({
                status: "success",
                data: mapLahan(lahan)
            });

        } catch (error) {
            console.error("Kesalahan GET detail lahan:", error);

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
// DELETE /api/v1/lahan/:lahan_id
// Soft delete: hanya mengisi archived_at.
// Tidak menghapus data secara permanen.
// ============================================

router.delete(
    "/:lahan_id",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.params.lahan_id;
        const lahanId = Array.isArray(rawLahanId)
            ? rawLahanId[0]
            : rawLahanId;

        if (!lahanId || !isValidUuid(lahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "ID lahan tidak valid."
            );
        }

        try {
            // Periksa kepemilikan dan status arsip.
            const { data: existing, error: findError } = await supabase
                .from("lahan")
                .select("id, archived_at")
                .eq("id", lahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (findError) {
                console.error(
                    "Gagal memeriksa lahan:",
                    findError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal memproses pengarsipan lahan."
                );
            }

            if (!existing) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            if (existing.archived_at !== null) {
                return sendError(
                    res,
                    410,
                    "LAHAN_ARCHIVED",
                    "Data lahan sudah diarsipkan."
                );
            }

            // Arsipkan tanpa DELETE permanen.
            const { data: archived, error: archiveError } = await supabase
                .from("lahan")
                .update({
                    archived_at: new Date().toISOString()
                })
                .eq("id", lahanId)
                .eq("user_id", userId)
                .is("archived_at", null)
                .select("id")
                .maybeSingle();

            if (archiveError) {
                console.error(
                    "Gagal mengarsipkan lahan:",
                    archiveError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengarsipkan data lahan."
                );
            }

            if (!archived) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            return res.status(200).json({
                status: "success",
                data: {
                    lahan_id: archived.id,
                    diarsipkan: true
                }
            });

        } catch (error) {
            console.error("Kesalahan DELETE lahan:", error);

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