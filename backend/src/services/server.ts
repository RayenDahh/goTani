@'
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

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan"
  });
});

app.listen(PORT, () => {
  console.log(`goTani API berjalan di http://localhost:${PORT}`);
});
'@ | Set-Content -Path "src\server.ts" -Encoding utf8