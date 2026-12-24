"use client";

import { apiRequest } from "./client";
import type { CreateLogPayload, RiwayatResponseApi } from "./types";

export async function getRiwayat(
  lahanId: string,
  limit = 20
): Promise<RiwayatResponseApi> {
  return apiRequest<RiwayatResponseApi>(
    `/api/v1/riwayat?lahan_id=${encodeURIComponent(lahanId)}&limit=${limit}`
  );
}

export async function createLogAktivitas(
  payload: CreateLogPayload
): Promise<{ log_id: string }> {
  return apiRequest<{ log_id: string }>("/api/v1/log", {
    method: "POST",
    body: payload,
  });
}
