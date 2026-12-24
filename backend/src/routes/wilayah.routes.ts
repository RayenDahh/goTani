import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";

const router = Router();

function haversineKm(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
            Math.cos(toRad(lat2)) *
            Math.sin(dLon / 2) *
            Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ============================================
// GET /api/v1/wilayah/kuningan
// Daftar 32 kecamatan di Kabupaten Kuningan beserta kode ADM4 utama
// untuk pemilih lokasi cuaca cepat di Beranda (publik, baca-saja).
// ============================================

router.get("/kuningan", async (_req: Request, res: Response) => {
    try {
        const [{ data: kecamatanRows, error: kecError }, { data: desaRows, error: desaError }] =
            await Promise.all([
                supabaseAdmin
                    .from("wilayah")
                    .select("kode, nama, lat, lon")
                    .eq("tingkat", "kecamatan")
                    .eq("induk_kode", "32.08")
                    .order("nama", { ascending: true }),
                supabaseAdmin
                    .from("wilayah")
                    .select("kode, nama, induk_kode, lat, lon")
                    .eq("tingkat", "desa")
                    .not("lat", "is", null)
                    .not("lon", "is", null)
            ]);

        if (kecError || desaError) {
            return res.status(500).json({
                status: "error",
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Gagal mengambil daftar kecamatan Kuningan.",
                    detail: null
                }
            });
        }

        const desaByKec = new Map<string, { kode: string; nama: string }>();
        for (const d of desaRows ?? []) {
            if (d.induk_kode && !desaByKec.has(d.induk_kode)) {
                desaByKec.set(d.induk_kode, { kode: d.kode, nama: d.nama });
            }
        }

        const kecamatan = (kecamatanRows ?? []).map(k => {
            const mainDesa = desaByKec.get(k.kode);
            return {
                kode: k.kode,
                nama: k.nama,
                kode_adm4: mainDesa?.kode ?? "32.08.09.1002",
                desa_utama: mainDesa?.nama ?? k.nama,
                lat: k.lat,
                lon: k.lon
            };
        });

        return res.status(200).json({
            status: "success",
            data: { kecamatan }
        });
    } catch (error) {
        console.error("Kesalahan GET wilayah/kuningan:", error);
        return res.status(500).json({
            status: "error",
            error: {
                code: "INTERNAL_ERROR",
                message: "Gagal mengambil daftar kecamatan Kuningan.",
                detail: null
            }
        });
    }
});

// ============================================
// GET /api/v1/wilayah/terdekat?lat=-6.97&lon=108.47
// Mencocokkan koordinat GPS ke desa/kecamatan terdekat
// di Kabupaten Kuningan untuk prakiraan cuaca BMKG.
// ============================================

router.get("/terdekat", async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);

    if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lon) ||
        lat < -90 ||
        lat > 90 ||
        lon < -180 ||
        lon > 180
    ) {
        return res.status(422).json({
            status: "error",
            error: {
                code: "VALIDATION_ERROR",
                message: "Koordinat lat/lon tidak valid.",
                detail: null
            }
        });
    }

    try {
        const { data: villages, error: villageError } = await supabaseAdmin
            .from("wilayah")
            .select("kode, nama, induk_kode, lat, lon")
            .eq("tingkat", "desa")
            .not("lat", "is", null)
            .not("lon", "is", null);

        if (villageError || !villages || villages.length === 0) {
            return res.status(500).json({
                status: "error",
                error: {
                    code: "INTERNAL_ERROR",
                    message: "Data koordinat wilayah belum tersedia.",
                    detail: null
                }
            });
        }

        let nearest = villages[0];
        let minDistance = haversineKm(
            lat,
            lon,
            Number(nearest.lat),
            Number(nearest.lon)
        );

        for (let i = 1; i < villages.length; i += 1) {
            const candidate = villages[i];
            const dist = haversineKm(
                lat,
                lon,
                Number(candidate.lat),
                Number(candidate.lon)
            );
            if (dist < minDistance) {
                minDistance = dist;
                nearest = candidate;
            }
        }

        let kecamatanNama = nearest.nama;
        if (nearest.induk_kode) {
            const { data: kec } = await supabaseAdmin
                .from("wilayah")
                .select("nama")
                .eq("kode", nearest.induk_kode)
                .maybeSingle();
            if (kec?.nama) {
                kecamatanNama = kec.nama;
            }
        }

        const jarakKm = Math.round(minDistance * 10) / 10;

        return res.status(200).json({
            status: "success",
            data: {
                kode_adm4: nearest.kode,
                desa: nearest.nama,
                kecamatan_kode: nearest.induk_kode ?? "32.08.09",
                kecamatan: kecamatanNama,
                kabupaten: "Kuningan",
                provinsi: "Jawa Barat",
                lat: Number(nearest.lat),
                lon: Number(nearest.lon),
                jarak_km: jarakKm,
                di_dalam_kuningan: jarakKm <= 35
            }
        });
    } catch (error) {
        console.error("Kesalahan GET wilayah/terdekat:", error);
        return res.status(500).json({
            status: "error",
            error: {
                code: "INTERNAL_ERROR",
                message: "Gagal mencocokkan lokasi GPS ke wilayah Kuningan.",
                detail: null
            }
        });
    }
});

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