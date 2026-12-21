import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

const router = Router();

// ============================================
// GET /api/v1/wilayah?induk_kode=
// Daftar wilayah berdasarkan hierarki.
// ============================================

router.get(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { supabase } = authReq.authContext;

        const rawIndukKode = req.query.induk_kode;

        if (
            rawIndukKode !== undefined &&
            typeof rawIndukKode !== "string"
        ) {
            return res.status(422).json({
                status: "error",
                error: {
                    code: "VALIDATION_ERROR",
                    message: "induk_kode tidak valid.",
                    detail: null
                }
            });
        }

        const indukKode =
            typeof rawIndukKode === "string"
                ? rawIndukKode.trim()
                : "";

        if (
            indukKode &&
            !/^\d{2}(?:\.\d{2}){0,2}$/.test(indukKode)
        ) {
            return res.status(422).json({
                status: "error",
                error: {
                    code: "VALIDATION_ERROR",
                    message: "Format induk_kode tidak valid.",
                    detail: null
                }
            });
        }

        try {
            let tingkat = "provinsi";

            // Jika induk_kode dikirim, periksa wilayah induknya.
            if (indukKode) {
                const { data: parent, error: parentError } =
                    await supabase
                        .from("wilayah")
                        .select("tingkat")
                        .eq("kode", indukKode)
                        .maybeSingle();

                if (parentError) {
                    console.error(
                        "Gagal memeriksa wilayah induk:",
                        parentError.message
                    );

                    return res.status(500).json({
                        status: "error",
                        error: {
                            code: "INTERNAL_ERROR",
                            message: "Gagal mengambil data wilayah.",
                            detail: null
                        }
                    });
                }

                if (!parent) {
                    return res.status(404).json({
                        status: "error",
                        error: {
                            code: "WILAYAH_NOT_FOUND",
                            message: "Wilayah induk tidak ditemukan.",
                            detail: null
                        }
                    });
                }

                const nextLevel: Record<string, string> = {
                    provinsi: "kabupaten",
                    kabupaten: "kecamatan",
                    kecamatan: "desa"
                };

                const nextTingkat = nextLevel[parent.tingkat];

                if (!nextTingkat) {
                    return res.status(422).json({
                        status: "error",
                        error: {
                            code: "VALIDATION_ERROR",
                            message: "Wilayah tidak memiliki tingkatan turunan.",
                            detail: null
                        }
                    });
                }

                tingkat = nextTingkat;
            }

            // Ambil wilayah sesuai induk_kode.
            const result = indukKode
                ? await supabase
                    .from("wilayah")
                    .select("kode, nama, tingkat, lat, lon")
                    .eq("induk_kode", indukKode)
                    .order("kode", { ascending: true })
                : await supabase
                    .from("wilayah")
                    .select("kode, nama, tingkat, lat, lon")
                    .is("induk_kode", null)
                    .order("kode", { ascending: true });

            if (result.error) {
                console.error(
                    "Gagal mengambil daftar wilayah:",
                    result.error.message
                );

                return res.status(500).json({
                    status: "error",
                    error: {
                        code: "INTERNAL_ERROR",
                        message: "Gagal mengambil daftar wilayah.",
                        detail: null
                    }
                });
            }

            const wilayah = (result.data ?? []).map(item => ({
                kode: item.kode,
                nama: item.nama,
                lat: item.lat,
                lon: item.lon
            }));

            return res.status(200).json({
                status: "success",
                data: {
                    induk_kode: indukKode,
                    tingkat,
                    wilayah
                }
            });

        } catch (error) {
            console.error("Kesalahan GET wilayah:", error);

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

export default router;