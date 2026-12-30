import "dotenv/config";
import OpenAI from "openai";

export const aiClient = new OpenAI({
  baseURL: process.env.ABACUS_BASE_URL || "https://routellm.abacus.ai/v1",
  apiKey: process.env.ABACUS_API_KEY,
});

export const AI_MODEL = process.env.ABACUS_MODEL || "custom_gotani";

// Helper: cek apakah error disebabkan limit (429) / server sibuk (503) / timeout
function isLimitOrServerError(err) {
  const status = err?.status || err?.response?.status;
  const msg = (err?.message || "").toLowerCase();
  return (
    status === 429 ||
    status === 503 ||
    status === 500 ||
    msg.includes("quota") ||
    msg.includes("limit") ||
    msg.includes("rate") ||
    msg.includes("overloaded")
  );
}

/**
 * Fungsi AI Fallback Berurutan:
 * 1. Gemini -> 2. Groq -> 3. Abacus.AI (custom_gotani)
 */
export async function generateWithFallback({
  geminiFn,     // fungsi pemanggilan Gemini yang sudah kamu punya
  groqFn,       // fungsi pemanggilan Groq yang sudah kamu punya
  messages,     // array format OpenAI: [{ role: "user", content: "..." }]
}) {
  // --- 1. COBA GEMINI ---
  try {
    console.log("🤖 Mencoba Gemini...");
    const result = await geminiFn();
    return { provider: "gemini", result };
  } catch (err) {
    console.warn("⚠️ Gemini gagal/limit:", err.message);
    if (!isLimitOrServerError(err)) {
      console.warn("Lanjut fallback ke Groq...");
    }
  }

  // --- 2. COBA GROQ ---
  try {
    console.log("⚡ Mencoba Groq...");
    const result = await groqFn();
    return { provider: "groq", result };
  } catch (err) {
    console.warn("⚠️ Groq gagal/limit:", err.message);
  }

  // --- 3. COBA ABACUS.AI (CADANGAN TERAKHIR) ---
  try {
    console.log("🛡️ Mencoba Abacus.AI (custom_gotani)...");
    const response = await abacusClient.chat.completions.create({
      model: process.env.ABACUS_MODEL || "custom_gotani",
      messages,
    });
    return {
      provider: "abacus",
      result: response.choices[0].message.content,
    };
  } catch (err) {
    console.error("❌ Semua provider AI gagal:", err.message);
    throw new Error("Semua layanan AI sedang sibuk/limit. Silakan coba lagi nanti.");
  }
}