import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL_NAME = "gemini-3.5-flash-lite";

function cekCuacaLahan({ lokasi }) {
  return {
    lokasi: lokasi || "Cigugur, Kuningan",
    kondisi_saat_ini: "Hujan Ringan, Kelembapan 87%",
    suhu_celsius: 26,
    kelembapan_persen: 87,
    curah_hujan: "Ringan",
  };
}

const cuacaToolDeclaration = {
  name: "cekCuacaLahan",
  description: "Mengambil data cuaca dan kelembapan terkini pada lokasi lahan sawah petani.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      lokasi: {
        type: Type.STRING,
        description: "Nama kecamatan atau kabupaten lokasi sawah",
      },
    },
    required: ["lokasi"],
  },
};

app.post("/api/v1/diagnosa", async (req, res) => {
  try {
    const { image_url, fase_tanam, catatan_petani, lokasi } = req.body;

    if (!image_url) {
      return res.status(400).json({ status: "error", message: "image_url wajib diisi" });
    }

    const imageResp = await fetch(image_url);
    const arrayBuffer = await imageResp.arrayBuffer();
    const base64Image = Buffer.from(arrayBuffer).toString("base64");
    const mimeType = imageResp.headers.get("content-type") || "image/jpeg";

    const prompt = `
      Kamu adalah AI Agronomis Spesialis Budidaya Padi untuk aplikasi GoTani.
      Tanggal hari ini: ${new Date().toISOString().split("T")[0]}.
      - Fase Tanam: ${fase_tanam || "Tidak disebutkan"}
      - Catatan Petani: ${catatan_petani || "Tidak ada"}
      - Lokasi Lahan: ${lokasi || "Cigugur, Kuningan"}

      Tugasmu:
      1. Panggil fungsi 'cekCuacaLahan' terlebih dahulu untuk cek cuaca di lokasi lahan.
      2. Analisis foto tanaman padi yang dilampirkan. Jika buram atau bukan padi, set 'perlu_foto_ulang' menjadi true.
      3. Identifikasi penyakit/hama, dampak cuaca saat ini, rekomendasi PHT, dan saran jadwal tindakan berikutnya.
    `;

    // Dibungkus dengan role: "user" dan parts agar seragam saat ditambah functionResponse
    const contents = [
      {
        role: "user",
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image,
            },
          },
          { text: prompt },
        ],
      },
    ];

    let response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: contents,
      config: {
        tools: [{ functionDeclarations: [cuacaToolDeclaration] }],
      },
    });

    if (response.functionCalls && response.functionCalls.length > 0) {
      const call = response.functionCalls[0];
      if (call.name === "cekCuacaLahan") {
        const dataCuaca = cekCuacaLahan(call.args);
        contents.push(response.candidates[0].content);
        contents.push({
          role: "user",
          parts: [
            {
              functionResponse: {
                name: "cekCuacaLahan",
                response: dataCuaca,
              },
            },
          ],
        });
      }
    }

    const finalResponse = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasil_deteksi: {
              type: Type.OBJECT,
              properties: {
                nama_opt: { type: Type.STRING },
                kategori: { type: Type.STRING },
                tingkat_keyakinan: { type: Type.NUMBER },
                status_kepercayaan: { type: Type.STRING },
                perlu_foto_ulang: { type: Type.BOOLEAN },
                pesan_foto_ulang: { type: Type.STRING, nullable: true },
              },
              required: ["nama_opt", "kategori", "tingkat_keyakinan", "status_kepercayaan", "perlu_foto_ulang"],
            },
            analisis_cuaca: {
              type: Type.OBJECT,
              properties: {
                lokasi: { type: Type.STRING },
                kondisi_saat_ini: { type: Type.STRING },
                dampak_ke_tanaman: { type: Type.STRING },
              },
              required: ["lokasi", "kondisi_saat_ini", "dampak_ke_tanaman"],
            },
            rekomendasi_pht: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            saran_jadwal_baru: {
              type: Type.OBJECT,
              properties: {
                judul_tugas: { type: Type.STRING },
                tanggal_disarankan: { type: Type.STRING },
                prioritas: { type: Type.STRING },
              },
              required: ["judul_tugas", "tanggal_disarankan", "prioritas"],
            },
          },
          required: ["hasil_deteksi", "analisis_cuaca", "rekomendasi_pht", "saran_jadwal_baru"],
        },
      },
    });

    const aiData = JSON.parse(finalResponse.text);

    return res.json({
      status: "success",
      data: {
        diagnosa_id: `diag-${Date.now()}`,
        ...aiData,
      },
    });
  } catch (error) {
    console.error("Error AI Diagnosa:", error);
    return res.status(500).json({ status: "error", message: error.message });
  }
});

// Endpoint kedua: Rekomendasi AI Cuaca & Jadwal Perawatan Lahan Otomatis
app.post("/api/v1/rekomendasi-harian", async (req, res) => {
  try {
    const {
      varietas_padi,
      luas_hektar,
      tanggal_tanam,
      usia_tanaman_hst,
      fase_saat_ini,
      lokasi,
    } = req.body;

    const dataCuaca = cekCuacaLahan({ lokasi: lokasi || "Cigugur, Kuningan" });

    const prompt = `
      Kamu adalah AI Agronomis GoTani.
      Data Lahan:
      - Varietas Padi: ${varietas_padi || "Ciherang"}
      - Luas Lahan: ${luas_hektar || 0.5} hektar
      - Tanggal Tanam: ${tanggal_tanam || "2026-11-06"}
      - Usia Tanaman: ${usia_tanaman_hst || 35} HST (${fase_saat_ini || "Vegetatif Maksimum"})
      - Cuaca Saat Ini di ${dataCuaca.lokasi}: ${dataCuaca.kondisi_saat_ini}, Suhu ${dataCuaca.suhu_celsius}°C, Kelembapan ${dataCuaca.kelembapan_persen}%.

      Tugasmu:
      1. Buat 1 kalimat 'peringatan_ai' yang singkat, tegas, dan praktis untuk petani berdasarkan cuaca hari ini dan usia tanaman saat ini.
      2. Buat daftar 2-3 'jadwal_mendatang' terdekat yang relevan dengan fase tanam padi tersebut beserta dosis pupuk yang disesuaikan dengan luas lahan (${luas_hektar || 0.5} ha).
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            peringatan_ai: { type: Type.STRING },
            jadwal_mendatang: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  tanggal: { type: Type.STRING, description: "Format YYYY-MM-DD" },
                  aktivitas: { type: Type.STRING },
                  sumber: { type: Type.STRING, description: "Rekomendasi Fase Tanam" },
                },
                required: ["tanggal", "aktivitas", "sumber"],
              },
            },
          },
          required: ["peringatan_ai", "jadwal_mendatang"],
        },
      },
    });

    const hasilAI = JSON.parse(response.text);

    return res.json({
      status: "success",
      data: {
        cuaca_hari_ini: {
          suhu_celcius: dataCuaca.suhu_celsius,
          kondisi: dataCuaca.kondisi_saat_ini,
          kelembapan_persen: dataCuaca.kelembapan_persen,
          peringatan_ai: hasilAI.peringatan_ai,
        },
        jadwal_mendatang: hasilAI.jadwal_mendatang,
      },
    });
  } catch (error) {
    console.error("Error Rekomendasi Harian:", error);
    return res.status(500).json({ status: "error", message: error.message });
  }
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`GoTani AI Agent berjalan di http://localhost:${PORT}`);
});