"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";
import { apiRequest, getAuthenticatedUserId } from "./client";
import type { DiagnosaRequestApi, DiagnosaResponseApi } from "./types";

const STORAGE_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_DIAGNOSIS_BUCKET || "padi";

/**
 * Mengunggah Blob/File foto tanaman ke Supabase Storage (bucket privat)
 * dan mengembalikan signed URL untuk dikirim ke POST /api/v1/diagnosa.
 * Jika gagal (misalnya bucket belum dibuat), mengembalikan null agar pemanggil bisa fallback.
 */
export async function uploadDiagnosisPhoto(blob: Blob): Promise<string | null> {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return null;

    const supabase = getSupabaseBrowserClient();
    const ext = blob.type.includes("png") ? "png" : "jpg";
    const filePath = `${userId}/scan-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(filePath, blob, {
        contentType: blob.type || "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      return null;
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(filePath, 60 * 60);

    if (signedError || !signedData?.signedUrl) {
      return null;
    }

    return signedData.signedUrl;
  } catch {
    return null;
  }
}

export async function createDiagnosa(
  payload: DiagnosaRequestApi
): Promise<DiagnosaResponseApi> {
  return apiRequest<DiagnosaResponseApi>("/api/v1/diagnosa", {
    method: "POST",
    body: payload,
  });
}
