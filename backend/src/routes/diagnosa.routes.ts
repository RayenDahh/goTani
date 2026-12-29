import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";

import { supabaseAdmin } from "../lib/supabaseAdmin.js";
import {
    enforcePesticideGuardrail,
    enforcePesticideGuardrailList
} from "../lib/pesticideGuardrail.js";
import { parseToolTrace } from "../lib/toolTrace.js";
import { extractOwnedPadiImagePath } from "../lib/ownedPadiImage.js";

const router = Router();

const FASE_TANAM = [
    "persemaian",
    "vegetatif",
    "primordia",
    "bunting",
    "berbunga",
    "pengisian_bulir",
    "pemasakan",
    "panen"
] as const;

function deriveFaseTanamFromHst(
    usiaHst: number | null
): (typeof FASE_TANAM)[number] {
    if (usiaHst === null || usiaHst <= 14) return "persemaian";
    if (usiaHst <= 45) return "vegetatif";
    if (usiaHst <= 55) return "primordia";
    if (usiaHst <= 70) return "bunting";
    if (usiaHst <= 80) return "berbunga";
    if (usiaHst <= 95) return "pengisian_bulir";
    if (usiaHst <= 110) return "pemasakan";
    return "panen";
}

const OPT_IDS = [
    "sehat",
    "blast",
    "hawar_daun_bakteri",
    "bercak_coklat",
    "tungro",
    "wereng_coklat",
    "penggerek_batang",
    "keong_mas",
    "tidak_dikenali"
] as const;

const KATEGORI = [
    "penyakit_jamur",
    "penyakit_bakteri",
    "penyakit_virus",
    "hama",
    "sehat",
    "tidak_dikenali"
] as const;

const STATUS_KEYAKINAN = ["tinggi", "sedang", "rendah"] as const;
const PRIORITAS = ["rendah", "sedang", "tinggi"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isOneOf<T extends readonly string[]>(
    values: T,
    value: unknown
): value is T[number] {
    return (
        typeof value === "string" &&
        values.includes(value as T[number])
    );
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

function getTodayJakarta(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const year = parts.find(part => part.type === "year")?.value;
    const month = parts.find(part => part.type === "month")?.value;
    const day = parts.find(part => part.type === "day")?.value;

    if (!year || !month || !day) {
        throw new Error("Gagal membaca tanggal Jakarta.");
    }

    return `${year}-${month}-${day}`;
}

function getJakartaDate(timestamp: string): string {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date(timestamp));

    const year = parts.find(part => part.type === "year")?.value;
    const month = parts.find(part => part.type === "month")?.value;
    const day = parts.find(part => part.type === "day")?.value;

    if (!year || !month || !day) {
        throw new Error("Gagal mengonversi tanggal diagnosis.");
    }

    return `${year}-${month}-${day}`;
}

function calculateUsiaHst(tanggalMulaiTanam: string): number | null {
    const startTime = Date.parse(
        `${tanggalMulaiTanam}T00:00:00.000Z`
    );

    const todayTime = Date.parse(
        `${getTodayJakarta()}T00:00:00.000Z`
    );

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(todayTime) ||
        todayTime < startTime
    ) {
        return null;
    }

    return Math.floor((todayTime - startTime) / 86_400_000);
}

function getStatusKeyakinan(
    confidence: number
): (typeof STATUS_KEYAKINAN)[number] {
    if (confidence >= 0.8) return "tinggi";
    if (confidence >= 0.5) return "sedang";
    return "rendah";
}

function isValidScheduleSuggestion(value: unknown): boolean {
    if (value === null) return true;

    if (!isRecord(value)) return false;

    return (
        typeof value.judul_tugas === "string" &&
        value.judul_tugas.trim().length > 0 &&
        isValidDate(value.tanggal_disarankan) &&
        isOneOf(PRIORITAS, value.prioritas)
    );
}

function getDisclaimer(language: string): string {
    if (language === "en") {
        return "This result is AI-assisted and does not replace an agricultural extension officer. For pesticide dosage, consult your local agricultural extension officer.";
    }

    return "Hasil ini bantuan AI dan bukan pengganti penyuluh. Untuk dosis pestisida, konsultasikan dengan PPL setempat.";
}

// ============================================
// POST /api/v1/diagnosa
// Menganalisis foto tanaman melalui AI Agent
// dan menyimpan hasilnya melalui backend.
// ============================================

router.post(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const {
            userId,
            accessToken,
            supabase
        } = authReq.authContext;

        try {
            const body: unknown = req.body;

            if (!isRecord(body)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Data diagnosis tidak valid."
                );
            }

            const allowedFields = [
                "lahan_id",
                "image_url",
                "fase_tanam",
                "usia_hst",
                "catatan_petani"
            ];

            if (
                Object.keys(body).length === 0 ||
                Object.keys(body).some(
                    key => !allowedFields.includes(key)
                )
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Data diagnosis mengandung field yang tidak diizinkan."
                );
            }

            const lahanId = body.lahan_id;
            const imageUrl = body.image_url;

            if (
                typeof lahanId !== "string" ||
                !isValidUuid(lahanId)
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "ID lahan tidak valid."
                );
            }

            if (
                typeof imageUrl !== "string" ||
                !imageUrl.trim() ||
                imageUrl.length > 4096
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "URL foto wajib diisi dan harus valid."
                );
            }

            let requestedFase: string | null = null;

            if (
                body.fase_tanam !== undefined &&
                body.fase_tanam !== null
            ) {
                if (!isOneOf(FASE_TANAM, body.fase_tanam)) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Fase tanam tidak valid."
                    );
                }

                requestedFase = body.fase_tanam;
            }

            let requestedUsia: number | null = null;

            if (
                body.usia_hst !== undefined &&
                body.usia_hst !== null
            ) {
                if (
                    typeof body.usia_hst !== "number" ||
                    !Number.isInteger(body.usia_hst) ||
                    body.usia_hst < 0
                ) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Usia tanaman harus berupa bilangan bulat minimal 0."
                    );
                }

                requestedUsia = body.usia_hst;
            }

            let catatanPetani: string | null = null;

            if (
                body.catatan_petani !== undefined &&
                body.catatan_petani !== null
            ) {
                if (
                    typeof body.catatan_petani !== "string" ||
                    body.catatan_petani.length > 2000
                ) {
                    return sendError(
                        res,
                        422,
                        "VALIDATION_ERROR",
                        "Catatan petani harus berupa teks maksimal 2000 karakter."
                    );
                }

                catatanPetani =
                    body.catatan_petani.trim() || null;
            }

            // 1. Periksa kepemilikan lahan menggunakan JWT pengguna.
            const { data: lahan, error: lahanError } = await supabase
                .from("lahan")
                .select(
                    "id, archived_at, nama_lahan, provinsi, kabupaten, kecamatan, desa, kode_adm4, komoditas, varietas_padi, tanggal_mulai_tanam, fase_tanam"
                )
                .eq("id", lahanId)
                .eq("user_id", userId)
                .maybeSingle();

            if (lahanError) {
                console.error(
                    "Gagal memeriksa lahan diagnosis:",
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
                    "Lahan sudah diarsipkan dan tidak dapat didiagnosis."
                );
            }

            // 2. Ambil bahasa dari profil pengguna.
            const { data: profile, error: profileError } = await supabase
                .from("profiles")
                .select("bahasa")
                .eq("id", userId)
                .maybeSingle();

            if (profileError) {
                console.error(
                    "Gagal mengambil bahasa profil:",
                    profileError.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mengambil pengaturan bahasa."
                );
            }

            if (!profile) {
                return sendError(
                    res,
                    404,
                    "PROFIL_NOT_FOUND",
                    "Profil pengguna tidak ditemukan."
                );
            }

            const bahasa = profile.bahasa === "en" ? "en" : "id";

            // 3. Tentukan usia dan fase tanaman (selalu hitung dinamis dari HST bila tidak diminta eksplisit).
            const usiaHst = requestedUsia ??
                calculateUsiaHst(lahan.tanggal_mulai_tanam);

            const faseTanam =
                requestedFase !== undefined && requestedFase !== null
                    ? requestedFase
                    : deriveFaseTanamFromHst(usiaHst);

            if (!isOneOf(FASE_TANAM, faseTanam)) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Fase tanam tidak valid."
                );
            }

            // 4. Pastikan foto berasal dari bucket dan folder pengguna.
            const supabaseUrl = process.env.SUPABASE_URL;

            if (!supabaseUrl) {
                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Konfigurasi Supabase belum lengkap."
                );
            }

            const imagePath = extractOwnedPadiImagePath(
                imageUrl.trim(),
                supabaseUrl,
                userId
            );

            if (!imagePath) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Foto harus berupa signed URL dari bucket padi milik akun Anda."
                );
            }

            // 5. Buat signed URL baru menggunakan autentikasi pengguna.
            const { data: signedImage, error: signedImageError } =
                await supabase.storage
                    .from("padi")
                    .createSignedUrl(imagePath, 900);

            if (signedImageError || !signedImage) {
                console.error(
                    "Foto diagnosis tidak dapat diakses:",
                    signedImageError?.message
                );

                return sendError(
                    res,
                    422,
                    "IMAGE_UNREADABLE",
                    "Foto tidak dapat diakses. Silakan unggah ulang foto."
                );
            }

            // 6. Pastikan konfigurasi AI Agent tersedia.
            const aiAgentUrl = process.env.AI_AGENT_URL?.trim();
            const internalApiKey = process.env.INTERNAL_API_KEY;



            if (!aiAgentUrl || !internalApiKey) {
                console.error(
                    "AI_AGENT_URL atau INTERNAL_API_KEY belum dikonfigurasi."
                );

                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Layanan diagnosa sedang belum tersedia."
                );
            }

            const lokasiNama =
                `${lahan.kecamatan}, ${lahan.kabupaten}`;

            const agentPayload = {
                konteks_lahan: {
                    lahan_id: lahan.id,
                    komoditas: lahan.komoditas,
                    varietas: lahan.varietas_padi,
                    fase_tanam: faseTanam,
                    usia_hst: usiaHst,
                    lokasi_nama: lokasiNama,
                    kode_adm4: lahan.kode_adm4,
                    bahasa
                },
                image_url: signedImage.signedUrl,
                catatan_petani: catatanPetani
            };

            // 7. Panggil AI Agent dengan JWT pengguna dan internal key.
            let agentResponse: globalThis.Response;

            try {
                agentResponse = await fetch(
                    `${aiAgentUrl.replace(/\/+$/, "")}/agent/diagnosa`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${accessToken}`,
                            "X-Internal-Key": internalApiKey
                        },
                        body: JSON.stringify(agentPayload),
                        signal: AbortSignal.timeout(60_000)
                    }
                );
            } catch (error) {
                console.error(
                    "AI Agent tidak dapat dihubungi:",
                    error instanceof Error ? error.message : "Unknown error"
                );

                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Layanan diagnosa sedang sibuk. Coba lagi sebentar."
                );
            }

            let agentBody: unknown;

            try {
                agentBody = await agentResponse.json();
            } catch {
                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Respons layanan diagnosa tidak valid."
                );
            }

            if (
                !agentResponse.ok ||
                !isRecord(agentBody) ||
                agentBody.status !== "success" ||
                !isRecord(agentBody.data)
            ) {
                const agentError = isRecord(agentBody) &&
                    isRecord(agentBody.error)
                    ? agentBody.error
                    : null;

                if (agentError?.code === "IMAGE_UNREADABLE") {
                    return sendError(
                        res,
                        422,
                        "IMAGE_UNREADABLE",
                        "Foto tidak bisa dibaca. Mohon kirim ulang."
                    );
                }

                console.error(
                    "AI Agent mengembalikan kegagalan:",
                    agentResponse.status,
                    agentError?.code ?? "UNKNOWN_ERROR"
                );

                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Layanan diagnosa sedang sibuk. Coba lagi sebentar."
                );
            }

            // 8. Validasi hasil dari AI Agent sebelum disimpan.
            const agentData = agentBody.data;
            const detection = agentData.hasil_deteksi;

            if (!isRecord(detection)) {
                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Hasil deteksi dari AI tidak valid."
                );
            }

            const normalizedOptId = isOneOf(OPT_IDS, detection.opt_id)
                ? detection.opt_id
                : "tidak_dikenali";

            if (
                typeof detection.nama_opt !== "string" ||
                !detection.nama_opt.trim() ||
                detection.nama_opt.length > 150 ||
                !isOneOf(KATEGORI, detection.kategori) ||
                typeof detection.tingkat_keyakinan !== "number" ||
                !Number.isFinite(detection.tingkat_keyakinan) ||
                detection.tingkat_keyakinan < 0 ||
                detection.tingkat_keyakinan > 1 ||
                typeof detection.perlu_foto_ulang !== "boolean" ||
                typeof detection.rujuk_penyuluh !== "boolean"
            ) {
                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Struktur hasil deteksi dari AI tidak sesuai kontrak."
                );
            }

            const pesanFoto = detection.pesan_foto_ulang ?? null;
            const alasanRujukan = detection.alasan_rujukan ?? null;

            if (
                (pesanFoto !== null && typeof pesanFoto !== "string") ||
                (alasanRujukan !== null &&
                    typeof alasanRujukan !== "string")
            ) {
                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Informasi tindak lanjut dari AI tidak valid."
                );
            }

            // Bulatkan ke 3 desimal agar selaras dengan NUMERIC(4,3) CHECK constraint Postgres
            const confidence =
                Math.round(detection.tingkat_keyakinan * 1000) / 1000;
            const statusKeyakinan = getStatusKeyakinan(confidence);
            const confidenceRendah = statusKeyakinan === "rendah";

            // Terapkan aturan database untuk keyakinan rendah.
            const perluFotoUlang = confidenceRendah
                ? true
                : detection.perlu_foto_ulang;

            const rujukPenyuluh = confidenceRendah
                ? true
                : detection.rujuk_penyuluh;

            const pesanFotoUlang = confidenceRendah
                ? (
                    typeof pesanFoto === "string" && pesanFoto.trim()
                        ? pesanFoto.trim()
                        : "Foto belum cukup jelas. Mohon foto ulang dengan pencahayaan yang baik."
                )
                : pesanFoto;

            const alasanRujukanFinal = confidenceRendah
                ? (
                    typeof alasanRujukan === "string" && alasanRujukan.trim()
                        ? alasanRujukan.trim()
                        : "Tingkat keyakinan AI di bawah 0.50. Konsultasikan dengan penyuluh."
                )
                : alasanRujukan;

            const rawRecommendations = agentData.rekomendasi_pht;
            const normalizedRecs = Array.isArray(rawRecommendations)
                ? rawRecommendations
                    .filter(
                        (item): item is string =>
                            typeof item === "string" && item.trim().length > 0
                    )
                    .map(item => item.trim())
                : [];

            if (!confidenceRendah && !Array.isArray(rawRecommendations)) {
                return sendError(
                    res,
                    503,
                    "AI_UNAVAILABLE",
                    "Rekomendasi PHT dari AI tidak valid."
                );
            }

            const rawPhtList = confidenceRendah ? [] : normalizedRecs;
            const phtGuardrail = enforcePesticideGuardrailList(
                rawPhtList,
                bahasa
            );
            const rekomendasiPht = phtGuardrail.sanitizedItems;

            // Validasi analisis_cuaca secara fleksibel; degradasi ke null jika parsial/invalid
            const rawAnalisisCuaca = agentData.analisis_cuaca ?? null;
            let analisisCuaca: Record<string, unknown> | null = null;
            if (isRecord(rawAnalisisCuaca)) {
                const hasCoreFields =
                    typeof rawAnalisisCuaca.lokasi === "string" &&
                    typeof rawAnalisisCuaca.kondisi === "string" &&
                    typeof rawAnalisisCuaca.suhu_celcius === "number" &&
                    Number.isFinite(rawAnalisisCuaca.suhu_celcius) &&
                    typeof rawAnalisisCuaca.kelembapan_persen === "number" &&
                    Number.isFinite(rawAnalisisCuaca.kelembapan_persen);
                if (hasCoreFields) {
                    const rawCurah = rawAnalisisCuaca.curah_hujan_mm;
                    analisisCuaca = {
                        lokasi: rawAnalisisCuaca.lokasi,
                        kondisi: rawAnalisisCuaca.kondisi,
                        suhu_celcius: rawAnalisisCuaca.suhu_celcius,
                        kelembapan_persen: rawAnalisisCuaca.kelembapan_persen,
                        curah_hujan_mm:
                            typeof rawCurah === "number" && Number.isFinite(rawCurah)
                                ? rawCurah
                                : null,
                        sumber:
                            typeof rawAnalisisCuaca.sumber === "string" &&
                            rawAnalisisCuaca.sumber.trim()
                                ? rawAnalisisCuaca.sumber
                                : "BMKG",
                        diperbarui_pada:
                            typeof rawAnalisisCuaca.diperbarui_pada === "string" &&
                            rawAnalisisCuaca.diperbarui_pada.trim()
                                ? rawAnalisisCuaca.diperbarui_pada
                                : new Date().toISOString(),
                        dampak_ke_tanaman:
                            typeof rawAnalisisCuaca.dampak_ke_tanaman === "string"
                                ? rawAnalisisCuaca.dampak_ke_tanaman
                                : ""
                    };
                }
            }

            // Degradasi saran_jadwal_baru ke null jika tidak valid, tanggal lampau, atau keyakinan rendah
            const rawSaranJadwal = confidenceRendah
                ? null
                : (agentData.saran_jadwal_baru ?? null);
            let saranJadwal: {
                judul_tugas: string;
                tanggal_disarankan: string;
                prioritas: (typeof PRIORITAS)[number];
            } | null = null;
            let scheduleGuardrailTriggered = false;

            if (
                rawSaranJadwal !== null &&
                isValidScheduleSuggestion(rawSaranJadwal) &&
                isRecord(rawSaranJadwal)
            ) {
                const todayWib = getTodayJakarta();
                const suggestedDate = rawSaranJadwal.tanggal_disarankan as string;
                const safeDate = suggestedDate >= todayWib ? suggestedDate : todayWib;
                const titleGuardrail = enforcePesticideGuardrail(
                    (rawSaranJadwal.judul_tugas as string).trim(),
                    bahasa,
                    { includeFooter: false }
                );
                if (titleGuardrail.triggered) {
                    scheduleGuardrailTriggered = true;
                }
                saranJadwal = {
                    judul_tugas: titleGuardrail.sanitizedText.slice(0, 160),
                    tanggal_disarankan: safeDate,
                    prioritas: rawSaranJadwal.prioritas as (typeof PRIORITAS)[number]
                };
            }

            const anyGuardrailTriggered =
                phtGuardrail.triggered || scheduleGuardrailTriggered;
            const rujukPenyuluhFinal =
                rujukPenyuluh || anyGuardrailTriggered;
            const alasanRujukanSafe =
                anyGuardrailTriggered && !alasanRujukanFinal
                    ? bahasa === "en"
                        ? "Recommendation involves chemical control; consult your local agricultural extension officer (PPL) for safe dosage."
                        : "Rekomendasi melibatkan pengendalian kimiawi; konsultasikan takaran aman dengan PPL setempat."
                    : alasanRujukanFinal;

            const jejakTool = parseToolTrace(agentData.jejak_tool);
            if (anyGuardrailTriggered) {
                jejakTool.push({
                    tool: "guardrail_pestisida",
                    label: "Guardrail Anti-Dosis Pestisida",
                    status: "fallback",
                    durasi_ms: 1,
                    ringkasan: "Takaran pestisida disensor otomatis dan rujukan PPL diaktifkan.",
                    sumber: "Deterministic Safety Guardrail"
                });
            }

            // 9. Simpan hasil diagnosis hanya melalui backend tepercaya.
            const disclaimer = getDisclaimer(bahasa);

            const { data: savedDiagnosa, error: saveError } =
                await supabaseAdmin
                    .from("diagnosa")
                    .insert({
                        user_id: userId,
                        lahan_id: lahanId,
                        image_path: imagePath,
                        fase_tanam: faseTanam,
                        usia_hst: usiaHst,
                        catatan_petani: catatanPetani,
                        nama_opt: detection.nama_opt.trim(),
                        opt_id: normalizedOptId,
                        kategori: detection.kategori,
                        tingkat_keyakinan: confidence,
                        status_keyakinan: statusKeyakinan,
                        perlu_foto_ulang: perluFotoUlang,
                        pesan_foto_ulang: pesanFotoUlang,
                        rujuk_penyuluh: rujukPenyuluhFinal,
                        alasan_rujukan: alasanRujukanSafe,
                        analisis_cuaca: analisisCuaca,
                        rekomendasi_pht: rekomendasiPht,
                        disclaimer
                    })
                    .select("id, created_at")
                    .single();

            if (saveError || !savedDiagnosa) {
                console.error(
                    "Gagal menyimpan hasil diagnosis:",
                    saveError?.message
                );

                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Hasil diagnosis sudah diterima, tetapi gagal disimpan."
                );
            }

            // 10. Kirim hasil sesuai kontrak endpoint frontend.
            return res.status(201).json({
                status: "success",
                data: {
                    diagnosa_id: savedDiagnosa.id,
                    tanggal: getJakartaDate(savedDiagnosa.created_at),
                    hasil_deteksi: {
                        nama_opt: detection.nama_opt.trim(),
                        opt_id: normalizedOptId,
                        kategori: detection.kategori,
                        tingkat_keyakinan: confidence,
                        status_keyakinan: statusKeyakinan,
                        perlu_foto_ulang: perluFotoUlang,
                        pesan_foto_ulang: pesanFotoUlang,
                        rujuk_penyuluh: rujukPenyuluhFinal,
                        alasan_rujukan: alasanRujukanSafe
                    },
                    analisis_cuaca: analisisCuaca,
                    rekomendasi_pht: rekomendasiPht,
                    saran_jadwal_baru: saranJadwal,
                    jejak_tool: jejakTool,
                    disclaimer
                }
            });

        } catch (error) {
            console.error(
                "Kesalahan POST diagnosa:",
                error instanceof Error ? error.message : "Unknown error"
            );

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan pada proses diagnosis."
            );
        }
    }
);

export default router;
