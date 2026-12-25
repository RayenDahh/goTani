import "dotenv/config";
import cors from "cors";
import express from "express";
import profilRoutes from "./routes/profil.routes.js";
import lahanRoutes from "./routes/lahan.routes.js";
import wilayahRoutes from "./routes/wilayah.routes.js";
import jadwalRoutes from "./routes/jadwal.routes.js";
import riwayatRoutes from "./routes/riwayat.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import cuacaRoutes from "./routes/cuaca.routes.js";
import diagnosaRoutes from "./routes/diagnosa.routes.js";
import asistenRoutes from "./routes/asisten.routes.js";
import asistenOptimasiRoutes from "./routes/asisten-optimasi.routes.js";
import internalCuacaRoutes from "./routes/internal-cuaca.routes.js";
import internalRiwayatRoutes from "./routes/internal-riwayat.routes.js";
import internalPengetahuanRoutes from "./routes/internal-pengetahuan.routes.js";
import internalJadwalRoutes from "./routes/internal-jadwal.routes.js";

const app = express();

const PORT = Number(process.env.PORT) || 4000;
const ALLOWED_ORIGINS = (process.env.FRONTEND_URL || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

app.use(
    cors({
        origin(origin, callback) {
            if (!origin) {
                return callback(null, true);
            }
            const normalized = origin.trim().replace(/\/+$/, "");
            if (ALLOWED_ORIGINS.includes(normalized)) {
                return callback(null, true);
            }
            return callback(null, false);
        }
    })
);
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
            `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/health`,
            {
                headers: {
                    apikey: publishableKey
                }
            }
        );

        if (!response.ok) {
            return res.status(502).json({
                success: false,
                message: "Supabase belum bisa diakses",
                supabaseStatus: response.status
            });
        }

        return res.status(200).json({
            success: true,
            message: "Supabase berhasil dijangkau",
            service: "goTani API"
        });
    } catch {
        return res.status(502).json({
            success: false,
            message: "Gagal menghubungi Supabase"
        });
    }
});

app.use("/api/v1/profil", profilRoutes);
app.use("/api/v1/lahan", lahanRoutes);
app.use("/api/v1/wilayah", wilayahRoutes);
app.use("/api/v1/jadwal", jadwalRoutes);
app.use("/api/v1", riwayatRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/cuaca", cuacaRoutes);
app.use("/api/v1/diagnosa", diagnosaRoutes);
app.use("/api/v1/asisten/chat", asistenRoutes);
app.use("/api/v1/asisten", asistenOptimasiRoutes);

// Endpoint internal untuk AI Agent.
app.use("/internal/v1", internalCuacaRoutes);
app.use("/internal/v1", internalRiwayatRoutes);
app.use("/internal/v1", internalPengetahuanRoutes);
app.use("/internal/v1", internalJadwalRoutes);

app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Endpoint tidak ditemukan"
    });
});

app.use(
    (
        err: unknown,
        _req: express.Request,
        res: express.Response,
        _next: express.NextFunction
    ) => {
        if (
            err instanceof SyntaxError &&
            "status" in err &&
            (err as { status?: number }).status === 400
        ) {
            return res.status(400).json({
                status: "error",
                error: {
                    code: "INVALID_JSON",
                    message: "Format JSON pada body request tidak valid.",
                    detail: null
                }
            });
        }

        console.error(
            "[SERVER] Unhandled error:",
            err instanceof Error ? err.message : "Unknown error"
        );
        return res.status(500).json({
            status: "error",
            error: {
                code: "INTERNAL_ERROR",
                message: "Terjadi kesalahan internal pada server.",
                detail: null
            }
        });
    }
);

app.listen(PORT, () => {
    console.log(`goTani API berjalan di http://localhost:${PORT}`);
});
