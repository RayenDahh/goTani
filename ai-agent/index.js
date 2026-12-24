import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const BACKEND_INTERNAL_URL = process.env.BACKEND_INTERNAL_URL || "http://localhost:3001";
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || "dev-internal-key";
const AGENT_MODE = process.env.AGENT_MODE || "live"; // "mock" atau "live"

app.use(cors());
app.use(express.json({ limit: "10mb" }));

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL_NAME = "gemini-3.5-flash-lite";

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
  ],
  penggerek_batang: [
    {
      judul: "Pengendalian Penggerek Batang Padi (Sundep / Beluk)",
      isi: "Kumpulkan dan musnahkan kelompok telur berwarna cokelat keemasan di persemaian. Gunakan lampu perangkap (light trap), lakukan tanam serempak, potong jerami dekat tanah setelah panen, dan jaga musuh alami seperti Trichogramma spp.",
      sumber: "Pedoman PHT Padi Kementan",
      skor: 0.93
    }
  ],
  keong_mas: [
    {
      judul: "Pengendalian Keong Mas (Pomacea canaliculata)",
      isi: "Pungut keong dan hancurkan kelompok telur merah muda secara rutin. Pasang saringan kawat di saluran air masuk, atur pengairan macak-macak saat tanaman berumur 1-3 minggu, dan pasang ajir bambu untuk memancing telur.",
      sumber: "Pedoman PHT Padi Kementan",
      skor: 0.91
    }
  ],
  tidak_dikenali: [
    {
      judul: "Panduan Foto Ulang Diagnosis Padi",
      isi: "Gambar belum dapat dikenali. Ambil foto ulang di tempat terang tanpa bayangan gelap atau silau, dekatkan kamera ke bagian daun/batang yang bergejala agar fokus dan tidak buram.",
      sumber: "Panduan Penggunaan GoTani",
      skor: 0.85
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
async function eksekusiCekCuaca({ kode_adm4, hari = 3 }) {
  try {
    const res = await fetch(
      `${BACKEND_INTERNAL_URL}/internal/v1/cuaca?kode_adm4=${encodeURIComponent(kode_adm4)}&hari=${hari}`,
      {
        headers: {
          "X-Internal-Key": INTERNAL_API_KEY
        }
      }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data;
    }
  } catch (_) {
    // Fallback jika server backend internal belum dijalankan saat testing lokal
  }

  return {
    lokasi: "Kuningan, Kuningan",
    saat_ini: {
      kondisi: "Hujan Ringan",
      suhu_celcius: 25,
      kelembapan_persen: 86,
      curah_hujan_mm: 2.8
    },
    prakiraan: [
      {
        tanggal: "2026-12-13",
        kondisi: "Hujan Ringan",
        suhu_min_celcius: 22,
        suhu_max_celcius: 27,
        curah_hujan_mm: 10.7
      },
      {
        tanggal: "2026-12-14",
        kondisi: "Cerah Berawan",
        suhu_min_celcius: 23,
        suhu_max_celcius: 30,
        curah_hujan_mm: 0.0
      }
    ]
  };
}

function eksekusiCariPengetahuan({ query, opt_id = "tidak_dikenali", top_k = 3 }) {
  const hasil = BASIS_PENGETAHUAN_PHT[opt_id] || [
    {
      judul: "Panduan Umum Pengendalian Hama Terpadu (PHT)",
      isi: "Lakukan pengamatan ekosistem sawah secara rutin, jaga kebersihan pematang, dan konsultasikan dengan penyuluh pertanian setempat sebelum mengambil tindakan kimiawi.",
      sumber: "Pedoman Umum PHT Kementan",
      skor: 0.85
    }
  ];
  return { hasil: hasil.slice(0, top_k) };
}

async function eksekusiAmbilRiwayatLahan({ lahan_id, limit = 5 }) {
  try {
    const res = await fetch(
      `${BACKEND_INTERNAL_URL}/internal/v1/lahan/${encodeURIComponent(lahan_id)}/riwayat?limit=${limit}`,
      {
        headers: {
          "X-Internal-Key": INTERNAL_API_KEY
        }
      }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.data) return json.data;
    }
  } catch (_) {
    // Fallback jika backend internal belum aktif
  }

  return {
    riwayat_diagnosa: [],
    aktivitas_terakhir: []
  };
}

function eksekusiUsulkanJadwal({ judul_tugas, tanggal_disarankan, prioritas }) {
  return {
    judul_tugas,
    tanggal_disarankan,
    prioritas,
    tersimpan: false
  };
}

// Helper mengambil gambar dari URL ke format inlineData Gemini
async function fetchImageAsPart(imageUrl) {
  const response = await fetch(imageUrl, {
    headers: {
      "User-Agent": "GoTani-AI-Agent/1.2 (https://github.com/RayenDahh/goTani)"
    }
  });
  if (!response.ok) throw new Error(`Gagal mengunduh gambar (${response.status}): ${response.statusText}`);
  const arrayBuffer = await response.arrayBuffer();
  const mimeType = response.headers.get("content-type") || "image/jpeg";
  return {
    inlineData: {
      data: Buffer.from(arrayBuffer).toString("base64"),
      mimeType
    }
  };
}

// ==========================================
// 4. ENDPOINT 1: POST /agent/diagnosa
// ==========================================
app.post("/agent/diagnosa", async (req, res) => {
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
            tanggal_disarankan: "2026-12-14",
            prioritas: "tinggi"
          },
          jejak_tool: [
            { tool: "deteksi_gambar", status: "ok", durasi_ms: 12 },
            { tool: "cek_cuaca", status: "ok", durasi_ms: 5 },
            { tool: "cari_pengetahuan", status: "ok", durasi_ms: 3 }
          ]
        }
      });
    }

    const startVision = Date.now();
    const imagePart = await fetchImageAsPart(image_url);
    const instruksiBahasa =
      bahasa === "en"
        ? "ALL output text fields (nama_opt, kondisi, dampak_ke_tanaman, rekomendasi_pht, judul_tugas, pesan_foto_ulang, alasan_rujukan) MUST be written in natural English."
        : "SELURUH teks output (nama_opt, kondisi, dampak_ke_tanaman, rekomendasi_pht, judul_tugas, pesan_foto_ulang, alasan_rujukan) WAJIB ditulis dalam Bahasa Indonesia yang jelas dan mudah dipahami petani.";

    const promptSistem = `Kamu adalah pakar agronomi dan Pengendalian Hama Terpadu (PHT) tanaman padi.
Tugasmu mendiagnosa penyakit/hama dari foto tanaman padi petani berdasarkan konteks lahan:
- Bahasa Output: ${bahasa} (${instruksiBahasa})
- Komoditas: ${konteks_lahan.komoditas || "padi"}
- Varietas: ${konteks_lahan.varietas || "-"}
- Fase tanam: ${konteks_lahan.fase_tanam || "vegetatif"}
- Usia HST: ${konteks_lahan.usia_hst || "-"}
- Lokasi: ${konteks_lahan.lokasi_nama || "Kuningan, Kuningan"} (Kode ADM4: ${konteks_lahan.kode_adm4 || "32.08.09.1002"})
- Catatan petani: "${catatan_petani}"

ATURAN WAJIB:
1. Panggil tool 'cek_cuaca' untuk kode_adm4 lahan tersebut, lalu panggil 'cari_pengetahuan' sesuai opt_id hasil deteksi.
2. JANGAN PERNAH memberikan dosis pestisida atau takaran bahan kimia. Fokus pada tindakan budidaya/PHT aman.
3. Jika foto buram/bukan tanaman padi/tidak jelas, set perlu_foto_ulang = true dan opt_id = "tidak_dikenali".
4. Jika keyakinan rendah (< 0.65) atau gejala berat, set rujuk_penyuluh = true.`;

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
        const t0 = Date.now();
        let output = {};

        if (name === "cek_cuaca") output = await eksekusiCekCuaca(args);
        else if (name === "cari_pengetahuan") output = eksekusiCariPengetahuan(args);
        else if (name === "ambil_riwayat_lahan") output = await eksekusiAmbilRiwayatLahan(args);
        else if (name === "usulkan_jadwal") output = eksekusiUsulkanJadwal(args);

        jejakTool.push({
          tool: name,
          status: "ok",
          durasi_ms: Date.now() - t0
        });

        toolResponses.push({
          functionResponse: { name, response: output }
        });
      }

      contents.push({ role: "user", parts: toolResponses });
    }

    jejakTool.unshift({
      tool: "deteksi_gambar",
      status: "ok",
      durasi_ms: Date.now() - startVision
    });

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
        temperature: 0.1,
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
                kategori: { type: Type.STRING },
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
              properties: {
                lokasi: { type: Type.STRING },
                kondisi: { type: Type.STRING },
                suhu_celcius: { type: Type.NUMBER },
                kelembapan_persen: { type: Type.NUMBER },
                curah_hujan_mm: { type: Type.NUMBER },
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
              properties: {
                judul_tugas: { type: Type.STRING },
                tanggal_disarankan: { type: Type.STRING },
                prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] }
              },
              required: ["judul_tugas", "tanggal_disarankan", "prioritas"]
            }
          },
          required: ["hasil_deteksi", "analisis_cuaca", "rekomendasi_pht", "saran_jadwal_baru"]
        }
      }
    });

    const parsedData = JSON.parse(finalResponse.text);

    return res.json({
      status: "success",
      data: {
        ...parsedData,
        jejak_tool: jejakTool
      }
    });
  } catch (error) {
    console.error("Error /agent/diagnosa:", error);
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

app.post("/agent/chat", async (req, res) => {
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
                  tanggal: "2026-12-14",
                  aktivitas: bahasa === "en" ? "Follow-up Fertilization II (NPK)" : "Pemupukan Susulan II (NPK Phonska)",
                  jenis_aktivitas: "pemupukan",
                  prioritas: "sedang"
                }
              }
            ]
          }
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

    const promptChat = `Kamu adalah Asisten Digital GoTani yang membantu petani padi.
Instruksi Bahasa: ${instruksiBahasa}
Konteks lahan petani saat ini:
- Lahan ID: ${konteks_lahan.lahan_id || "-"}
- Komoditas: ${konteks_lahan.komoditas || "padi"} (${konteks_lahan.varietas || "-"})
- Fase: ${konteks_lahan.fase_tanam || "-"} (${konteks_lahan.usia_hst || "-"} HST)
- Lokasi: ${konteks_lahan.lokasi_nama || "Kuningan"} (Kode ADM4: ${konteks_lahan.kode_adm4 || "32.08.09.1002"})
- Tanggal hari ini: 2026-12-12

Riwayat percakapan sebelumnya:
${riwayatTeks || "(Belum ada percakapan sebelumnya)"}

Pesan terbaru petani: "${pesan}"

ATURAN WAJIB:
1. Jika pertanyaan berkaitan dengan cuaca/pemupukan/penyemprotan, panggil tool 'cek_cuaca'.
2. Jika relevan dengan riwayat sawah, panggil 'ambil_riwayat_lahan'.
3. Jika menyarankan penundaan atau penjadwalan kegiatan (misal pemupukan/pemantauan), panggil 'usulkan_jadwal' dan isi array 'aksi_disarankan' dengan tipe 'buat_jadwal'. Jika tidak perlu jadwal baru, kosongkan array 'aksi_disarankan' ([]).
4. JANGAN PERNAH menyebut dosis pestisida/bahan kimia.`;

    const userParts = [{ text: promptChat }];
    if (image_url) {
      const imgPart = await fetchImageAsPart(image_url);
      userParts.push(imgPart);
    }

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
        let output = {};

        if (name === "cek_cuaca") output = await eksekusiCekCuaca(args);
        else if (name === "cari_pengetahuan") output = eksekusiCariPengetahuan(args);
        else if (name === "ambil_riwayat_lahan") output = await eksekusiAmbilRiwayatLahan(args);
        else if (name === "usulkan_jadwal") output = eksekusiUsulkanJadwal(args);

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
        temperature: 0.1,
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
                      tipe: { type: Type.STRING, enum: ["buat_jadwal"] },
                      data: {
                        type: Type.OBJECT,
                        properties: {
                          tanggal: { type: Type.STRING },
                          aktivitas: { type: Type.STRING },
                          jenis_aktivitas: {
                            type: Type.STRING,
                            enum: ["pemupukan", "pengairan", "pengendalian_opt", "pemantauan", "panen", "lainnya"]
                          },
                          prioritas: { type: Type.STRING, enum: ["rendah", "sedang", "tinggi"] }
                        },
                        required: ["tanggal", "aktivitas", "jenis_aktivitas", "prioritas"]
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

    const parsedChat = JSON.parse(finalChat.text);

    return res.json({
      status: "success",
      data: parsedChat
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
  res.json({ status: "ok", service: "goTani-ai-agent", mode: AGENT_MODE, model: MODEL_NAME });
});

app.listen(PORT, () => {
  console.log(`AI Agent GoTani berjalan di http://localhost:${PORT} [mode: ${AGENT_MODE}]`);
});
