import { Router, type Request, type Response } from "express";

import {
    requireAuth,
    type AuthenticatedRequest
} from "../middleware/requireAuth.js";
import { parseAgentActions } from "../lib/agentActions.js";
import {
    enforcePesticideGuardrail,
    enforcePesticideGuardrailList,
    enforcePesticideGuardrailOnActions
} from "../lib/pesticideGuardrail.js";
import { parseToolTrace } from "../lib/toolTrace.js";

const router = Router();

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
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            value
        )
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

    const year = parts.find(p => p.type === "year")?.value ?? "2026";
    const month = parts.find(p => p.type === "month")?.value ?? "01";
    const day = parts.find(p => p.type === "day")?.value ?? "01";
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

// ============================================
// POST /api/v1/asisten/optimasi-jadwal
// Proactive Agentic Workflow:
// Agen AI mengecek jadwal aktif lahan, cuaca BMKG 3 hari,
// riwayat diagnosa, dan RAG PHT, lalu mengusulkan reschedule
// (`ubah_jadwal`) dan/atau jadwal pemantauan baru (`buat_jadwal`).
// ============================================

router.post(
    "/optimasi-jadwal",
    requireAuth,
    async (req: Request, res: Response) => {
        const authReq = req as AuthenticatedRequest;
        const { userId, accessToken, supabase } = authReq.authContext;
        const body: unknown = req.body;

        if (!isRecord(body) || !isUuid(body.lahan_id)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "lahan_id wajib berupa UUID yang valid."
            );
        }

        const lahanId = body.lahan_id;
        const aiAgentUrl = process.env.AI_AGENT_URL?.trim();
        const internalApiKey = process.env.INTERNAL_API_KEY;

        if (!aiAgentUrl || !internalApiKey) {
            return sendError(
                res,
                503,
                "AI_UNAVAILABLE",
                "Layanan optimasi jadwal AI belum dikonfigurasi."
            );
        }

        const { data: lahanData, error: lahanError } = await supabase
            .from("lahan")
            .select(
                "id, nama_lahan, komoditas, varietas_padi, kecamatan, kabupaten, kode_adm4, tanggal_mulai_tanam, fase_tanam, archived_at"
            )
            .eq("id", lahanId)
            .eq("user_id", userId)
            .maybeSingle();

        if (lahanError) {
            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Gagal mengambil data lahan."
            );
        }

        const lahan = lahanData as unknown as LahanRow | null;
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
                "Lahan sudah diarsipkan."
            );
        }

        const { data: profile } = await supabase
            .from("profiles")
            .select("bahasa")
            .eq("id", userId)
            .maybeSingle();

        const bahasa = profile?.bahasa === "en" ? "en" : "id";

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

        let agentResponse: globalThis.Response;
        try {
            agentResponse = await fetch(
                `${aiAgentUrl.replace(/\/+$/, "")}/agent/optimasi-jadwal`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${accessToken}`,
                        "X-Internal-Key": internalApiKey
                    },
                    body: JSON.stringify({
                        konteks_lahan: {
                            lahan_id: lahan.id,
                            nama_lahan: lahan.nama_lahan,
                            komoditas: lahan.komoditas,
                            varietas: lahan.varietas_padi,
                            fase_tanam: derivedFase,
                            usia_hst: usiaHst,
                            lokasi_nama: `${lahan.kecamatan}, ${lahan.kabupaten}`,
                            kode_adm4: lahan.kode_adm4,
                            bahasa
                        }
                    }),
                    signal: AbortSignal.timeout(60_000)
                }
            );
        } catch (error) {
            console.error(
                "[OPTIMASI JADWAL] AI Agent tidak dapat dihubungi:",
                error instanceof Error ? error.message : "Unknown error"
            );
            return sendError(
                res,
                503,
                "AI_UNAVAILABLE",
                "Agen AI sedang sibuk. Coba lagi sebentar."
            );
        }

        if (!agentResponse.ok) {
            console.error(
                "[OPTIMASI JADWAL] AI Agent HTTP:",
                agentResponse.status
            );
            return sendError(
                res,
                agentResponse.status === 401 ? 503 : 502,
                "AI_UNAVAILABLE",
                "Agen AI gagal mengoptimasi jadwal."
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
                "Respons optimasi AI tidak valid."
            );
        }

        const data =
            isRecord(agentBody) && isRecord(agentBody.data)
                ? agentBody.data
                : null;

        if (!data || typeof data.ringkasan !== "string" || !data.ringkasan.trim()) {
            return sendError(
                res,
                502,
                "AI_UNAVAILABLE",
                "Struktur hasil optimasi jadwal AI tidak valid."
            );
        }

        const rawKonflik = Array.isArray(data.konflik_terdeteksi)
            ? data.konflik_terdeteksi
                  .filter(
                      (item): item is string =>
                          typeof item === "string" && item.trim().length > 0
                  )
                  .slice(0, 6)
            : [];

        const rawAksi = parseAgentActions(data.aksi_disarankan) ?? [];
        const jejakTool = parseToolTrace(data.jejak_tool);
        const summaryGuardrail = enforcePesticideGuardrail(
            data.ringkasan.trim(),
            bahasa
        );
        const konflikGuardrail = enforcePesticideGuardrailList(
            rawKonflik,
            bahasa
        );
        const aksiGuardrail = enforcePesticideGuardrailOnActions(
            rawAksi,
            bahasa
        );
        const guardrailTriggered =
            summaryGuardrail.triggered ||
            konflikGuardrail.triggered ||
            aksiGuardrail.triggered;

        if (guardrailTriggered) {
            jejakTool.push({
                tool: "guardrail_pestisida",
                label: "Guardrail Anti-Dosis Pestisida",
                status: "fallback",
                durasi_ms: 1,
                ringkasan: "Takaran pestisida disensor otomatis demi keamanan petani.",
                sumber: "Deterministic Safety Guardrail"
            });
        }

        return res.status(200).json({
            status: "success",
            data: {
                ringkasan: summaryGuardrail.sanitizedText,
                konflik_terdeteksi: konflikGuardrail.sanitizedItems,
                aksi_disarankan: aksiGuardrail.sanitizedActions,
                jejak_tool: jejakTool,
                disclaimer:
                    bahasa === "en"
                        ? "This schedule plan is AI-assisted and awaits farmer approval before updating schedules."
                        : "Rencana optimasi ini bantuan AI dan menunggu persetujuan petani sebelum mengubah jadwal."
            }
        });
    }
);

export default router;
