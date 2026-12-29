const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
export const OPENROUTER_API_URL =
  "https://openrouter.ai/api/v1/chat/completions";

export const GROQ_TOOLS = [
  {
    type: "function",
    function: {
      name: "cek_cuaca",
      description:
        "Mengambil cuaca saat ini dan prakiraan 1 sampai 3 hari untuk lokasi lahan.",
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
            description: "Jumlah hari prakiraan, wajib antara 1 sampai 3 (default 3)",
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
          limit: { type: "integer", description: "Jumlah riwayat (1 sampai 20, default 5)" },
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
            description: "Maksimal jumlah jadwal (1 sampai 20, default 15)",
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
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("Groq mengembalikan konten kosong.");
  }
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  let parsed;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      parsed = JSON.parse(candidate.slice(start, end + 1));
    } else {
      throw new Error("Respons JSON Groq tidak valid.");
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Respons JSON Groq bukan objek yang valid.");
  }

  return parsed;
}

async function callOpenAICompatApi({
  apiUrl = GROQ_API_URL,
  apiKey,
  extraHeaders = {},
  providerLabel = "Groq",
  body,
  timeoutMs = 20_000,
}) {
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    const err = new Error(
      `${providerLabel} HTTP ${res.status}: ${errText.slice(0, 260) || res.statusText}`
    );
    err.httpStatus = res.status;
    err.rawBody = errText;
    throw err;
  }

  return res.json();
}

/**
 * Menjalankan loop tool-calling + final JSON structured output pada endpoint OpenAI-compatible
 * (Groq maupun OpenRouter). Mendukung teks maupun gambar (Vision via imageDataUrl).
 */
export async function runGroqAgentLoop({
  apiUrl = GROQ_API_URL,
  apiKey,
  extraHeaders = {},
  providerLabel = "Groq",
  model,
  prompt,
  imageDataUrl = null,
  finalJsonInstruction,
  executeTool,
  maxIterations = 3,
  timeoutMs = 18_000,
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

  // Fase 1: Multi-step Tool Calling Loop (tahan terhadap error sintaks tool_use_failed / unsupported tools)
  for (let i = 0; i < maxIterations; i += 1) {
    let data;
    try {
      data = await callOpenAICompatApi({
        apiUrl,
        apiKey,
        extraHeaders,
        providerLabel,
        body: {
          model,
          messages,
          tools: GROQ_TOOLS,
          tool_choice: "auto",
          temperature: 0.2,
        },
        timeoutMs,
      });
    } catch (toolError) {
      const bodyStr = String(toolError?.rawBody || toolError?.message || "");
      if (
        toolError?.httpStatus === 400 ||
        toolError?.httpStatus === 404 ||
        bodyStr.includes("tool_use_failed") ||
        bodyStr.toLowerCase().includes("tool")
      ) {
        console.warn(
          `[${providerLabel}] Tool calling dilewati (${toolError?.httpStatus || "err"}) — lanjut langsung ke sintesis JSON.`
        );
        break;
      }
      throw toolError;
    }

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
        const rawParsed = tc?.function?.arguments
          ? JSON.parse(tc.function.arguments)
          : {};
        if (rawParsed && typeof rawParsed === "object" && !Array.isArray(rawParsed)) {
          parsedArgs = rawParsed;
        }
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

  // Fase 2: Final Structured JSON Output (otomatis retry tanpa response_format jika model free tidak mendukungnya)
  messages.push({
    role: "user",
    content: finalJsonInstruction,
  });

  let finalData;
  try {
    finalData = await callOpenAICompatApi({
      apiUrl,
      apiKey,
      extraHeaders,
      providerLabel,
      body: {
        model,
        messages,
        response_format: { type: "json_object" },
        temperature: 0.2,
      },
      timeoutMs,
    });
  } catch (jsonModeErr) {
    if (jsonModeErr?.httpStatus === 400) {
      finalData = await callOpenAICompatApi({
        apiUrl,
        apiKey,
        extraHeaders,
        providerLabel,
        body: {
          model,
          messages,
          temperature: 0.2,
        },
        timeoutMs,
      });
    } else {
      throw jsonModeErr;
    }
  }

  const rawContent = finalData?.choices?.[0]?.message?.content;
  return extractJsonObject(rawContent);
}
