import { Router, type Request, type Response } from "express";

import { supabaseAdmin } from "../lib/supabaseAdmin.js";
import { requireInternalKey } from "../middleware/requireInternalKey.js";

const router = Router();

const VALID_OPT_IDS = new Set([
    "sehat",
    "blast",
    "hawar_daun_bakteri",
    "bercak_coklat",
    "tungro",
    "wereng_coklat",
    "penggerek_batang",
    "keong_mas",
    "tidak_dikenali"
]);

interface SearchKnowledgeRow {
    id: string;
    slug: string;
    opt_id: string | null;
    topik: string;
    judul: string;
    isi: string;
    sumber: string;
    skor: number;
    metode_pencarian: string;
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

// ============================================
// POST /internal/v1/pengetahuan/cari
// Hybrid RAG search (pgvector cosine + Postgres FTS)
// untuk tool cari_pengetahuan pada AI Agent.
// Wajib menggunakan X-Internal-Key.
// ============================================

router.post(
    "/pengetahuan/cari",
    requireInternalKey,
    async (req: Request, res: Response) => {
        const body = req.body as Record<string, unknown> | null;

        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Body pencarian pengetahuan tidak valid."
            );
        }

        const rawQuery = typeof body.query === "string" ? body.query.trim() : "";
        const rawOptId =
            typeof body.opt_id === "string" && VALID_OPT_IDS.has(body.opt_id.trim())
                ? body.opt_id.trim()
                : null;

        const rawTopK = Number(body.top_k ?? 3);
        const topK =
            Number.isInteger(rawTopK) && rawTopK >= 1 && rawTopK <= 10
                ? rawTopK
                : 3;

        let vectorLiteral: string | null = null;
        if (Array.isArray(body.embedding)) {
            if (
                body.embedding.length !== 768 ||
                !body.embedding.every(
                    v => typeof v === "number" && Number.isFinite(v)
                )
            ) {
                return sendError(
                    res,
                    422,
                    "VALIDATION_ERROR",
                    "Embedding harus berupa array 768 angka valid."
                );
            }
            vectorLiteral = `[${(body.embedding as number[]).join(",")}]`;
        }

        if (!rawQuery && !rawOptId && !vectorLiteral) {
            return sendError(
                res,
                422,
                "VALIDATION_ERROR",
                "Minimal salah satu dari query, opt_id, atau embedding wajib diisi."
            );
        }

        try {
            const { data, error } = await supabaseAdmin.rpc(
                "search_pengetahuan_pht",
                {
                    query_text: rawQuery,
                    query_embedding: vectorLiteral,
                    filter_opt_id: rawOptId,
                    match_count: topK
                }
            );

            if (error) {
                console.error("[RAG] Gagal mencari pengetahuan PHT:", error.message);
                return sendError(
                    res,
                    500,
                    "INTERNAL_ERROR",
                    "Gagal mencari basis pengetahuan PHT."
                );
            }

            const rows = (data ?? []) as SearchKnowledgeRow[];
            const metode =
                rows[0]?.metode_pencarian ??
                (vectorLiteral ? "hybrid_pgvector" : "fulltext_tsvector");

            return res.status(200).json({
                status: "success",
                data: {
                    metode,
                    hasil: rows.map(row => ({
                        id: row.id,
                        slug: row.slug,
                        opt_id: row.opt_id,
                        topik: row.topik,
                        judul: row.judul,
                        isi: row.isi,
                        sumber: row.sumber,
                        skor: Number(row.skor)
                    }))
                }
            });
        } catch (error) {
            console.error(
                "[RAG] Kesalahan pencarian pengetahuan PHT:",
                error instanceof Error ? error.message : "Unknown error"
            );

            return sendError(
                res,
                500,
                "INTERNAL_ERROR",
                "Terjadi kesalahan saat mencari basis pengetahuan PHT."
            );
        }
    }
);

export default router;
