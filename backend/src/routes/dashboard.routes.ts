
import { Router } from "express";
import type { Request, Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

import {
    buildWeatherAdvice,
    getCuacaBMKG
} from "../services/bmkg.service.js";

const router = Router();

const LAHAN_COLUMNS = [
    "id",
    "user_id",
    "nama_lahan",
    "kode_adm4",
    "luas_lahan_m2",
    "komoditas",
    "varietas_padi",
    "tanggal_mulai_tanam",
    "fase_tanam",
    "estimasi_panen",
    "archived_at"
].join(", ");

const JADWAL_COLUMNS = [
    "id",
    "tanggal",
    "aktivitas",
    "jenis_aktivitas",
    "sumber",
    "prioritas",
    "status_selesai"
].join(", ");

interface DashboardLahanRow {
    id: string;
    kode_adm4: string;
    luas_lahan_m2: number | string;
    nama_lahan: string;
    komoditas: string;
    varietas_padi: string;
    tanggal_mulai_tanam: string;
    fase_tanam: string | null;
    estimasi_panen: string | null;
}

interface DashboardJadwalRow {
    id: string;
    tanggal: string;
    aktivitas: string;
    jenis_aktivitas: string;
    sumber: string;
    prioritas: string;
    status_selesai: boolean;
}

const FASE_LABELS: Record<string, string> = {
    persemaian: "Persemaian",
    vegetatif: "Vegetatif",
    primordia: "Primordia",
    bunting: "Bunting",
    berbunga: "Berbunga",
    pengisian_bulir: "Pengisian Bulir",
    pemasakan: "Pemasakan",
    panen: "Panen"
};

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

// Mengambil tanggal berdasarkan zona waktu Asia/Jakarta.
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

// Mengubah tanggal YYYY-MM-DD menjadi waktu UTC
// agar perhitungan selisih hari tidak terpengaruh zona waktu.
function dateToUtc(value: string): number {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return Number.NaN;
    }

    const [year, month, day] = value.split("-").map(Number);

    const timestamp = Date.UTC(year, month - 1, day);
    const parsed = new Date(timestamp);

    if (
        parsed.getUTCFullYear() !== year ||
        parsed.getUTCMonth() !== month - 1 ||
        parsed.getUTCDate() !== day
    ) {
        return Number.NaN;
    }

    return timestamp;
}

// Menghitung usia tanaman berdasarkan selisih tanggal.
// Menggunakan perhitungan yang konsisten dengan HST
// pada endpoint lahan.
function calculateUsiaHst(
    tanggalMulaiTanam: string
): number | null {
    const today = getJakartaDate();

    const todayTimestamp = dateToUtc(today);
    const plantingTimestamp = dateToUtc(tanggalMulaiTanam);

    if (
        !Number.isFinite(todayTimestamp) ||
        !Number.isFinite(plantingTimestamp)
    ) {
        return null;
    }

    const difference =
        todayTimestamp - plantingTimestamp;

    if (difference < 0) {
        return null;
    }

    return Math.floor(
        difference / (24 * 60 * 60 * 1000)
    );
}

// ============================================
// GET /api/v1/dashboard?lahan_id=UUID
// Mengambil informasi lahan, cuaca, dan jadwal.
// ============================================

router.get(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;

        const rawLahanId = req.query.lahan_id;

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

        try {
            // 1. Ambil lahan milik pengguna yang sedang login.
            const {
                data: lahanData,
                error: lahanError
            } = await supabase
                .from("lahan")
                .select(LAHAN_COLUMNS)
                .eq("id", rawLahanId)
                .eq("user_id", userId)
                .is("archived_at", null)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "[DASHBOARD] Gagal mengambil lahan:",
                    lahanError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil informasi lahan."
                );
            }

            const lahan =
                lahanData as unknown as DashboardLahanRow | null;

            if (!lahan) {
                return sendError(
                    res,
                    404,
                    "LAHAN_NOT_FOUND",
                    "Data lahan tidak ditemukan."
                );
            }

            const today = getJakartaDate();

            // 2. Ambil jadwal yang belum selesai,
            // mulai dari hari ini dan seterusnya.
            const jadwalPromise = supabase
                .from("jadwal")
                .select(JADWAL_COLUMNS)
                .eq("user_id", userId)
                .eq("lahan_id", rawLahanId)
                .eq("status_selesai", false)
                .gte("tanggal", today)
                .order("tanggal", { ascending: true });

            // 3. Ambil cuaca BMKG.
            // Jika BMKG gagal, informasi lain tetap dikirim.
            const cuacaPromise = getCuacaBMKG(
                lahan.kode_adm4,
                3
            ).catch(error => {
                console.warn(
                    "[DASHBOARD] Data BMKG tidak tersedia:",
                    error instanceof Error
                        ? error.message
                        : "Unknown error"
                );

                return null;
            });

            const [
                { data: jadwal, error: jadwalError },
                cuaca
            ] = await Promise.all([
                jadwalPromise,
                cuacaPromise
            ]);

            if (jadwalError) {
                console.error(
                    "[DASHBOARD] Gagal mengambil jadwal:",
                    jadwalError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil jadwal lahan."
                );
            }

            const jadwalRows =
                (jadwal ?? []) as unknown as DashboardJadwalRow[];

            // 4. Konversi luas meter persegi menjadi hektar.
            const luasMeter = Number(lahan.luas_lahan_m2);

            const luasHektar = Math.round(
                (luasMeter / 10000) * 10000
            ) / 10000;

            // 5. Hitung usia HST, fase dinamis, dan estimasi panen.
            const usiaHst = calculateUsiaHst(lahan.tanggal_mulai_tanam);
            const derivedFase =
                usiaHst === null || usiaHst <= 14
                    ? "persemaian"
                    : usiaHst <= 45
                        ? "vegetatif"
                        : usiaHst <= 55
                            ? "primordia"
                            : usiaHst <= 70
                                ? "bunting"
                                : usiaHst <= 80
                                    ? "berbunga"
                                    : usiaHst <= 95
                                        ? "pengisian_bulir"
                                        : usiaHst <= 110
                                            ? "pemasakan"
                                            : "panen";
            const faseSaatIni = derivedFase;
            const faseLabel = FASE_LABELS[faseSaatIni] ?? null;

            const estimasiPanenFallback = (() => {
                if (lahan.estimasi_panen) return lahan.estimasi_panen;
                const startMs = Date.parse(`${lahan.tanggal_mulai_tanam}T00:00:00.000Z`);
                if (!Number.isFinite(startMs)) return null;
                const k = (lahan.komoditas || "padi").toLowerCase();
                const days = k.includes("bawang") ? 70 : k.includes("cabai") ? 90 : k.includes("ubi") ? 105 : 115;
                return new Date(startMs + days * 86_400_000).toISOString().slice(0, 10);
            })();

            // 6. Susun informasi lahan.
            const infoLahan = {
                lahan_id: lahan.id,
                nama_lahan: lahan.nama_lahan,
                komoditas: lahan.komoditas,
                varietas: lahan.varietas_padi,
                luas_hektar: luasHektar,
                tanggal_tanam: lahan.tanggal_mulai_tanam,
                usia_hst: usiaHst,
                fase_saat_ini: faseSaatIni,
                fase_label: faseLabel,
                estimasi_panen: estimasiPanenFallback
            };

            // 7. Prakiraan mendatang hanya menampilkan
            // tanggal setelah hari ini.
            const prakiraanMendatang = cuaca
                ? cuaca.prakiraan.filter(
                    item => item.tanggal > today
                )
                : null;

            // 8. Susun informasi cuaca hari ini.
            const cuacaHariIni = cuaca
                ? {
                    lokasi: cuaca.lokasi,
                    kondisi: cuaca.saat_ini.kondisi,
                    suhu_celcius:
                        cuaca.saat_ini.suhu_celcius,
                    kelembapan_persen:
                        cuaca.saat_ini.kelembapan_persen,
                    curah_hujan_mm:
                        cuaca.saat_ini.curah_hujan_mm,
                    peringatan_ai: buildWeatherAdvice(
                        cuaca.saat_ini,
                        prakiraanMendatang ?? []
                    ),
                    sumber: "BMKG",
                    diperbarui_pada:
                        cuaca.diperbarui_pada
                }
                : null;

            // 9. Susun jadwal sesuai kontrak dashboard.
            const jadwalMendatang = jadwalRows.map(
                item => ({
                    jadwal_id: item.id,
                    tanggal: item.tanggal,
                    aktivitas: item.aktivitas,
                    jenis_aktivitas: item.jenis_aktivitas,
                    sumber: item.sumber,
                    prioritas: item.prioritas,
                    status_selesai: item.status_selesai
                })
            );

            // 10. Kirim respons dashboard.
            return res.status(200).json({
                status: "success",
                data: {
                    info_lahan: infoLahan,
                    cuaca_hari_ini: cuacaHariIni,
                    prakiraan_mendatang: prakiraanMendatang,
                    jadwal_mendatang: jadwalMendatang
                }
            });

        } catch (error) {
            console.error(
                "[DASHBOARD] Kesalahan:",
                error instanceof Error
                    ? error.message
                    : "Unknown error"
            );

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan saat mengambil data dashboard."
            );
        }
    }
);

export default router;