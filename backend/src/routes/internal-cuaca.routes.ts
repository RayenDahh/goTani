
import { Router } from "express";

import { requireInternalKey } from "../middleware/requireInternalKey.js";
import { getCuacaBMKG } from "../services/bmkg.service.js";

const router = Router();

// ============================================
// GET /internal/v1/cuaca
// Mengambil data BMKG untuk AI Agent.
// Wajib menggunakan X-Internal-Key.
// ============================================

router.get(
    "/cuaca",
    requireInternalKey,
    async (req, res) => {
        const rawKodeAdm4 = req.query.kode_adm4;
        const rawHari = req.query.hari;

        // Validasi kode wilayah.
        if (
            typeof rawKodeAdm4 !== "string" ||
            !/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(rawKodeAdm4)
        ) {
            return res.status(422).json({
                status: "error",
                error: {
                    code: "VALIDATION_ERROR",
                    message: "Kode wilayah ADM4 tidak valid.",
                    detail: null
                }
            });
        }

        // Default prakiraan adalah 3 hari.
        let hari = 3;

        if (rawHari !== undefined) {
            if (
                typeof rawHari !== "string" ||
                !/^[1-3]$/.test(rawHari)
            ) {
                return res.status(422).json({
                    status: "error",
                    error: {
                        code: "VALIDATION_ERROR",
                        message: "Parameter hari harus berupa angka 1 sampai 3.",
                        detail: null
                    }
                });
            }

            hari = Number(rawHari);
        }

        try {
            const cuaca = await getCuacaBMKG(
                rawKodeAdm4,
                hari
            );

            return res.status(200).json({
                status: "success",
                data: {
                    lokasi: cuaca.lokasi,
                    saat_ini: cuaca.saat_ini,
                    prakiraan: cuaca.prakiraan,
                    diperbarui_pada: cuaca.diperbarui_pada
                }
            });

        } catch (error) {
            console.error(
                "[BMKG] Gagal mengambil data cuaca:",
                error instanceof Error
                    ? error.message
                    : "Unknown error"
            );

            return res.status(502).json({
                status: "error",
                error: {
                    code: "WEATHER_UNAVAILABLE",
                    message: "Data cuaca BMKG sedang tidak tersedia.",
                    detail: null
                }
            });
        }
    }
);

export default router;