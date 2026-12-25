const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export const GROQ_TOOLS = [
  {
    type: "function",
    function: {
      name: "cek_cuaca",
      description:
        "Mengambil cuaca saat ini dan prakiraan beberapa hari untuk lokasi lahan.",
      parameters: {
        type: "object",
        properties: {
          kode_adm4: {
            type: "string",
            description:
              "Kode wilayah administrasi tingkat desa/kelurahan (contoh: 32.08.09.1002)",
          },
          hari: {
            type: "integer",
            description: "Jumlah hari prakiraan (default 3)",
          },
        },
        required: ["kode_adm4"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cari_pengetahuan",
      description:
        "Mencari panduan pengendalian hama terpadu (PHT) dari basis pengetahuan.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string" },
          opt_id: {
            type: "string",
            enum: [
              "sehat",
              "blast",
              "hawar_daun_bakteri",
              "bercak_coklat",
              "tungro",
              "wereng_coklat",
              "penggerek_batang",
              "keong_mas",
              "tidak_dikenali",
            ],
          },
          top_k: { type: "integer" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ambil_riwayat_lahan",
      description:
        "Mengambil riwayat diagnosa dan aktivitas terakhir lahan untuk konteks.",
      parameters: {
        type: "object",
        properties: {
          lahan_id: { type: "string" },
          limit: { type: "integer" },
        },
        required: ["lahan_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ambil_jadwal_lahan",
      description:
        "Mengambil daftar jadwal perawatan mendatang yang belum selesai pada lahan petani (beserta jadwal_id dan tanggal) untuk mengecek bentrok cuaca atau menyusun reschedule.",
      parameters: {
        type: "object",
        properties: {
          lahan_id: { type: "string", description: "UUID lahan petani" },
          limit: {
            type: "integer",
            description: "Maksimal jumlah jadwal (default 15)",
          },
        },
        required: ["lahan_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "usulkan_jadwal",
      description:
        "Menyusun usulan jadwal terstruktur. TIDAK menyimpan ke database.",
      parameters: {
        type: "object",
        properties: {
          judul_tugas: { type: "string" },
          tanggal_disarankan: {
            type: "string",
            description: "Format YYYY-MM-DD",
          },
          prioritas: {
            type: "string",
            enum: ["rendah", "sedang", "tinggi"],
          },
          alasan: { type: "string" },
        },
        required: ["judul_tugas", "tanggal_disarankan", "prioritas"],
      },
    },
  },
];

function extractJsonObject(rawText) {
  if (typeof rawText !== "string") {
    throw new Error("Groq mengembalikan konten kosong.");
  }
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Respons JSON Groq tidak valid.");
  }
}

async function callGroqApi({ apiKey, body, timeoutMs = 45_000 }) {
  const res = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Groq HTTP ${res.status}: ${errText.slice(0, 260) || res.statusText}`
    );
  }

  return res.json();
}

/**
 * Menjalankan loop tool-calling + final JSON structured output pada Groq API.
 * Mendukung teks maupun gambar (Groq Vision via imageDataUrl).
 */
export async function runGroqAgentLoop({
  apiKey,
  model,
  prompt,
  imageDataUrl = null,
  finalJsonInstruction,
  executeTool,
  maxIterations = 3,
}) {
  const initialUserContent = imageDataUrl
    ? [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: imageDataUrl } },
      ]
    : prompt;

  const messages = [
    {
      role: "user",
      content: initialUserContent,
    },
  ];

  // Fase 1: Multi-step Tool Calling Loop
  for (let i = 0; i < maxIterations; i += 1) {
    const data = await callGroqApi({
      apiKey,
      body: {
        model,
        messages,
        tools: GROQ_TOOLS,
        tool_choice: "auto",
        temperature: 0.2,
      },
    });

    const assistantMsg = data?.choices?.[0]?.message;
    if (!assistantMsg) break;

    const toolCalls = Array.isArray(assistantMsg.tool_calls)
      ? assistantMsg.tool_calls
      : [];

    if (toolCalls.length === 0) {
      if (assistantMsg.content) {
        messages.push({
          role: "assistant",
          content: assistantMsg.content,
        });
      }
      break;
    }

    messages.push({
      role: "assistant",
      content: assistantMsg.content ?? null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      const name = tc?.function?.name;
      let parsedArgs = {};
      try {
        parsedArgs = tc?.function?.arguments
          ? JSON.parse(tc.function.arguments)
          : {};
      } catch {
        parsedArgs = {};
      }

      const output = await executeTool(name, parsedArgs);
      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(output),
      });
    }
  }

  // Fase 2: Final Structured JSON Output (tanpa tools agar model pasti mengembalikan JSON murni)
  messages.push({
    role: "user",
    content: finalJsonInstruction,
  });

  const finalData = await callGroqApi({
    apiKey,
    body: {
      model,
      messages,
      response_format: { type: "json_object" },
      temperature: 0.2,
    },
  });

  const rawContent = finalData?.choices?.[0]?.message?.content;
  return extractJsonObject(rawContent);
}
