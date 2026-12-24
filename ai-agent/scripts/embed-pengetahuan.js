import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GoogleGenAI } from "@google/genai";

function readBackendEnv() {
  const envPath = resolve(process.cwd(), "../backend/.env");
  const raw = readFileSync(envPath, "utf8");
  const map = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
    if (match) map[match[1]] = match[2].trim();
  }
  return map;
}

const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY wajib tersedia di ai-agent/.env");
  }

  const backendEnv = readBackendEnv();
  const supabaseUrl = backendEnv.SUPABASE_URL;
  const supabaseSecretKey = backendEnv.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseSecretKey) {
    throw new Error("SUPABASE_URL / SUPABASE_SECRET_KEY tidak ditemukan di backend/.env");
  }

  const ai = new GoogleGenAI({ apiKey });

  const listRes = await fetch(
    `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/pengetahuan_pht?select=id,slug,opt_id,topik,judul,isi,sumber&order=slug.asc`,
    {
      headers: {
        apikey: supabaseSecretKey,
        Authorization: `Bearer ${supabaseSecretKey}`
      }
    }
  );

  if (!listRes.ok) {
    throw new Error(`Gagal membaca pengetahuan_pht: HTTP ${listRes.status}`);
  }

  const rows = await listRes.json();
  console.log(`Membuat embedding 768-dim (${EMBEDDING_MODEL}) untuk ${rows.length} dokumen PHT...`);

  let updated = 0;
  for (const row of rows) {
    const textForEmbedding = [
      `Judul: ${row.judul}`,
      row.opt_id ? `OPT: ${row.opt_id}` : "",
      `Topik: ${row.topik}`,
      `Isi: ${row.isi}`,
      `Sumber: ${row.sumber}`
    ]
      .filter(Boolean)
      .join("\n");

    const embedRes = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: textForEmbedding,
      config: { outputDimensionality: 768 }
    });

    const values = embedRes.embeddings?.[0]?.values || embedRes.embedding?.values;
    if (!Array.isArray(values) || values.length !== 768) {
      throw new Error(`Embedding tidak valid untuk ${row.slug}`);
    }

    const vectorLiteral = `[${values.join(",")}]`;
    const patchRes = await fetch(
      `${supabaseUrl.replace(/\/+$/, "")}/rest/v1/pengetahuan_pht?id=eq.${encodeURIComponent(row.id)}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseSecretKey,
          Authorization: `Bearer ${supabaseSecretKey}`,
          Prefer: "return=minimal"
        },
        body: JSON.stringify({
          embedding: vectorLiteral,
          updated_at: new Date().toISOString()
        })
      }
    );

    if (!patchRes.ok) {
      const errText = await patchRes.text();
      throw new Error(`Gagal update embedding ${row.slug}: HTTP ${patchRes.status} ${errText}`);
    }

    updated += 1;
    console.log(`  [${updated}/${rows.length}] ${row.slug}`);
  }

  console.log(`Selesai! ${updated} dokumen pengetahuan_pht sudah memiliki vector embedding 768-dim.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
