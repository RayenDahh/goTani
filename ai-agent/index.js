import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { timingSafeEqual } from "node:crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { runGroqAgentLoop } from "./groqFallback.js";
import { aiClient as abacusClient, AI_MODEL as ABACUS_MODEL } from "./abacusClient.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const BACKEND_INTERNAL_URL = process.env.BACKEND_INTERNAL_URL || "http://localhost:4000";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY;
const AGENT_MODE = process.env.AGENT_MODE || "mock"; // "mock" atau "live"
const AI_PROVIDER = (process.env.AI_PROVIDER || "auto").trim().toLowerCase(); // "auto" | "gemini" | "groq" | "abacus"
const GEMINI_API_KEY = process.env.GEMINI_API_KEY?.trim() || "";
const GROQ_API_KEY = process.env.GROQ_API_KEY?.trim() || "";
const ABACUS_API_KEY = process.env.ABACUS_API_KEY?.trim() || "";

app.use(cors());
app.use(express.json({ limit: "10mb" }));

// ==========================================
// AUTENTIKASI INTERNAL BACKEND
// ==========================================
function requireAgentAccess(req, res, next) {
  const providedKey = req.get("X-Internal-Key") || "";
  const authorization = req.get("Authorization") || "";

  const expectedBuffer = Buffer.from(INTERNAL_API_KEY, "utf8");
  const providedBuffer = Buffer.from(providedKey, "utf8");

  const validKey =
    expectedBuffer.length === providedBuffer.length &&
    timingSafeEqual(expectedBuffer, providedBuffer);

  if (!validKey) {
    return res.status(401).json({
      status: "error",
      error: {
        code: "UNAUTHORIZED",
        message: "Akses internal tidak diizinkan.",
        detail: null
      }
    });
  }

  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    return res.status(401).json({
      status: "error",
      error: {
        code: "UNAUTHORIZED",
        message: "Token pengguna tidak tersedia.",
        detail: null
      }
    });
  }

  return next();
}

if (!["mock", "live"].includes(AGENT_MODE)) {
  throw new Error("AGENT_MODE harus bernilai mock atau live.");
}

if (!["auto", "gemini", "groq", "abacus"].includes(AI_PROVIDER)) {
  throw new Error("AI_PROVIDER harus bernilai auto, gemini, groq, atau abacus.");
}

if (!INTERNAL_API_KEY) {
  throw new Error("INTERNAL_API_KEY belum dikonfigurasi.");
}

if (AGENT_MODE === "live") {
  if (AI_PROVIDER === "gemini" && !GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY wajib tersedia saat AI_PROVIDER=gemini.");
  }
  if (AI_PROVIDER === "groq" && !GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY wajib tersedia saat AI_PROVIDER=groq.");
  }
  if (AI_PROVIDER === "abacus" && !ABACUS_API_KEY) {
    throw new Error("ABACUS_API_KEY wajib tersedia saat AI_PROVIDER=abacus.");
  }
  if (AI_PROVIDER === "auto" && !GEMINI_API_KEY && !GROQ_API_KEY && !ABACUS_API_KEY) {
    throw new Error("Minimal salah satu dari GEMINI_API_KEY, GROQ_API_KEY, atau ABACUS_API_KEY wajib tersedia pada mode live.");
  }
}

const ai = AGENT_MODE === "live" && GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: GEMINI_API_KEY })
  : null;
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
const GROQ_MODEL = process.env.GROQ_MODEL || "qwen/qwen3.8-27b";
const GROQ_VISION_MODEL = process.env.GROQ_VISION_MODEL || "qwen/qwen3.8-27b";

function getTodayJakarta() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("Gagal membaca tanggal Jakarta.");
  }

  return `${year}-${month}-${day}`;
}

// ==========================================
// 1. BASIS PENGETAHUAN PHT LOKAL (RAG LITE)
// ==========================================
const BASIS_PENGETAHUAN_PHT = {
  hawar_daun_bakteri: [
    {
      judul: "Pengendalian Hawar Daun Bakteri (Kresek)",
      isi: "Keringkan lahan secara berkala (sistem intermitten) selama 3-4 hari untuk menekan kelembapan. Kurangi pemupukan Nitrogen (Urea) berlebih dan imbangi dengan Kalium (KCL).",
      sumber: "Pedoman PHT Padi Kementan",
      skor: 0.95
    }
  ],
  blast: [
    {
      judul: "Pengendalian Penyakit Blas (Pyricularia oryzae)",
      isi: "Hindari pemupukan N dosis tinggi saat kelembapan udara di atas 85%. Gunakan varietas tahan dan atur jarak tanam legowo agar sirkulasi udara lancar.",
      sumber: "Balai Besar Penelitian Tanaman Padi (BB Padi)",
      skor: 0.94
    }
  ],
  wereng_coklat: [
    {
      judul: "Pengendalian Wereng Batang Coklat (WBC)",
      isi: "Keringkan petakan sawah hingga retak rambut jika populasi masih di bawah ambang kendali. Pertahankan musuh alami seperti laba-laba dan kumbang kubah.",
      sumber: "Pedoman PHT Padi Kementan",
      skor: 0.92
    }
  ],
  bercak_coklat: [
    {
      judul: "Pengendalian Bercak Coklat",
      isi: "Perbaiki kesuburan tanah dengan penambahan bahan organik dan pupuk Kalium, karena bercak coklat sering muncul pada lahan kahat hara.",
      sumber: "BB Padi",
      skor: 0.90
    }
  ],
  tungro: [
    {
      judul: "Pengendalian Penyakit Tungro",
      isi: "Cabut dan benamkan tanaman yang terinfeksi berat segera agar tidak menjadi sumber inokulum bagi wereng hijau.",
      sumber: "Pedoman PHT Padi Kementan",
      skor: 0.91
    }
  ],
  sehat: [
    {
      judul: "Pemeliharaan Tanaman Padi Sehat",
      isi: "Pertahankan pengairan berselang dan lakukan pemantauan rutin seminggu sekali untuk deteksi dini OPT.",
      sumber: "Standar Budidaya Padi Sehat",
      skor: 0.98
    }
  ]
};

// ==========================================
// 2. DEKLARASI TOOLS (SESUAI KONTRAK v1.2)
// ==========================================
const toolsDeclaration = [
  {
    name: "cek_cuaca",
    description: "Mengambil cuaca saat ini dan prakiraan beberapa hari untuk lokasi lahan.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        kode_adm4: { type: Type.STRING, description: "Kode wilayah administrasi tingkat desa/kelurahan (contoh: 32.08.09.1002)" },
        hari: { type: Type.INTEGER, description: "Jumlah hari prakiraan (default 3)" }
      },
      required: ["kode_adm4"]
    }
  },
  {
    name: "cari_pengetahuan",
    description: "Mencari panduan pengendalian hama terpadu (PHT) dari basis pengetahuan.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
        opt_id: {
          type: Type.STRING,
          enum: [
            "sehat",
            "blast",
            "hawar_daun_bakteri",
            "bercak_coklat",
            "tungro",
            "wereng_coklat",
            "penggerek_batang",
            "keong_mas",
            "tidak_dikenali"
          ]
        },
        top_k: { type: Type.INTEGER }
      },
      required: ["query"]
    }
  },
  {
    name: "ambil_riwayat_lahan",
    description: "Mengambil riwayat diagnosa dan aktivitas terakhir lahan untuk konteks.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        lahan_id: { type: Type.STRING },
        limit: { type: Type.INTEGER }
      },
      required: ["lahan_id"]
    }
  },
  {
    name: "ambil_jadwal_lahan",
    description: "Mengambil daftar jadwal perawatan mendatang yang belum selesai pada lahan petani (beserta jadwal_id dan tanggal) untuk mengecek bentrok cuaca atau menyusun reschedule.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        lahan_id: { type: Type.STRING, description: "UUID lahan petani" },
        limit: { type: Type.INTEGER, description: "Maksimal jumlah jadwal (default 15)" }
      },
      required: ["lahan_id"]
    }
  },
  {
    name: "usulkan_jadwal",
    description: "Menyusun usulan jadwal terstruktur. TIDAK menyimpan ke database.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        judul_tugas: { type: Type.STRING },
        tanggal_disarankan: { type: Type.STRING, description: "Format YYYY-MM-DD" },
        prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] },
        alasan: { type: Type.STRING }
      },
      required: ["judul_tugas", "tanggal_disarankan", "prioritas"]
    }
  }
];

// ==========================================
// 3. IMPLEMENTASI FUNGSI EKSEKUSI TOOL (DENGAN X-Internal-Key)
// ==========================================
function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(new Error(`${label} timeout setelah ${ms} ms.`));
      }, ms);
    })
  ]);
}

function safeParseJsonObject(rawText, label = "Model") {
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error(`${label} mengembalikan respons kosong.`);
  }

  const cleaned = rawText
    .replace(/```(?:json)?\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    if (start === -1) {
      throw new Error(`${label} tidak mengembalikan objek JSON.`);
    }

    let depth = 0;
    let inString = false;
    let escape = false;
    let end = -1;

    for (let i = start; i < cleaned.length; i++) {
      const ch = cleaned[i];
      if (inString) {
        if (escape) {
          escape = false;
        } else if (ch === "\\") {
          escape = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }

    if (end === -1) {
      throw new Error(`${label} mengembalikan objek JSON yang tidak lengkap.`);
    }

    parsed = JSON.parse(cleaned.slice(start, end + 1));
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${label} tidak mengembalikan objek JSON yang valid.`);
  }
  return parsed;
}


async function eksekusiCekCuaca(rawArgs, authorization) {
  const safeArgs = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const kode_adm4 = typeof safeArgs.kode_adm4 === "string" ? safeArgs.kode_adm4.trim() : "";
  const rawHari = Number(safeArgs.hari ?? 3);
  const hari = Number.isFinite(rawHari) ? Math.min(3, Math.max(1, Math.round(rawHari))) : 3;

  if (!kode_adm4) {
    return {
      tersedia: false,
      alasan: "kode_adm4 tidak diberikan."
    };
  }

  try {
    const res = await fetch(
      `${BACKEND_INTERNAL_URL}/internal/v1/cuaca?kode_adm4=${encodeURIComponent(kode_adm4)}&hari=${hari}`,
      {
        headers: {
          "X-Internal-Key": INTERNAL_API_KEY,
          "Authorization": authorization
        },
        signal: AbortSignal.timeout(10_000)
      }
    );

    if (!res.ok) {
      return {
        tersedia: false,
        alasan: `Backend cuaca mengembalikan HTTP ${res.status}.`
      };
    }

    const json = await res.json();

    if (
      json?.status === "success" &&
      json?.data?.saat_ini &&
      Array.isArray(json.data.prakiraan)
    ) {
      return json.data;
    }

    return {
      tersedia: false,
      alasan: "Respons backend tidak berisi data cuaca yang valid."
    };
  } catch (_) {
    return {
      tersedia: false,
      alasan: "Layanan cuaca BMKG tidak dapat dihubungi."
    };
  }
}

async function embedQueryText(queryText) {
  if (AI_PROVIDER === "groq" || AI_PROVIDER === "abacus" || !ai || !queryText || !queryText.trim()) return null;
  try {
    const res = await withTimeout(
      ai.models.embedContent({
        model: EMBEDDING_MODEL,
        contents: queryText.trim(),
        config: { outputDimensionality: 768 }
      }),
      6_000,
      "Gemini embedding"
    );
    const values = res.embeddings?.[0]?.values || res.embedding?.values;
    return Array.isArray(values) && values.length === 768 ? values : null;
  } catch (error) {
    console.warn("[RAG] Gagal membuat embedding query, beralih ke FTS:", error?.message || "Unknown");
    return null;
  }
}

async function eksekusiCariPengetahuan(rawArgs) {
  const safeArgs = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const query = safeArgs.query ?? "";
  const opt_id = typeof safeArgs.opt_id === "string" ? safeArgs.opt_id : "tidak_dikenali";
  const top_k = Number(safeArgs.top_k ?? 3);
  const safeQuery = typeof query === "string" ? query.trim() : "";
  const safeTopK = Number.isInteger(top_k) && top_k >= 1 && top_k <= 10 ? top_k : 3;

  try {
    const embedding = await embedQueryText(
      safeQuery || (opt_id && opt_id !== "tidak_dikenali" ? `pengendalian ${opt_id} padi` : "panduan PHT padi")
    );

    const res = await fetch(`${BACKEND_INTERNAL_URL}/internal/v1/pengetahuan/cari`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Key": INTERNAL_API_KEY
      },
      body: JSON.stringify({
        query: safeQuery,
        opt_id,
        embedding,
        top_k: safeTopK
      }),
      signal: AbortSignal.timeout(10_000)
    });

    if (res.ok) {
      const json = await res.json();
      if (json?.status === "success" && Array.isArray(json?.data?.hasil) && json.data.hasil.length > 0) {
        return {
          metode: json.data.metode || (embedding ? "hybrid_pgvector" : "fulltext_tsvector"),
          hasil: json.data.hasil
        };
      }
    }
  } catch (error) {
    console.warn("[RAG] Backend pengetahuan tidak dapat dihubungi, gunakan fallback lokal:", error?.message || "Unknown");
  }

  const hasil = BASIS_PENGETAHUAN_PHT[opt_id] || [
    {
      judul: "Panduan Umum Pengendalian Hama Terpadu (PHT)",
      isi: "Lakukan pengamatan ekosistem sawah secara rutin, jaga kebersihan pematang, dan konsultasikan dengan penyuluh pertanian setempat sebelum mengambil tindakan kimiawi.",
      sumber: "Pedoman Umum PHT Kementan",
      skor: 0.85
    }
  ];
  return { metode: "fallback_lokal", hasil: hasil.slice(0, safeTopK) };
}

async function eksekusiAmbilRiwayatLahan(rawArgs, authorization) {
  const safeArgs = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const lahan_id = typeof safeArgs.lahan_id === "string" ? safeArgs.lahan_id.trim() : "";
  const rawLimit = Number(safeArgs.limit ?? 5);
  const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, Math.round(rawLimit))) : 5;

  if (!lahan_id) {
    return { _error: true, alasan: "lahan_id tidak diberikan.", riwayat_diagnosa: [], aktivitas_terakhir: [] };
  }

  try {
    const res = await fetch(
      `${BACKEND_INTERNAL_URL}/internal/v1/lahan/${encodeURIComponent(lahan_id)}/riwayat?limit=${limit}`,
      {
        headers: {
          "X-Internal-Key": INTERNAL_API_KEY,
          "Authorization": authorization
        },
        signal: AbortSignal.timeout(10_000)
      }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data;
    }
    return {
      _error: true,
      alasan: `Backend riwayat mengembalikan HTTP ${res.status}.`,
      riwayat_diagnosa: [],
      aktivitas_terakhir: []
    };
  } catch (_) {
    return {
      _error: true,
      alasan: "Layanan riwayat lahan tidak dapat dihubungi.",
      riwayat_diagnosa: [],
      aktivitas_terakhir: []
    };
  }
}

async function eksekusiAmbilJadwalLahan(rawArgs, authorization) {
  const safeArgs = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const lahan_id = typeof safeArgs.lahan_id === "string" ? safeArgs.lahan_id.trim() : "";
  const rawLimit = Number(safeArgs.limit ?? 15);
  const limit = Number.isFinite(rawLimit) ? Math.min(20, Math.max(1, Math.round(rawLimit))) : 15;

  if (!lahan_id) {
    return { _error: true, alasan: "lahan_id tidak diberikan.", tanggal_hari_ini: getTodayJakarta(), jadwal: [] };
  }

  try {
    const res = await fetch(
      `${BACKEND_INTERNAL_URL}/internal/v1/lahan/${encodeURIComponent(lahan_id)}/jadwal?limit=${limit}`,
      {
        headers: {
          "X-Internal-Key": INTERNAL_API_KEY,
          "Authorization": authorization
        },
        signal: AbortSignal.timeout(10_000)
      }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data;
    }
    return {
      _error: true,
      alasan: `Backend jadwal mengembalikan HTTP ${res.status}.`,
      tanggal_hari_ini: getTodayJakarta(),
      jadwal: []
    };
  } catch (_) {
    return {
      _error: true,
      alasan: "Layanan jadwal lahan tidak dapat dihubungi.",
      tanggal_hari_ini: getTodayJakarta(),
      jadwal: []
    };
  }
}

function eksekusiUsulkanJadwal(rawArgs) {
  const safeArgs = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  return {
    judul_tugas: safeArgs.judul_tugas ?? "Pemantauan lahan",
    tanggal_disarankan: safeArgs.tanggal_disarankan ?? getTodayJakarta(),
    prioritas: safeArgs.prioritas ?? "sedang",
    tersimpan: false
  };
}

function buildToolTraceEntry(name, rawArgs, rawOutput, durasiMs = 0, bahasa = "id") {
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const output = rawOutput && typeof rawOutput === "object" ? rawOutput : {};
  const isEn = bahasa === "en";
  const safeDuration = Math.max(0, Math.round(durasiMs));

  if (name === "cek_cuaca") {
    if (output?.tersedia === false) {
      return {
        tool: "cek_cuaca",
        label: isEn ? "Check BMKG Weather" : "Cek Cuaca BMKG",
        status: "fallback",
        durasi_ms: safeDuration,
        ringkasan: output.alasan || (isEn ? "BMKG weather unavailable" : "Data cuaca BMKG tidak tersedia"),
        sumber: `BMKG (${args.kode_adm4 || "-"})`
      };
    }

    const saatIni = output?.saat_ini;
    const lokasi = output?.lokasi || args.kode_adm4 || "Kuningan";
    const rainText =
      saatIni?.curah_hujan_mm !== null && saatIni?.curah_hujan_mm !== undefined
        ? `, hujan ${saatIni.curah_hujan_mm} mm`
        : "";
    return {
      tool: "cek_cuaca",
      label: isEn ? "Check BMKG Weather" : "Cek Cuaca BMKG",
      status: "ok",
      durasi_ms: safeDuration,
      ringkasan: saatIni
        ? `${lokasi}: ${saatIni.kondisi}, ${saatIni.suhu_celcius}°C, kelembapan ${saatIni.kelembapan_persen}%${rainText}`
        : `Prakiraan cuaca ${lokasi} berhasil dimuat`,
      sumber: `BMKG (${args.kode_adm4 || "32.08.09.1002"})`
    };
  }

  if (name === "cari_pengetahuan") {
    const hasil = Array.isArray(output?.hasil) ? output.hasil : [];
    const top = hasil[0];
    const metode = output?.metode || "hybrid_pgvector";
    const isFallback = metode === "fallback_lokal";
    const scoreTag = typeof top?.skor === "number" ? ` • skor ${top.skor.toFixed(2)}` : "";
    const engineLabel =
      metode === "hybrid_pgvector"
        ? "Supabase pgvector"
        : metode === "fulltext_tsvector"
          ? "Supabase FTS"
          : "Fallback Lokal";
    return {
      tool: "cari_pengetahuan",
      label: isEn ? "Search PHT Knowledge Base (RAG)" : "Cari Pengetahuan PHT (Hybrid RAG)",
      status: isFallback ? "fallback" : "ok",
      durasi_ms: safeDuration,
      ringkasan: top
        ? `${top.judul} (${hasil.length} rujukan${scoreTag})`
        : `Pencarian panduan PHT untuk "${args.opt_id || args.query || "padi"}"`,
      sumber: top?.sumber ? `${engineLabel} • ${top.sumber}` : engineLabel
    };
  }

  if (name === "ambil_riwayat_lahan") {
    if (output?._error) {
      return {
        tool: "ambil_riwayat_lahan",
        label: isEn ? "Fetch Field History" : "Ambil Riwayat Lahan",
        status: "fallback",
        durasi_ms: safeDuration,
        ringkasan: output.alasan || (isEn ? "Field history unavailable" : "Riwayat lahan tidak tersedia"),
        sumber: "Supabase"
      };
    }
    const diagCount = Array.isArray(output?.riwayat_diagnosa) ? output.riwayat_diagnosa.length : 0;
    const actCount = Array.isArray(output?.aktivitas_terakhir) ? output.aktivitas_terakhir.length : 0;
    return {
      tool: "ambil_riwayat_lahan",
      label: isEn ? "Fetch Field History" : "Ambil Riwayat Lahan",
      status: "ok",
      durasi_ms: safeDuration,
      ringkasan: isEn
        ? `Loaded ${diagCount} diagnosis record(s) & ${actCount} activity log(s)`
        : `Memuat ${diagCount} riwayat diagnosa & ${actCount} catatan aktivitas lahan`,
      sumber: "Supabase"
    };
  }

  if (name === "ambil_jadwal_lahan") {
    if (output?._error) {
      return {
        tool: "ambil_jadwal_lahan",
        label: isEn ? "Fetch Upcoming Schedules" : "Ambil Jadwal Lahan Aktif",
        status: "fallback",
        durasi_ms: safeDuration,
        ringkasan: output.alasan || (isEn ? "Schedules unavailable" : "Daftar jadwal tidak tersedia"),
        sumber: "Supabase"
      };
    }
    const jadwalCount = Array.isArray(output?.jadwal) ? output.jadwal.length : 0;
    return {
      tool: "ambil_jadwal_lahan",
      label: isEn ? "Fetch Upcoming Schedules" : "Ambil Jadwal Lahan Aktif",
      status: "ok",
      durasi_ms: safeDuration,
      ringkasan: isEn
        ? `Found ${jadwalCount} upcoming uncompleted schedule(s)`
        : `Ditemukan ${jadwalCount} jadwal perawatan mendatang yang belum selesai`,
      sumber: "Supabase"
    };
  }

  if (name === "usulkan_jadwal") {
    return {
      tool: "usulkan_jadwal",
      label: isEn ? "Draft Schedule Proposal (HITL)" : "Susun Usulan Jadwal (HITL)",
      status: "ok",
      durasi_ms: safeDuration,
      ringkasan: `${args.judul_tugas || "Tugas perawatan"} (${args.tanggal_disarankan || "-"}, prioritas ${args.prioritas || "sedang"}) — menunggu persetujuan petani`,
      sumber: "Human-in-the-Loop"
    };
  }

  return {
    tool: name,
    label: name,
    status: "ok",
    durasi_ms: safeDuration,
    ringkasan: `Tool ${name} selesai dijalankan`,
    sumber: null
  };
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

// Helper mengambil gambar dari URL ke format inlineData Gemini (dengan timeout & batas ukuran)
async function fetchImageAsPart(imageUrl) {
  let response;
  try {
    response = await fetch(imageUrl, {
      headers: {
        "User-Agent": "GoTani-AI-Agent/1.2 (https://github.com/RayenDahh/goTani)"
      },
      signal: AbortSignal.timeout(15_000)
    });
  } catch (err) {
    const unreadable = new Error(`Foto tidak dapat diunduh: ${err?.message || "timeout"}`);
    unreadable.code = "IMAGE_UNREADABLE";
    throw unreadable;
  }

  if (!response.ok) {
    const unreadable = new Error(`Gagal mengunduh gambar (${response.status}): ${response.statusText}`);
    unreadable.code = "IMAGE_UNREADABLE";
    throw unreadable;
  }

  const rawContentType = response.headers.get("content-type") || "image/jpeg";
  const mimeType = rawContentType.split(";")[0].trim().toLowerCase();
  if (!mimeType.startsWith("image/")) {
    const unreadable = new Error(`File bukan gambar yang valid (${mimeType}).`);
    unreadable.code = "IMAGE_UNREADABLE";
    throw unreadable;
  }

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_IMAGE_BYTES) {
    const unreadable = new Error("Ukuran foto melebihi batas 10 MB.");
    unreadable.code = "IMAGE_UNREADABLE";
    throw unreadable;
  }

  const arrayBuffer = await response.arrayBuffer();
  if (arrayBuffer.byteLength === 0 || arrayBuffer.byteLength > MAX_IMAGE_BYTES) {
    const unreadable = new Error("Ukuran foto tidak valid atau melebihi 10 MB.");
    unreadable.code = "IMAGE_UNREADABLE";
    throw unreadable;
  }

  return {
    inlineData: {
      data: Buffer.from(arrayBuffer).toString("base64"),
      mimeType
    }
  };
}

async function dispatchAgentTool(name, rawArgs, authorization, jejakTool, bahasa) {
  const args = rawArgs && typeof rawArgs === "object" ? rawArgs : {};
  const t0 = Date.now();
  let output = {};

  if (name === "cek_cuaca") output = await eksekusiCekCuaca(args, authorization);
  else if (name === "cari_pengetahuan") output = await eksekusiCariPengetahuan(args);
  else if (name === "ambil_riwayat_lahan") output = await eksekusiAmbilRiwayatLahan(args, authorization);
  else if (name === "ambil_jadwal_lahan") output = await eksekusiAmbilJadwalLahan(args, authorization);
  else if (name === "usulkan_jadwal") output = eksekusiUsulkanJadwal(args);

  jejakTool.push(
    buildToolTraceEntry(name, args, output, Date.now() - t0, bahasa)
  );
  return output;
}

// Helper pemanggilan Abacus.AI (RouteLLM custom_gotani) dengan output JSON
async function runAbacusJson({ prompt, finalJsonInstruction, imageDataUrl = null }) {
  const userContent = [{ type: "text", text: `${prompt}\n\n${finalJsonInstruction}` }];
  if (imageDataUrl) {
    userContent.push({
      type: "image_url",
      image_url: { url: imageDataUrl }
    });
  }

  const response = await abacusClient.chat.completions.create({
    model: ABACUS_MODEL,
    messages: [{ role: "user", content: userContent }],
    response_format: { type: "json_object" }
  });

  const rawText = response.choices?.[0]?.message?.content || "";
  return safeParseJsonObject(rawText, "Abacus.AI");
}

// Multi-LLM Fallback: 1. Gemini -> 2. Groq -> 3. Abacus.AI (custom_gotani)
async function runWithProviderFallback({
  runGemini,
  runGroq,
  runAbacus,
  jejakTool,
  bahasa,
  groqModelLabel,
  preserveLeadingTools = 0
}) {
  const canFallbackGroq = Boolean(GROQ_API_KEY);
  const canFallbackAbacus = Boolean(ABACUS_API_KEY) && typeof runAbacus === "function";

  // Jika user memaksa provider tertentu lewat .env
  if (AI_PROVIDER === "abacus" && canFallbackAbacus) {
    return { result: await runAbacus(), providerUsed: "abacus" };
  }
  if (AI_PROVIDER === "groq" && canFallbackGroq) {
    return { result: await runGroq(), providerUsed: "groq" };
  }

  // --- 1. COBA GEMINI ---
  if (ai && AI_PROVIDER !== "groq" && AI_PROVIDER !== "abacus") {
    const geminiBudgetMs = (canFallbackGroq || canFallbackAbacus) ? 26_000 : 52_000;
    try {
      const result = await withTimeout(runGemini(), geminiBudgetMs, "Gemini");
      return { result, providerUsed: "gemini" };
    } catch (geminiError) {
      if (!canFallbackGroq && !canFallbackAbacus) {
        throw geminiError;
      }

      console.warn(
        `[AI Agent] Gemini gagal (${geminiError?.message || "Unknown"}), otomatis fallback...`
      );

      jejakTool.length = Math.min(preserveLeadingTools, jejakTool.length);
      jejakTool.push({
        tool: "provider_fallback",
        label: bahasa === "en" ? "Auto-Fallback to Groq" : "Auto-Fallback ke Groq",
        status: "fallback",
        durasi_ms: 1,
        ringkasan:
          bahasa === "en"
            ? `Primary Gemini unavailable — automatically switched to Groq (${groqModelLabel})`
            : `Gemini sedang sibuk — dialihkan otomatis ke Groq (${groqModelLabel})`,
        sumber: "Resilient Multi-LLM Router"
      });
    }
  }

  // --- 2. COBA GROQ ---
  if (canFallbackGroq && AI_PROVIDER !== "abacus") {
    try {
      const result = await runGroq();
      return { result, providerUsed: "groq" };
    } catch (groqError) {
      if (!canFallbackAbacus) {
        throw groqError;
      }

      console.warn(
        `[AI Agent] Groq gagal (${groqError?.message || "Unknown"}), otomatis fallback ke Abacus.AI (${ABACUS_MODEL})...`
      );

      jejakTool.length = Math.min(preserveLeadingTools, jejakTool.length);
      jejakTool.push({
        tool: "provider_fallback",
        label: bahasa === "en" ? "Auto-Fallback to Abacus.AI" : "Auto-Fallback ke Abacus.AI",
        status: "fallback",
        durasi_ms: 1,
        ringkasan:
          bahasa === "en"
            ? `Gemini & Groq unavailable — automatically switched to Abacus.AI (${ABACUS_MODEL})`
            : `Gemini & Groq sedang sibuk — dialihkan otomatis ke Abacus.AI (${ABACUS_MODEL})`,
        sumber: "Resilient Multi-LLM Router"
      });
    }
  }

  // --- 3. COBA ABACUS.AI (CADANGAN TERAKHIR) ---
  if (canFallbackAbacus) {
    const result = await runAbacus();
    return { result, providerUsed: "abacus" };
  }

  throw new Error("Tidak ada provider AI yang tersedia atau aktif.");
}

// ==========================================
// 4. ENDPOINT 1: POST /agent/diagnosa
// ==========================================
app.post("/agent/diagnosa", requireAgentAccess, async (req, res) => {
  const jejakTool = [];
  try {
    const { konteks_lahan = {}, image_url, catatan_petani = "" } = req.body;
    const bahasa = konteks_lahan.bahasa === "en" ? "en" : "id";

    if (!image_url) {
      return res.status(400).json({
        status: "error",
        error: {
          code: "INVALID_REQUEST",
          message: bahasa === "en" ? "image_url is required." : "image_url wajib diisi.",
          detail: null
        }
      });
    }

    // MODE MOCK (AGENT_MODE=mock)
    if (AGENT_MODE === "mock") {
      return res.json({
        status: "success",
        data: {
          hasil_deteksi: {
            nama_opt: bahasa === "en" ? "Bacterial Leaf Blight" : "Hawar Daun Bakteri (Kresek)",
            opt_id: "hawar_daun_bakteri",
            kategori: "penyakit_bakteri",
            tingkat_keyakinan: 0.89,
            status_keyakinan: "tinggi",
            perlu_foto_ulang: false,
            pesan_foto_ulang: null,
            rujuk_penyuluh: false,
            alasan_rujukan: null
          },
          analisis_cuaca: {
            lokasi: konteks_lahan.lokasi_nama || "Kuningan, Kuningan",
            kondisi: bahasa === "en" ? "Light Rain" : "Hujan Ringan",
            suhu_celcius: 25,
            kelembapan_persen: 86,
            curah_hujan_mm: 2.8,
            sumber: "BMKG (Mock)",
            diperbarui_pada: new Date().toISOString(),
            dampak_ke_tanaman:
              bahasa === "en"
                ? "High humidity accelerates bacterial spread via rain splashes."
                : "Kelembapan tinggi mempercepat penyebaran bakteri melalui percikan air hujan."
          },
          rekomendasi_pht: [
            bahasa === "en"
              ? "Drain the field intermittently for 3-4 days to reduce humidity."
              : "Keringkan lahan secara berkala (sistem intermitten) selama 3-4 hari."
          ],
          saran_jadwal_baru: {
            judul_tugas:
              bahasa === "en"
                ? "Drain irrigation channels and re-monitor leaf spots"
                : "Keringkan saluran irigasi dan pantau ulang bercak daun",
            tanggal_disarankan: getTodayJakarta(),
            prioritas: "tinggi"
          },
          jejak_tool: [
            {
              tool: "deteksi_gambar",
              label: bahasa === "en" ? "Leaf Vision Analysis" : "Deteksi Visual Daun (AI Vision)",
              status: "ok",
              durasi_ms: 12,
              ringkasan: bahasa === "en" ? "Detected Bacterial Leaf Blight (89% confidence)" : "Terdeteksi Hawar Daun Bakteri (keyakinan 89%)",
              sumber: "AI Vision (Mock)"
            },
            {
              tool: "cek_cuaca",
              label: bahasa === "en" ? "Check BMKG Weather" : "Cek Cuaca BMKG",
              status: "ok",
              durasi_ms: 5,
              ringkasan: `${konteks_lahan.lokasi_nama || "Kuningan"}: Hujan Ringan, 25°C, kelembapan 86%`,
              sumber: `BMKG (${konteks_lahan.kode_adm4 || "32.08.09.1002"})`
            },
            {
              tool: "cari_pengetahuan",
              label: bahasa === "en" ? "Search PHT Knowledge Base" : "Cari Pengetahuan PHT (RAG)",
              status: "ok",
              durasi_ms: 3,
              ringkasan: "Pengendalian Hawar Daun Bakteri (Kresek)",
              sumber: "Pedoman PHT Padi Kementan"
            }
          ]
        }
      });
    }

    const startVision = Date.now();
    const imagePart = await fetchImageAsPart(image_url);
    const imageDataUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    const authorizationHeader = req.get("Authorization");
    const instruksiBahasa =
      bahasa === "en"
        ? "ALL output text fields (nama_opt, kondisi, dampak_ke_tanaman, rekomendasi_pht, judul_tugas, pesan_foto_ulang, alasan_rujukan) MUST be written in natural English."
        : "SELURUH teks output (nama_opt, kondisi, dampak_ke_tanaman, rekomendasi_pht, judul_tugas, pesan_foto_ulang, alasan_rujukan) WAJIB ditulis dalam Bahasa Indonesia yang jelas dan mudah dipahami petani.";

    const promptSistem = `Kamu adalah pakar agronomi dan Pengendalian Hama Terpadu (PHT) tanaman pertanian & hortikultura Indonesia (padi, cabai, kol/kubis, bawang, ubi jalar, tomat, jagung, dan tanaman budidaya lainnya).
Tugasmu mendiagnosa penyakit/hama dari foto tanaman petani berdasarkan konteks lahan:
- Bahasa Output: ${bahasa} (${instruksiBahasa})
- Komoditas lahan terdaftar: ${konteks_lahan.komoditas || "padi"}
- Varietas: ${konteks_lahan.varietas || "-"}
- Fase tanam: ${konteks_lahan.fase_tanam || "vegetatif"}
- Usia HST: ${konteks_lahan.usia_hst ?? "-"}
- Lokasi: ${konteks_lahan.lokasi_nama || "Kuningan, Kuningan"} (Kode ADM4: ${konteks_lahan.kode_adm4 || "32.08.09.1002"})
- Tanggal hari ini (WIB): ${getTodayJakarta()}
- Catatan petani: "${catatan_petani}"

ATURAN WAJIB:
1. Panggil tool 'cek_cuaca' untuk kode_adm4 lahan tersebut, lalu panggil 'cari_pengetahuan' dengan query yang relevan terhadap penyakit/hama yang kamu deteksi.
2. Jika hasil tool 'cek_cuaca' memiliki tersedia = false, jangan mengarang kondisi, suhu, kelembapan, atau curah hujan. Tetapkan analisis_cuaca = null dan tetap lanjutkan diagnosa tanaman.
3. Jika nilai curah_hujan_mm dari BMKG bernilai null, pertahankan null. Jangan menebak atau menggantinya dengan nol.
4. JANGAN PERNAH memberikan dosis pestisida atau takaran bahan kimia. Fokus pada tindakan budidaya/PHT aman (sanitasi, pemangkasan bagian busuk, drainase, agens hayati, rotasi tanaman).
5. DUKUNGAN MULTI-TANAMAN: JANGAN menolak foto hanya karena bukan tanaman padi! Kenali jenis tanaman dan penyakit/hamanya dari foto (mis. Busuk Hitam Kubis/Kol, Busuk Lunak Kol, Antraknosa/Patek Cabai, Bercak Ungu Bawang, Blas Padi, Hawar Daun Bakteri, dll.). Hanya set perlu_foto_ulang = true jika foto terlalu buram/gelap atau BUKAN tanaman sama sekali (mis. layar komputer, benda mati, wajah).
6. Pengisian 'opt_id' dan 'nama_opt':
  - Jika tanaman sehat (baik padi maupun non-padi): set opt_id = "sehat", kategori = "sehat", perlu_foto_ulang = false.
  - Jika penyakit/hama padi yang cocok dengan enum ("blast", "hawar_daun_bakteri", "bercak_coklat", "tungro", "wereng_coklat", "penggerek_batang", "keong_mas"): gunakan opt_id tersebut.
  - Jika penyakit/hama tanaman selain padi (mis. kol/kubis, cabai, bawang, ubi jalar, dll.): tulis nama penyakit/hama + nama tanamannya secara spesifik di 'nama_opt' (contoh: "Busuk Hitam Kubis / Kol (Black Rot)"), isi 'kategori' sesuai patogen/hamanya ("penyakit_jamur", "penyakit_bakteri", "penyakit_virus", atau "hama"), set opt_id = "tidak_dikenali", set perlu_foto_ulang = false, dan isi tingkat_keyakinan asli (mis. 0.78–0.92) beserta rekomendasi_pht yang spesifik untuk tanaman tersebut!
7. Jika keyakinan rendah (< 0.65) atau gejala berat, set rujuk_penyuluh = true.`;

    const diagnosaJsonInstruction = `Berikan HANYA objek JSON murni (tanpa teks tambahan) berbahasa ${bahasa} dengan struktur tepat berikut:
{
  "hasil_deteksi": {
    "nama_opt": "string",
    "opt_id": "sehat|blast|hawar_daun_bakteri|bercak_coklat|tungro|wereng_coklat|penggerek_batang|keong_mas|tidak_dikenali",
    "kategori": "penyakit_jamur|penyakit_bakteri|penyakit_virus|hama|sehat|tidak_dikenali",
    "tingkat_keyakinan": 0.0,
    "status_keyakinan": "tinggi|sedang|rendah",
    "perlu_foto_ulang": false,
    "pesan_foto_ulang": null,
    "rujuk_penyuluh": false,
    "alasan_rujukan": null
  },
  "analisis_cuaca": {
    "lokasi": "string",
    "kondisi": "string",
    "suhu_celcius": 28,
    "kelembapan_persen": 80,
    "curah_hujan_mm": null,
    "sumber": "BMKG",
    "diperbarui_pada": "ISO string",
    "dampak_ke_tanaman": "string"
  },
  "rekomendasi_pht": ["langkah 1", "langkah 2"],
  "saran_jadwal_baru": {
    "judul_tugas": "string",
    "tanggal_disarankan": "${getTodayJakarta()}",
    "prioritas": "rendah|sedang|tinggi"
  }
}
Jika cuaca tidak tersedia, set analisis_cuaca menjadi null. Jangan pernah menyebut dosis pestisida kimia.`;

    const runDiagnosaGemini = async () => {
      let contents = [
        {
          role: "user",
          parts: [{ text: promptSistem }, imagePart]
        }
      ];

      for (let i = 0; i < 3; i++) {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            tools: [{ functionDeclarations: toolsDeclaration }]
          }
        });

        const candidate = response.candidates?.[0];
        const functionCalls = candidate?.content?.parts?.filter((p) => p.functionCall);

        if (!functionCalls || functionCalls.length === 0) break;

        contents.push(candidate.content);
        const toolResponses = [];

        for (const part of functionCalls) {
          const { name, args } = part.functionCall;
          const output = await dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa);
          toolResponses.push({
            functionResponse: { name, response: output }
          });
        }

        contents.push({ role: "user", parts: toolResponses });
      }

      const finalResponse = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          ...contents,
          {
            role: "user",
            parts: [{ text: `Susun hasil akhir diagnosa dalam format JSON sesuai skema. Gunakan bahasa: ${bahasa}.` }]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hasil_deteksi: {
                type: Type.OBJECT,
                properties: {
                  nama_opt: { type: Type.STRING },
                  opt_id: {
                    type: Type.STRING,
                    enum: ["sehat", "blast", "hawar_daun_bakteri", "bercak_coklat", "tungro", "wereng_coklat", "penggerek_batang", "keong_mas", "tidak_dikenali"]
                  },
                  kategori: {
                    type: Type.STRING,
                    enum: ["penyakit_jamur", "penyakit_bakteri", "penyakit_virus", "hama", "sehat", "tidak_dikenali"]
                  },
                  tingkat_keyakinan: { type: Type.NUMBER },
                  status_keyakinan: { type: Type.STRING, enum: ["tinggi", "sedang", "rendah"] },
                  perlu_foto_ulang: { type: Type.BOOLEAN },
                  pesan_foto_ulang: { type: Type.STRING, nullable: true },
                  rujuk_penyuluh: { type: Type.BOOLEAN },
                  alasan_rujukan: { type: Type.STRING, nullable: true }
                },
                required: ["nama_opt", "opt_id", "kategori", "tingkat_keyakinan", "status_keyakinan", "perlu_foto_ulang", "rujuk_penyuluh"]
              },
              analisis_cuaca: {
                type: Type.OBJECT,
                nullable: true,
                properties: {
                  lokasi: { type: Type.STRING },
                  kondisi: { type: Type.STRING },
                  suhu_celcius: { type: Type.NUMBER },
                  kelembapan_persen: { type: Type.NUMBER },
                  curah_hujan_mm: { type: Type.NUMBER, nullable: true },
                  sumber: { type: Type.STRING },
                  diperbarui_pada: { type: Type.STRING },
                  dampak_ke_tanaman: { type: Type.STRING }
                },
                required: ["lokasi", "kondisi", "suhu_celcius", "kelembapan_persen", "curah_hujan_mm", "sumber", "diperbarui_pada", "dampak_ke_tanaman"]
              },
              rekomendasi_pht: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              saran_jadwal_baru: {
                type: Type.OBJECT,
                nullable: true,
                properties: {
                  judul_tugas: { type: Type.STRING },
                  tanggal_disarankan: {
                    type: Type.STRING,
                    description: "Tanggal format YYYY-MM-DD"
                  },
                  prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] }
                },
                required: ["judul_tugas", "tanggal_disarankan", "prioritas"]
              }
            },
            required: ["hasil_deteksi", "analisis_cuaca", "rekomendasi_pht", "saran_jadwal_baru"]
          }
        }
      });

      return safeParseJsonObject(finalResponse.text, "Gemini diagnosa");
    };

    const runDiagnosaGroq = async () => {
      return runGroqAgentLoop({
        apiKey: GROQ_API_KEY,
        model: GROQ_VISION_MODEL,
        prompt: promptSistem,
        imageDataUrl,
        executeTool: (name, args) =>
          dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa),
        finalJsonInstruction: diagnosaJsonInstruction
      });
    };

    const runDiagnosaAbacus = async () => {
      return runAbacusJson({
        prompt: promptSistem,
        imageDataUrl,
        finalJsonInstruction: diagnosaJsonInstruction
      });
    };

    const { result: parsedData, providerUsed } = await runWithProviderFallback({
      runGemini: runDiagnosaGemini,
      runGroq: runDiagnosaGroq,
      runAbacus: runDiagnosaAbacus,
      jejakTool,
      bahasa,
      groqModelLabel: GROQ_VISION_MODEL
    });

    const visionDurationMs = Date.now() - startVision;
    const detectedName = parsedData?.hasil_deteksi?.nama_opt || "Tanaman Padi";
    const detectedConf =
      typeof parsedData?.hasil_deteksi?.tingkat_keyakinan === "number"
        ? Math.round(parsedData.hasil_deteksi.tingkat_keyakinan * 100)
        : null;

    jejakTool.unshift({
      tool: "deteksi_gambar",
      label: bahasa === "en" ? "Leaf Vision Analysis" : "Deteksi Visual Daun (AI Vision)",
      status: "ok",
      durasi_ms: visionDurationMs,
      ringkasan: detectedConf !== null
        ? `${detectedName} (keyakinan ${detectedConf}%)`
        : detectedName,
      sumber: providerUsed === "abacus"
        ? `Abacus.AI (${ABACUS_MODEL})`
        : providerUsed === "groq"
          ? `Groq Vision (${GROQ_VISION_MODEL})`
          : `Gemini Vision (${MODEL_NAME})`
    });

    return res.json({
      status: "success",
      data: {
        ...parsedData,
        jejak_tool: jejakTool
      }
    });
  } catch (error) {
    console.error("Error /agent/diagnosa:", error);
    if (error?.code === "IMAGE_UNREADABLE") {
      return res.status(422).json({
        status: "error",
        error: {
          code: "IMAGE_UNREADABLE",
          message: "Foto tidak dapat dibaca. Silakan unggah ulang foto daun yang jelas.",
          detail: error.message
        }
      });
    }
    return res.status(500).json({
      status: "error",
      error: {
        code: "AI_UNAVAILABLE",
        message: "Asisten sedang sibuk. Coba lagi sebentar.",
        detail: error.message
      }
    });
  }
});

// ==========================================
// 5. ENDPOINT 2: POST /agent/chat (Asisten Tanya Jawab)
// ==========================================
app.post("/agent/chat", requireAgentAccess, async (req, res) => {
  const jejakTool = [];
  const chatStartedAt = Date.now();
  try {
    const { konteks_lahan = {}, riwayat_percakapan = [], pesan = "", image_url = null } = req.body;
    const bahasa = konteks_lahan.bahasa === "en" ? "en" : "id";

    if (!pesan && !image_url) {
      return res.status(400).json({
        status: "error",
        error: {
          code: "INVALID_REQUEST",
          message: bahasa === "en" ? "Message or image is required." : "Pesan atau gambar harus diisi.",
          detail: null
        }
      });
    }

    // MODE MOCK (AGENT_MODE=mock)
    if (AGENT_MODE === "mock") {
      return res.json({
        status: "success",
        data: {
          balasan: {
            teks:
              bahasa === "en"
                ? "Light rain is forecasted tomorrow morning. It is recommended to postpone fertilization until Monday, December 14, when the weather is clearer."
                : "Besok pagi diperkirakan hujan ringan. Sebaiknya tunda pemupukan sampai Senin 14 Desember, saat cuaca lebih cerah.",
            tingkat_keyakinan: null,
            rujuk_penyuluh: false,
            aksi_disarankan: [
              {
                tipe: "buat_jadwal",
                data: {
                  tanggal: getTodayJakarta(),
                  aktivitas: bahasa === "en" ? "Follow-up Fertilization II (NPK)" : "Pemupukan Susulan II (NPK Phonska)",
                  jenis_aktivitas: "pemupukan",
                  prioritas: "sedang"
                }
              }
            ]
          },
          jejak_tool: [
            {
              tool: "cek_cuaca",
              label: bahasa === "en" ? "Check BMKG Weather" : "Cek Cuaca BMKG",
              status: "ok",
              durasi_ms: 8,
              ringkasan: `${konteks_lahan.lokasi_nama || "Kuningan"}: Hujan Ringan (Mock)`,
              sumber: `BMKG (${konteks_lahan.kode_adm4 || "32.08.09.1002"})`
            },
            {
              tool: "usulkan_jadwal",
              label: bahasa === "en" ? "Draft Schedule Proposal (HITL)" : "Susun Usulan Jadwal (HITL)",
              status: "ok",
              durasi_ms: 4,
              ringkasan: "Pemupukan Susulan II (2026-12-14, prioritas sedang)",
              sumber: "Human-in-the-Loop"
            }
          ]
        }
      });
    }

    const riwayatTeks = riwayat_percakapan
      .map((r) => `${r.peran === "petani" ? "Petani" : "Asisten"}: ${r.teks}`)
      .join("\n");

    const instruksiBahasa =
      bahasa === "en"
        ? "Respond in natural, friendly English."
        : "Jawab dalam Bahasa Indonesia yang ramah, ringkas, dan praktis.";

    const promptChat = `Kamu adalah Asisten Digital GoTani yang membantu petani Indonesia (padi, cabai, kol/kubis, bawang, ubi jalar, dan tanaman budidaya lainnya).
Instruksi Bahasa: ${instruksiBahasa}
Konteks lahan petani saat ini:
- Lahan ID: ${konteks_lahan.lahan_id || "-"}
- Komoditas: ${konteks_lahan.komoditas || "padi"} (${konteks_lahan.varietas || "-"})
- Fase: ${konteks_lahan.fase_tanam || "-"} (${konteks_lahan.usia_hst ?? "-"} HST)
- Lokasi: ${konteks_lahan.lokasi_nama || "Kuningan"} (Kode ADM4: ${konteks_lahan.kode_adm4 || "32.08.09.1002"})
- Tanggal hari ini: ${getTodayJakarta()}

Riwayat percakapan sebelumnya:
${riwayatTeks || "(Belum ada percakapan sebelumnya)"}

Pesan terbaru petani: "${pesan}"

ATURAN WAJIB:
1. Jika pertanyaan berkaitan dengan cuaca/pemupukan/penyemprotan, panggil tool 'cek_cuaca'.
2. Jika hasil tool 'cek_cuaca' memiliki tersedia = false, jangan mengarang data cuaca. Beri tahu petani bahwa data cuaca BMKG sedang tidak tersedia.
3. Jika curah_hujan_mm dari BMKG bernilai null, jangan menebak atau menyebut angka curah hujan.
4. Jika relevan dengan riwayat sawah, panggil 'ambil_riwayat_lahan'. Jika pertanyaan berkaitan dengan jadwal yang sudah ada, reschedule, atau bentrok cuaca, panggil 'ambil_jadwal_lahan'.
5. WAJIB INISIATIF (HITL): Setiap kali di dalam teks jawabanmu kamu menyarankan jadwal baru ATAU menyarankan menggeser/memindahkan tanggal jadwal eksisting (seperti karena hujan atau bentrok cuaca), kamu WAJIB langsung memasukkannya ke dalam array 'aksi_disarankan' agar petani bisa langsung klik tombol Setujui/Tolak!
   - Untuk jadwal baru: gunakan tipe 'buat_jadwal'.
   - Untuk menggeser jadwal eksisting (yang punya jadwal_id dari hasil 'ambil_jadwal_lahan'): WAJIB gunakan tipe 'ubah_jadwal' lengkap dengan 'jadwal_id', 'tanggal_lama', 'tanggal_baru' (YYYY-MM-DD), 'aktivitas', 'prioritas', dan 'alasan'.
   - Kamu boleh mengusulkan lebih dari 1 aksi jika memang diperlukan. Hanya kosongkan 'aksi_disarankan' ([]) jika kamu sama sekali tidak menyarankan pembuatan atau perubahan jadwal di dalam teks jawabanmu.
6. JANGAN PERNAH menyebut dosis pestisida/bahan kimia.
7. Untuk pertanyaan tentang penyakit, hama, pemupukan, fase tanam, atau budidaya padi Kuningan, panggil tool 'cari_pengetahuan' terlebih dahulu agar jawaban merujuk pada basis pengetahuan PHT (sebutkan sumber singkatnya jika relevan).
8. FORMAT JAWABAN WAJIB RAPI: Gunakan baris baru (\n\n) untuk memisahkan paragraf. Untuk daftar bernomor, tulis angka di dalam teks tebal seperti "**1. Judul**" (bukan list bernomor biasa) agar tidak ter-reset menjadi 1. 1. 1., lalu gunakan bullet (- ) di baris bawahnya untuk rincian. Jangan menggabungkan seluruh jawaban dalam satu paragraf panjang.`;

    const chatJsonInstruction = `Berikan HANYA objek JSON murni (tanpa teks tambahan) berbahasa ${bahasa} dengan struktur tepat berikut:
{
  "balasan": {
    "teks": "jawaban praktis dan ramah untuk petani",
    "tingkat_keyakinan": 0.9,
    "rujuk_penyuluh": false,
    "aksi_disarankan": [
      {
        "tipe": "buat_jadwal",
        "data": {
          "tanggal": "YYYY-MM-DD",
          "aktivitas": "judul kegiatan",
          "jenis_aktivitas": "tanam|pemupukan|penyemprotan|pengairan|penyiangan|pemantauan|panen|lainnya",
          "prioritas": "rendah|sedang|tinggi",
          "alasan": "alasan singkat"
        }
      }
    ]
  }
}
Untuk memindahkan jadwal eksisting gunakan tipe "ubah_jadwal" dengan jadwal_id (UUID dari ambil_jadwal_lahan), tanggal_lama, tanggal_baru, aktivitas, prioritas, alasan. Jika tidak perlu perubahan jadwal, isi "aksi_disarankan": []. Jangan pernah menyebut dosis pestisida kimia.`;

    const authorizationHeader = req.get("Authorization");
    const userParts = [{ text: promptChat }];
    let chatImageDataUrl = null;
    if (image_url) {
      const tImg = Date.now();
      const imgPart = await fetchImageAsPart(image_url);
      userParts.push(imgPart);
      chatImageDataUrl = `data:${imgPart.inlineData.mimeType};base64,${imgPart.inlineData.data}`;
      jejakTool.push({
        tool: "deteksi_gambar",
        label: bahasa === "en" ? "Read Attached Leaf Photo" : "Analisis Foto Lampiran",
        status: "ok",
        durasi_ms: Date.now() - tImg,
        ringkasan: bahasa === "en" ? "Loaded farmer's photo for visual context" : "Memuat foto tanaman petani untuk analisis visual",
        sumber: AI_PROVIDER === "abacus"
          ? `Abacus.AI (${ABACUS_MODEL})`
          : AI_PROVIDER === "groq"
            ? `Groq Vision (${GROQ_VISION_MODEL})`
            : `Gemini Vision (${MODEL_NAME})`
      });
    }

    const runChatGemini = async () => {
      let contents = [{ role: "user", parts: userParts }];

      for (let i = 0; i < 3; i++) {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            tools: [{ functionDeclarations: toolsDeclaration }]
          }
        });

        const candidate = response.candidates?.[0];
        const functionCalls = candidate?.content?.parts?.filter((p) => p.functionCall);

        if (!functionCalls || functionCalls.length === 0) break;

        contents.push(candidate.content);
        const toolResponses = [];

        for (const part of functionCalls) {
          const { name, args } = part.functionCall;
          const output = await dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa);
          toolResponses.push({
            functionResponse: { name, response: output }
          });
        }

        contents.push({ role: "user", parts: toolResponses });
      }

      const finalChat = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          ...contents,
          {
            role: "user",
            parts: [{ text: `Berikan balasan akhir dalam JSON sesuai skema menggunakan bahasa: ${bahasa}.` }]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              balasan: {
                type: Type.OBJECT,
                properties: {
                  teks: { type: Type.STRING },
                  tingkat_keyakinan: { type: Type.NUMBER, nullable: true },
                  rujuk_penyuluh: { type: Type.BOOLEAN },
                  aksi_disarankan: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        tipe: { type: Type.STRING, enum: ["buat_jadwal", "ubah_jadwal"] },
                        data: {
                          type: Type.OBJECT,
                          properties: {
                            jadwal_id: { type: Type.STRING, nullable: true, description: "Wajib untuk tipe ubah_jadwal (UUID dari ambil_jadwal_lahan)" },
                            tanggal_lama: { type: Type.STRING, nullable: true, description: "Format YYYY-MM-DD (untuk ubah_jadwal)" },
                            tanggal_baru: { type: Type.STRING, nullable: true, description: "Format YYYY-MM-DD (wajib untuk ubah_jadwal)" },
                            tanggal: { type: Type.STRING, nullable: true, description: "Format YYYY-MM-DD (wajib untuk buat_jadwal)" },
                            aktivitas: { type: Type.STRING },
                            jenis_aktivitas: {
                              type: Type.STRING,
                              nullable: true,
                              enum: ["tanam", "pemupukan", "penyemprotan", "pengairan", "penyiangan", "pemantauan", "panen", "lainnya"]
                            },
                            prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] },
                            alasan: { type: Type.STRING, nullable: true }
                          },
                          required: ["aktivitas", "prioritas"]
                        }
                      },
                      required: ["tipe", "data"]
                    }
                  }
                },
                required: ["teks", "rujuk_penyuluh", "aksi_disarankan"]
              }
            },
            required: ["balasan"]
          }
        }
      });

      return safeParseJsonObject(finalChat.text, "Gemini chat");
    };

    const groqChatModel = chatImageDataUrl ? GROQ_VISION_MODEL : GROQ_MODEL;
    const runChatGroq = async () => {
      return runGroqAgentLoop({
        apiKey: GROQ_API_KEY,
        model: groqChatModel,
        prompt: promptChat,
        imageDataUrl: chatImageDataUrl,
        executeTool: (name, args) =>
          dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa),
        finalJsonInstruction: chatJsonInstruction
      });
    };

    const runChatAbacus = async () => {
      return runAbacusJson({
        prompt: promptChat,
        imageDataUrl: chatImageDataUrl,
        finalJsonInstruction: chatJsonInstruction
      });
    };

    const { result: parsedChat, providerUsed } = await runWithProviderFallback({
      runGemini: runChatGemini,
      runGroq: runChatGroq,
      runAbacus: runChatAbacus,
      jejakTool,
      bahasa,
      groqModelLabel: groqChatModel,
      preserveLeadingTools: chatImageDataUrl ? 1 : 0
    });

    if (chatImageDataUrl && jejakTool[0]?.tool === "deteksi_gambar") {
      jejakTool[0].sumber =
        providerUsed === "abacus"
          ? `Abacus.AI (${ABACUS_MODEL})`
          : providerUsed === "groq"
            ? `Groq Vision (${GROQ_VISION_MODEL})`
            : `Gemini Vision (${MODEL_NAME})`;
    }

    if (jejakTool.length === 0) {
      jejakTool.push({
        tool: "analisis_konteks",
        label: bahasa === "en" ? "Evaluate Field Context" : "Analisis Konteks Lahan",
        status: "ok",
        durasi_ms: Date.now() - chatStartedAt,
        ringkasan:
          bahasa === "en"
            ? `Evaluated ${konteks_lahan.varietas || "rice"} (${konteks_lahan.fase_tanam || "-"}) context — answered directly without external tool calls`
            : `Mengevaluasi konteks ${konteks_lahan.varietas || "padi"} (${konteks_lahan.fase_tanam || "-"}) — dijawab langsung tanpa panggilan tool eksternal`,
        sumber:
          providerUsed === "abacus"
            ? `Abacus.AI (${ABACUS_MODEL})`
            : providerUsed === "groq"
              ? `Groq (${groqChatModel})`
              : `Gemini (${MODEL_NAME})`
      });
    }

    return res.json({
      status: "success",
      data: {
        ...parsedChat,
        jejak_tool: jejakTool
      }
    });
  } catch (error) {
    console.error("Error /agent/chat:", error);
    return res.status(500).json({
      status: "error",
      error: {
        code: "AI_UNAVAILABLE",
        message: "Asisten sedang sibuk. Coba lagi sebentar.",
        detail: error.message
      }
    });
  }
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "goTani-ai-agent",
    mode: AGENT_MODE,
    provider: AI_PROVIDER,
    model: MODEL_NAME,
    geminiConfigured: Boolean(GEMINI_API_KEY),
    groqFallbackEnabled: Boolean(GROQ_API_KEY),
    groqModel: GROQ_MODEL,
    groqVisionModel: GROQ_VISION_MODEL,
    abacusFallbackEnabled: Boolean(ABACUS_API_KEY),
    abacusModel: ABACUS_MODEL
  });
});

// ==========================================
// 6. ENDPOINT 3: POST /agent/optimasi-jadwal (Proactive Agent)
// ==========================================
app.post("/agent/optimasi-jadwal", requireAgentAccess, async (req, res) => {
  const jejakTool = [];
  const startedAt = Date.now();
  try {
    const { konteks_lahan = {} } = req.body;
    const bahasa = konteks_lahan.bahasa === "en" ? "en" : "id";
    const today = getTodayJakarta();

    if (AGENT_MODE === "mock") {
      return res.json({
        status: "success",
        data: {
          ringkasan:
            bahasa === "en"
              ? "Detected potential rain over the next 3 days. Recommended proactive field drainage and fungal monitoring."
              : "Terdeteksi kelembapan tinggi dan potensi hujan dalam 3 hari ke depan. Disarankan pengecekan saluran drainase dan pemantauan penyakit jamur.",
          konflik_terdeteksi: [
            "Kelembapan udara tinggi meningkatkan risiko blas dan kresek pada fase vegetatif."
          ],
          aksi_disarankan: [
            {
              tipe: "buat_jadwal",
              data: {
                tanggal: today,
                aktivitas: "Cek saluran drainase & pantau bercak daun pasca hujan",
                jenis_aktivitas: "pemantauan",
                prioritas: "tinggi",
                alasan: "Antisipasi kelembapan tinggi sesuai prakiraan BMKG."
              }
            }
          ],
          jejak_tool: [
            {
              tool: "ambil_jadwal_lahan",
              label: "Ambil Jadwal Lahan Aktif",
              status: "ok",
              durasi_ms: 10,
              ringkasan: "Memuat daftar jadwal lahan (Mock)",
              sumber: "Supabase"
            },
            {
              tool: "cek_cuaca",
              label: "Cek Cuaca BMKG",
              status: "ok",
              durasi_ms: 12,
              ringkasan: `${konteks_lahan.lokasi_nama || "Kuningan"}: Hujan Ringan (Mock)`,
              sumber: `BMKG (${konteks_lahan.kode_adm4 || "32.08.09.1002"})`
            }
          ]
        }
      });
    }

    const promptOptimasi = `Kamu adalah Agen AI Proaktif Optimasi Jadwal GoTani untuk budidaya tanaman pertanian (padi, cabai, kol/kubis, bawang, ubi jalar, dll.).
Tugasmu: melakukan audit otonom terhadap jadwal perawatan lahan petani berdasarkan cuaca BMKG 3 hari ke depan, riwayat lahan, dan pedoman PHT (RAG).

Konteks lahan:
- Lahan ID: ${konteks_lahan.lahan_id || "-"}
- Nama lahan: ${konteks_lahan.nama_lahan || "Lahan Padi"}
- Komoditas: ${konteks_lahan.komoditas || "padi"} (${konteks_lahan.varietas || "-"})
- Fase tanam: ${konteks_lahan.fase_tanam || "-"} (${konteks_lahan.usia_hst ?? "-"} HST)
- Lokasi: ${konteks_lahan.lokasi_nama || "Kuningan"} (Kode ADM4: ${konteks_lahan.kode_adm4 || "32.08.09.1002"})
- Tanggal hari ini (WIB): ${today}
- Bahasa output: ${bahasa}

LANGKAH WAJIB (panggil tools ini secara aktif):
1. Panggil 'ambil_jadwal_lahan' dengan lahan_id tersebut untuk melihat seluruh jadwal mendatang yang belum selesai beserta jadwal_id-nya.
2. Panggil 'cek_cuaca' dengan kode_adm4 lahan tersebut (hari: 3) untuk mendapatkan cuaca saat ini & prakiraan 3 hari BMKG.
3. Panggil 'ambil_riwayat_lahan' dengan lahan_id tersebut untuk memeriksa riwayat diagnosa penyakit/hama terakhir.
4. Panggil 'cari_pengetahuan' untuk mengambil aturan cuaca/pemupukan/PHT yang relevan dari basis pengetahuan.

ATURAN PERENCANAAN:
- Jika ada jadwal eksisting bertipe pemupukan atau penyemprotan yang jatuh pada tanggal dengan prakiraan hujan/petir, USULKAN aksi 'ubah_jadwal' menggunakan jadwal_id eksisting (wajib sama persis dengan hasil ambil_jadwal_lahan!), tanggal_lama, tanggal_baru (geser ke tanggal yang lebih aman dalam 1-4 hari ke depan, format YYYY-MM-DD), aktivitas, prioritas, dan alasan jelas.
- Jika kelembapan >= 85%, ada riwayat penyakit aktif, atau belum ada jadwal pemantauan dalam 3 hari ke depan, USULKAN aksi 'buat_jadwal' proaktif (misal pemantauan gejala jamur/drainase) pada tanggal >= ${today}.
- Jika tidak ada konflik jadwal, tetap tulis ringkasan yang jelas dan jujur berdasarkan data BMKG & jadwal nyata, serta usulkan maksimal 1-2 aksi proaktif yang paling bermanfaat (atau kosongkan jika sudah optimal).
- JANGAN mengarang jadwal_id atau data cuaca. JANGAN pernah menyebut dosis pestisida kimia.`;

    const optimasiJsonInstruction = `Berikan HANYA objek JSON murni (tanpa teks tambahan) berbahasa ${bahasa} dengan struktur tepat berikut:
{
  "ringkasan": "ringkasan kondisi cuaca BMKG & audit jadwal",
  "konflik_terdeteksi": ["konflik 1"],
  "aksi_disarankan": [
    {
      "tipe": "buat_jadwal",
      "data": {
        "tanggal": "${today}",
        "aktivitas": "judul tugas",
        "jenis_aktivitas": "pemantauan",
        "prioritas": "tinggi",
        "alasan": "alasan singkat"
      }
    }
  ]
}
Untuk memindahkan jadwal eksisting gunakan tipe "ubah_jadwal" dengan jadwal_id (UUID dari ambil_jadwal_lahan), tanggal_lama, tanggal_baru (>= ${today}), aktivitas, prioritas, alasan. Pastikan semua tanggal berformat YYYY-MM-DD dan >= ${today}.`;

    const authorizationHeader = req.get("Authorization");

    const runOptimasiGemini = async () => {
      let contents = [{ role: "user", parts: [{ text: promptOptimasi }] }];

      for (let i = 0; i < 4; i++) {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            tools: [{ functionDeclarations: toolsDeclaration }]
          }
        });

        const candidate = response.candidates?.[0];
        const functionCalls = candidate?.content?.parts?.filter((p) => p.functionCall);

        if (!functionCalls || functionCalls.length === 0) break;

        contents.push(candidate.content);
        const toolResponses = [];

        for (const part of functionCalls) {
          const { name, args } = part.functionCall;
          const output = await dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa);
          toolResponses.push({
            functionResponse: { name, response: output }
          });
        }

        contents.push({ role: "user", parts: toolResponses });
      }

      const finalPlan = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          ...contents,
          {
            role: "user",
            parts: [
              {
                text: `Susun hasil akhir optimasi jadwal dalam JSON sesuai skema menggunakan bahasa: ${bahasa}. Pastikan semua tanggal berformat YYYY-MM-DD dan >= ${today}.`
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ringkasan: { type: Type.STRING },
              konflik_terdeteksi: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              aksi_disarankan: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    tipe: { type: Type.STRING, enum: ["buat_jadwal", "ubah_jadwal"] },
                    data: {
                      type: Type.OBJECT,
                      properties: {
                        jadwal_id: { type: Type.STRING, nullable: true },
                        tanggal_lama: { type: Type.STRING, nullable: true },
                        tanggal_baru: { type: Type.STRING, nullable: true },
                        tanggal: { type: Type.STRING, nullable: true },
                        aktivitas: { type: Type.STRING },
                        jenis_aktivitas: {
                          type: Type.STRING,
                          nullable: true,
                          enum: ["tanam", "pemupukan", "penyemprotan", "pengairan", "penyiangan", "pemantauan", "panen", "lainnya"]
                        },
                        prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] },
                        alasan: { type: Type.STRING, nullable: true }
                      },
                      required: ["aktivitas", "prioritas"]
                    }
                  },
                  required: ["tipe", "data"]
                }
              }
            },
            required: ["ringkasan", "konflik_terdeteksi", "aksi_disarankan"]
          }
        }
      });

      return safeParseJsonObject(finalPlan.text, "Gemini optimasi");
    };

    const runOptimasiGroq = async () => {
      return runGroqAgentLoop({
        apiKey: GROQ_API_KEY,
        model: GROQ_MODEL,
        prompt: promptOptimasi,
        maxIterations: 4,
        executeTool: (name, args) =>
          dispatchAgentTool(name, args, authorizationHeader, jejakTool, bahasa),
        finalJsonInstruction: optimasiJsonInstruction
      });
    };

    const runOptimasiAbacus = async () => {
      return runAbacusJson({
        prompt: promptOptimasi,
        finalJsonInstruction: optimasiJsonInstruction
      });
    };

    const { result: parsed, providerUsed } = await runWithProviderFallback({
      runGemini: runOptimasiGemini,
      runGroq: runOptimasiGroq,
      runAbacus: runOptimasiAbacus,
      jejakTool,
      bahasa,
      groqModelLabel: GROQ_MODEL
    });

    if (jejakTool.length === 0) {
      jejakTool.push({
        tool: "analisis_konteks",
        label: bahasa === "en" ? "Evaluate Field Schedule Context" : "Analisis Konteks Jadwal Lahan",
        status: "ok",
        durasi_ms: Date.now() - startedAt,
        ringkasan: "Evaluasi jadwal & kondisi lahan selesai",
        sumber:
          providerUsed === "abacus"
            ? `Abacus.AI (${ABACUS_MODEL})`
            : providerUsed === "groq"
              ? `Groq (${GROQ_MODEL})`
              : `Gemini (${MODEL_NAME})`
      });
    }

    return res.json({
      status: "success",
      data: {
        ...parsed,
        jejak_tool: jejakTool
      }
    });
  } catch (error) {
    console.error("Error /agent/optimasi-jadwal:", error);
    return res.status(500).json({
      status: "error",
      error: {
        code: "AI_UNAVAILABLE",
        message: "Agen optimasi jadwal sedang sibuk. Coba lagi sebentar.",
        detail: error.message
      }
    });
  }
});

app.listen(PORT, () => {
  console.log(`AI Agent GoTani berjalan di http://localhost:${PORT} [mode: ${AGENT_MODE}, provider: ${AI_PROVIDER}]`);
});
