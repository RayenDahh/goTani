"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";
import { apiRequest, getAuthenticatedUserId } from "./client";
import type { DiagnosaRequestApi, DiagnosaResponseApi } from "./types";

const STORAGE_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_DIAGNOSIS_BUCKET || "padi";

/**
 * Mengunggah Blob/File foto tanaman ke Supabase Storage (bucket privat `padi`)
 * dan mengembalikan signed URL untuk dikirim ke POST /api/v1/diagnosa.
 */
export async function uploadDiagnosisPhoto(blob: Blob): Promise<string> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    throw new Error("Silakan masuk terlebih dahulu untuk mengunggah foto diagnosa.");
  }

  const supabase = getSupabaseBrowserClient();
  const ext = blob.type.includes("png")
    ? "png"
    : blob.type.includes("webp")
      ? "webp"
      : "jpg";
  const filePath = `${userId}/scan-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, blob, {
      contentType: blob.type || "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Gagal mengunggah foto ke penyimpanan (${uploadError.message}).`
    );
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(filePath, 60 * 60);

  if (signedError || !signedData?.signedUrl) {
    throw new Error("Gagal membuat tautan akses foto untuk analisis AI.");
  }

  return signedData.signedUrl;
}

export async function createDiagnosa(
  payload: DiagnosaRequestApi
): Promise<DiagnosaResponseApi> {
  return apiRequest<DiagnosaResponseApi>("/api/v1/diagnosa", {
    method: "POST",
    body: payload,
  });
}
