export interface ToolTraceItem {
    tool: string;
    label: string;
    status: "ok" | "fallback" | "error";
    durasi_ms: number;
    ringkasan: string;
    sumber: string | null;
}

const VALID_STATUSES = new Set(["ok", "fallback", "error"]);

const DEFAULT_LABELS: Record<string, string> = {
    deteksi_gambar: "Deteksi Visual Daun (AI Vision)",
    cek_cuaca: "Cek Prakiraan Cuaca BMKG",
    cari_pengetahuan: "Cari Basis Pengetahuan PHT",
    ambil_riwayat_lahan: "Ambil Riwayat Lahan",
    usulkan_jadwal: "Susun Usulan Jadwal (HITL)",
    analisis_konteks: "Analisis Konteks Lahan"
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Memvalidasi dan menormalkan array jejak_tool dari AI Agent
 * agar aman diteruskan ke frontend dan disimpan ke database.
 */
export function parseToolTrace(value: unknown): ToolTraceItem[] {
    if (!Array.isArray(value)) return [];

    const items: ToolTraceItem[] = [];

    for (const raw of value.slice(0, 12)) {
        if (!isRecord(raw) || typeof raw.tool !== "string" || !raw.tool.trim()) {
            continue;
        }

        const tool = raw.tool.trim().slice(0, 64);
        const label =
            typeof raw.label === "string" && raw.label.trim()
                ? raw.label.trim().slice(0, 120)
                : (DEFAULT_LABELS[tool] ?? tool);

        const rawStatus = typeof raw.status === "string" ? raw.status : "ok";
        const status: "ok" | "fallback" | "error" = VALID_STATUSES.has(rawStatus)
            ? (rawStatus as "ok" | "fallback" | "error")
            : "ok";

        const durasi_ms =
            typeof raw.durasi_ms === "number" &&
            Number.isFinite(raw.durasi_ms) &&
            raw.durasi_ms >= 0
                ? Math.round(raw.durasi_ms)
                : 0;

        const ringkasan =
            typeof raw.ringkasan === "string" && raw.ringkasan.trim()
                ? raw.ringkasan.trim().slice(0, 300)
                : `Tool ${tool} selesai dieksekusi.`;

        const sumber =
            typeof raw.sumber === "string" && raw.sumber.trim()
                ? raw.sumber.trim().slice(0, 120)
                : null;

        items.push({
            tool,
            label,
            status,
            durasi_ms,
            ringkasan,
            sumber
        });
    }

    return items;
}
