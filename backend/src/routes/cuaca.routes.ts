import { Router } from "express";
import {
    buildWeatherAdvice,
    DEFAULT_KUNINGAN_ADM4,
    getCuacaBMKG
} from "../services/bmkg.service.js";

const router = Router();

function getJakartaDate(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values: Record<string, string> = {};

    for (const part of parts) {
        values[part.type] = part.value;
    }

    return `${values.year}-${values.month}-${values.day}`;
}

// ============================================
// GET /api/v1/cuaca?kode_adm4=32.08.09.1002
// Endpoint publik baca-saja untuk prakiraan cuaca BMKG
// (default Kabupaten Kuningan: 32.08.09.1002).
// ============================================

router.get("/", async (req, res) => {
    const rawKode = req.query.kode_adm4;

    if (rawKode !== undefined && typeof rawKode !== "string") {
        return res.status(422).json({
            status: "error",
            error: {
                code: "VALIDATION_ERROR",
                message: "Kode wilayah ADM4 tidak valid.",
                detail: null
            }
        });
    }

    const kodeAdm4 =
        typeof rawKode === "string" && rawKode.trim()
            ? rawKode.trim()
            : DEFAULT_KUNINGAN_ADM4;

    if (!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(kodeAdm4)) {
        return res.status(422).json({
            status: "error",
            error: {
                code: "VALIDATION_ERROR",
                message: "Format kode_adm4 tidak valid (contoh: 32.08.09.1002).",
                detail: null
            }
        });
    }

    try {
        const cuaca = await getCuacaBMKG(kodeAdm4, 3);
        const today = getJakartaDate();
        const prakiraanMendatang = cuaca.prakiraan.filter(
            item => item.tanggal > today
        );

        return res.status(200).json({
            status: "success",
            data: {
                kode_adm4: kodeAdm4,
                lokasi: cuaca.lokasi,
                cuaca_hari_ini: {
                    lokasi: cuaca.lokasi,
                    kondisi: cuaca.saat_ini.kondisi,
                    suhu_celcius: cuaca.saat_ini.suhu_celcius,
                    kelembapan_persen: cuaca.saat_ini.kelembapan_persen,
                    curah_hujan_mm: cuaca.saat_ini.curah_hujan_mm,
                    peringatan_ai: buildWeatherAdvice(
                        cuaca.saat_ini,
                        prakiraanMendatang
                    ),
                    sumber: "BMKG",
                    diperbarui_pada: cuaca.diperbarui_pada
                },
                prakiraan_mendatang: prakiraanMendatang
            }
        });
    } catch (error) {
        console.error(
            "[CUACA] Gagal mengambil data BMKG:",
            error instanceof Error ? error.message : "Unknown error"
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
});

export default router;
