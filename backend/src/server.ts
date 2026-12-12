import "dotenv/config";
import cors from "cors";
import express from "express";

const app = express();

const PORT = Number(process.env.PORT) || 4000;
const FRONTEND_URL =
    process.env.FRONTEND_URL || "http://localhost:3000";

app.use(cors({ origin: FRONTEND_URL }));
app.use(express.json());

app.get("/api/v1/health", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "goTani backend is running",
        service: "goTani API",
        timestamp: new Date().toISOString()
    });
});

app.get("/api/v1/health/supabase", async (_req, res) => {
    const supabaseUrl = process.env.SUPABASE_URL;
    const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !publishableKey) {
        return res.status(500).json({
            success: false,
            message: "Konfigurasi Supabase belum lengkap"
        });
    }

    try {
        const response = await fetch(
            `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/`,
            {
                headers: {
                    apikey: publishableKey
                }
            }
        );

        if (!response.ok) {
            return res.status(502).json({
                success: false,
                message: "Supabase Data API belum bisa diakses",
                supabaseStatus: response.status
            });
        }

        return res.status(200).json({
            success: true,
            message: "Koneksi ke Supabase berhasil",
            service: "goTani API"
        });
    } catch {
        return res.status(502).json({
            success: false,
            message: "Gagal menghubungi Supabase"
        });
    }
});

app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan"
    });
});

app.listen(PORT, () => {
    console.log(`goTani API berjalan di http://localhost:${PORT}`);
});