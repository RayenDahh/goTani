import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";
import { supabaseAdmin } from "../lib/supabaseAdmin.js";
import { parseAgentActions } from "../lib/agentActions.js";
import {
    enforcePesticideGuardrail,
    enforcePesticideGuardrailOnActions
} from "../lib/pesticideGuardrail.js";
import { parseToolTrace } from "../lib/toolTrace.js";
import { extractOwnedPadiImagePath } from "../lib/ownedPadiImage.js";

const router = Router();
const MAX_MESSAGE_LENGTH = 4_000;
const MAX_HISTORY_MESSAGES = 20;

function getAsistenDisclaimer(language: "id" | "en"): string {
    if (language === "en") {
        return "This answer is AI-assisted and does not replace an agricultural extension officer.";
    }
    return "Jawaban ini bantuan AI dan bukan pengganti penyuluh.";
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

interface LahanRow {
    id: string;
    nama_lahan: string;
    komoditas: string;
    varietas_padi: string | null;
    kecamatan: string;
    kabupaten: string;
    kode_adm4: string;
    tanggal_mulai_tanam: string;
    fase_tanam: string | null;
    archived_at: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function isUuid(value: unknown): value is string {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
            .test(value)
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

function calculateUsiaHst(tanggalMulaiTanam: string): number | null {
    const startTime = Date.parse(`${tanggalMulaiTanam}T00:00:00.000Z`);
    const todayTime = Date.parse(`${getTodayJakarta()}T00:00:00.000Z`);

    if (
        !Number.isFinite(startTime) ||
        !Number.isFinite(todayTime) ||
        todayTime < startTime
    ) {
        return null;
    }

    return Math.floor((todayTime - startTime) / 86_400_000);
}

async function getConversationMessages(
    supabase: AuthenticatedRequest["authContext"]["supabase"],
    conversationId: string,
    limit: number
) {
    return supabase
        .from("pesan_percakapan")
        .select(
            "id, peran, teks, tingkat_keyakinan, rujuk_penyuluh, aksi_disarankan, jejak_tool, disclaimer, created_at"
        )
        .eq("percakapan_id", conversationId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit);
}

router.get(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, supabase } = authReq.authContext;
        const lahanId = req.query.lahan_id;

        if (!isUuid(lahanId)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "lahan_id wajib berupa UUID."
            );
        }

        const { data: lahan, error: lahanError } = await supabase
            .from("lahan")
            .select("id")
            .eq("id", lahanId)
            .eq("user_id", userId)
            .is("archived_at", null)
            .maybeSingle();

        if (lahanError) {
            console.error("Gagal memvalidasi lahan untuk riwayat asisten:", lahanError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil riwayat asisten.");
        }

        if (!lahan) {
            return sendError(res, 404, "LAHAN_NOT_FOUND", "Data lahan tidak ditemukan.");
        }

        const { data: conversation, error: conversationError } = await supabase
            .from("percakapan")
            .select("id")
            .eq("user_id", userId)
            .eq("lahan_id", lahanId)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();

        if (conversationError) {
            console.error("Gagal mengambil percakapan asisten:", conversationError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil riwayat asisten.");
        }

        if (!conversation) {
            return res.json({
                status: "success",
                data: {
                    percakapan_id: null,
                    pesan: []
                }
            });
        }

        const { data: messages, error: messagesError } =
            await getConversationMessages(
                supabase,
                conversation.id,
                MAX_HISTORY_MESSAGES * 2
            );

        if (messagesError) {
            console.error("Gagal mengambil pesan asisten:", messagesError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil riwayat asisten.");
        }

        return res.json({
            status: "success",
            data: {
                percakapan_id: conversation.id,
                pesan: (messages ?? [])
                    .reverse()
                    .map((message: {
                        id: string;
                        peran: "petani" | "asisten";
                        teks: string;
                        tingkat_keyakinan: number | null;
                        rujuk_penyuluh: boolean;
                        aksi_disarankan: unknown;
                        jejak_tool: unknown;
                        disclaimer: string | null;
                        created_at: string;
                    }) => ({
                        id: message.id,
                        peran: message.peran,
                        teks: message.teks,
                        metadata: {
                            tingkat_keyakinan: message.tingkat_keyakinan,
                            rujuk_penyuluh: message.rujuk_penyuluh,
                            aksi_disarankan: message.aksi_disarankan,
                            jejak_tool: parseToolTrace(message.jejak_tool),
                            disclaimer: message.disclaimer
                        },
                        created_at: message.created_at
                    }))
            }
        });
    }
);

router.post(
    "/",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, accessToken, supabase } = authReq.authContext;
        const body: unknown = req.body;

        if (!isRecord(body)) {
            return sendError(res, 422, "VALIDATION_ERROR", "Body request tidak valid.");
        }

        const lahanId = body.lahan_id;
        const conversationId = body.percakapan_id;
        const message = body.pesan;
        const imageUrl = body.image_url;

        if (!isUuid(lahanId)) {
            return sendError(res, 422, "VALIDATION_ERROR", "lahan_id wajib berupa UUID.");
        }

        if (
            typeof message !== "string" ||
            !message.trim() ||
            message.trim().length > MAX_MESSAGE_LENGTH
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                `pesan wajib diisi dan maksimal ${MAX_MESSAGE_LENGTH} karakter.`
            );
        }

        if (
            conversationId !== undefined &&
            conversationId !== null &&
            !isUuid(conversationId)
        ) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "percakapan_id tidak valid."
            );
        }

        if (
            imageUrl !== undefined &&
            imageUrl !== null &&
            (typeof imageUrl !== "string" || imageUrl.length > 4_096)
        ) {
            return sendError(res, 422, "VALIDATION_ERROR", "image_url tidak valid.");
        }

        const aiAgentUrl = process.env.AI_AGENT_URL?.trim();
        const internalApiKey = process.env.INTERNAL_API_KEY;

        if (!aiAgentUrl || !internalApiKey) {
            return sendError(
                res,
                503,
                "AI_UNAVAILABLE",
                "Layanan asisten belum dikonfigurasi."
            );
        }

        const { data: lahan, error: lahanError } = await supabase
            .from("lahan")
            .select(
                "id, nama_lahan, komoditas, varietas_padi, kecamatan, kabupaten, kode_adm4, tanggal_mulai_tanam, fase_tanam, archived_at"
            )
            .eq("id", lahanId)
            .eq("user_id", userId)
            .is("archived_at", null)
            .maybeSingle<LahanRow>();

        if (lahanError) {
            console.error("Gagal mengambil lahan untuk asisten:", lahanError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil data lahan.");
        }

        if (!lahan) {
            return sendError(res, 404, "LAHAN_NOT_FOUND", "Data lahan tidak ditemukan.");
        }

        const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("bahasa")
            .eq("id", userId)
            .maybeSingle();

        if (profileError) {
            console.error("Gagal mengambil bahasa profil untuk asisten:", profileError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil profil pengguna.");
        }

        if (!profile) {
            return sendError(res, 404, "PROFIL_NOT_FOUND", "Profil pengguna tidak ditemukan.");
        }

        let imagePath: string | null = null;
        let signedImageUrl: string | null = null;

        if (typeof imageUrl === "string" && imageUrl.trim()) {
            const supabaseUrl = process.env.SUPABASE_URL;

            if (!supabaseUrl) {
                return sendError(res, 500, "INTERNAL_ERROR", "Konfigurasi Supabase belum lengkap.");
            }

            imagePath = extractOwnedPadiImagePath(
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

            const { data: signedImage, error: signedImageError } =
                await supabase.storage
                    .from("padi")
                    .createSignedUrl(imagePath, 900);

            if (signedImageError || !signedImage) {
                console.error(
                    "Foto percakapan tidak dapat diakses:",
                    signedImageError?.message
                );
                return sendError(
                    res,
                    422,
                    "IMAGE_UNREADABLE",
                    "Foto tidak dapat diakses. Silakan unggah ulang foto."
                );
            }

            signedImageUrl = signedImage.signedUrl;
        }

        let existingConversationId: string | null = null;
        let historyRows: Array<{ peran: string; teks: string }> = [];

        if (typeof conversationId === "string") {
            const { data: conversation, error: conversationError } =
                await supabase
                    .from("percakapan")
                    .select("id")
                    .eq("id", conversationId)
                    .eq("user_id", userId)
                    .eq("lahan_id", lahanId)
                    .maybeSingle();

            if (conversationError) {
                console.error("Gagal memvalidasi percakapan:", conversationError.message);
                return sendError(res, 500, "INTERNAL_ERROR", "Gagal memvalidasi percakapan.");
            }

            if (!conversation) {
                return sendError(
                    res,
                    404,
                    "CONVERSATION_NOT_FOUND",
                    "Percakapan tidak ditemukan."
                );
            }

            existingConversationId = conversation.id;

            const { data: history, error: historyError } =
                await getConversationMessages(
                    supabase,
                    conversation.id,
                    MAX_HISTORY_MESSAGES
                );

            if (historyError) {
                console.error("Gagal mengambil konteks percakapan:", historyError.message);
                return sendError(res, 500, "INTERNAL_ERROR", "Gagal mengambil riwayat percakapan.");
            }

            historyRows = (history ?? [])
                .reverse()
                .map((item: { peran: string; teks: string }) => ({
                    peran: item.peran,
                    teks: item.teks
                }));
        }

        const bahasa = profile.bahasa === "en" ? "en" : "id";
        const disclaimer = getAsistenDisclaimer(bahasa);
        const usiaHst = calculateUsiaHst(lahan.tanggal_mulai_tanam);
        const derivedFase = deriveFaseTanam(usiaHst);

        let agentResponse: globalThis.Response;

        try {
            agentResponse = await fetch(
                `${aiAgentUrl.replace(/\/+$/, "")}/agent/chat`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${accessToken}`,
                        "X-Internal-Key": internalApiKey
                    },
                    body: JSON.stringify({
                        konteks_lahan: {
                            lahan_id: lahan.id,
                            komoditas: lahan.komoditas,
                            varietas: lahan.varietas_padi,
                            fase_tanam: derivedFase,
                            usia_hst: usiaHst,
                            lokasi_nama: `${lahan.kecamatan}, ${lahan.kabupaten}`,
                            kode_adm4: lahan.kode_adm4,
                            bahasa
                        },
                        riwayat_percakapan: historyRows,
                        pesan: message.trim(),
                        image_url: signedImageUrl
                    }),
                    signal: AbortSignal.timeout(60_000)
                }
            );
        } catch (error) {
            console.error(
                "AI Agent chat tidak dapat dihubungi:",
                error instanceof Error ? error.message : "Unknown error"
            );
            return sendError(
                res,
                503,
                "AI_UNAVAILABLE",
                "Asisten sedang sibuk. Coba lagi sebentar."
            );
        }

        if (!agentResponse.ok) {
            console.error(
                "AI Agent chat mengembalikan HTTP:",
                agentResponse.status
            );
            return sendError(
                res,
                agentResponse.status === 401 ? 503 : 502,
                "AI_UNAVAILABLE",
                "Asisten sedang sibuk. Coba lagi sebentar."
            );
        }

        let agentBody: unknown;
        try {
            agentBody = await agentResponse.json();
        } catch {
            return sendError(
                res,
                502,
                "AI_UNAVAILABLE",
                "Respons asisten tidak valid."
            );
        }

        const balasan =
            isRecord(agentBody) && isRecord(agentBody.data)
                ? agentBody.data.balasan
                : null;
        const rawActions =
            isRecord(balasan)
                ? (parseAgentActions(balasan.aksi_disarankan ?? []) ?? [])
                : [];
        const confidence =
            isRecord(balasan) &&
            typeof balasan.tingkat_keyakinan === "number" &&
            Number.isFinite(balasan.tingkat_keyakinan)
                ? Math.max(0, Math.min(1, balasan.tingkat_keyakinan))
                : null;

        if (
            !isRecord(balasan) ||
            typeof balasan.teks !== "string" ||
            !balasan.teks.trim()
        ) {
            console.error("AI Agent mengembalikan bentuk balasan yang tidak valid.");
            return sendError(
                res,
                502,
                "AI_UNAVAILABLE",
                "Respons asisten tidak valid."
            );
        }

        const textGuardrail = enforcePesticideGuardrail(
            balasan.teks.trim(),
            bahasa
        );
        const actionGuardrail = enforcePesticideGuardrailOnActions(
            rawActions,
            bahasa
        );
        const guardrailTriggered =
            textGuardrail.triggered || actionGuardrail.triggered;

        const normalizedReply = {
            teks: textGuardrail.sanitizedText,
            tingkat_keyakinan: confidence,
            rujuk_penyuluh:
                Boolean(balasan.rujuk_penyuluh) || guardrailTriggered,
            aksi_disarankan: actionGuardrail.sanitizedActions
        };

        const jejakTool = isRecord(agentBody) && isRecord(agentBody.data)
            ? parseToolTrace(agentBody.data.jejak_tool)
            : [];

        if (guardrailTriggered) {
            jejakTool.push({
                tool: "guardrail_pestisida",
                label: "Guardrail Anti-Dosis Pestisida",
                status: "fallback",
                durasi_ms: 1,
                ringkasan: "Takaran pestisida disensor otomatis dan rujukan PPL diaktifkan.",
                sumber: "Deterministic Safety Guardrail"
            });
        }

        // Simpan percakapan + pasangan pesan hanya setelah respons AI valid
        // agar kegagalan/retry tidak meninggalkan pesan petani yatim di DB.
        let conversationIdForRequest = existingConversationId;
        if (!conversationIdForRequest) {
            const { data: newConversation, error: createConversationError } =
                await supabaseAdmin
                    .from("percakapan")
                    .insert({
                        user_id: userId,
                        lahan_id: lahanId,
                        judul: message.trim().slice(0, 100)
                    })
                    .select("id")
                    .single();

            if (createConversationError || !newConversation) {
                console.error(
                    "Gagal membuat percakapan asisten:",
                    createConversationError?.message
                );
                return sendError(res, 500, "INTERNAL_ERROR", "Gagal memulai percakapan.");
            }

            conversationIdForRequest = newConversation.id;
        }

        const { error: userMessageError } = await supabaseAdmin
            .from("pesan_percakapan")
            .insert({
                percakapan_id: conversationIdForRequest,
                user_id: userId,
                peran: "petani",
                teks: message.trim(),
                image_path: imagePath
            });

        if (userMessageError) {
            console.error("Gagal menyimpan pesan petani:", userMessageError.message);
            return sendError(res, 500, "INTERNAL_ERROR", "Gagal menyimpan pesan.");
        }

        const { error: assistantMessageError } = await supabaseAdmin
            .from("pesan_percakapan")
            .insert({
                percakapan_id: conversationIdForRequest,
                user_id: userId,
                peran: "asisten",
                teks: normalizedReply.teks,
                tingkat_keyakinan: normalizedReply.tingkat_keyakinan,
                rujuk_penyuluh: normalizedReply.rujuk_penyuluh,
                aksi_disarankan: normalizedReply.aksi_disarankan,
                jejak_tool: jejakTool,
                disclaimer
            });

        if (assistantMessageError) {
            console.error("Gagal menyimpan balasan asisten:", assistantMessageError.message);
            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Balasan asisten gagal disimpan."
            );
        }

        const { error: updateConversationError } = await supabaseAdmin
            .from("percakapan")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", conversationIdForRequest)
            .eq("user_id", userId)
            .eq("lahan_id", lahanId);

        if (updateConversationError) {
            console.error("Gagal memperbarui waktu percakapan:", updateConversationError.message);
            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Riwayat percakapan gagal diperbarui."
            );
        }

        return res.json({
            status: "success",
            data: {
                percakapan_id: conversationIdForRequest,
                balasan: normalizedReply,
                jejak_tool: jejakTool,
                disclaimer
            }
        });
    }
);

export default router;
