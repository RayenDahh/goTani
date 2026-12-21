"use client";

import { apiRequest } from "./client";
import type {
  CreateJadwalPayload,
  JadwalApi,
  UpdateJadwalPayload,
} from "./types";

export interface GetJadwalParams {
  lahan_id?: string;
  dari?: string;
  sampai?: string;
  status?: "semua" | "belum" | "selesai";
}

export async function getJadwalList(
  params: GetJadwalParams = {}
): Promise<JadwalApi[]> {
  const qs = new URLSearchParams();
  if (params.lahan_id) qs.set("lahan_id", params.lahan_id);
  if (params.dari) qs.set("dari", params.dari);
  if (params.sampai) qs.set("sampai", params.sampai);
  if (params.status) qs.set("status", params.status);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";

  const data = await apiRequest<{ jadwal: JadwalApi[] }>(
    `/api/v1/jadwal${suffix}`
  );
  return data.jadwal ?? [];
}

export async function createJadwal(
  payload: CreateJadwalPayload
): Promise<{ jadwal_id: string }> {
  return apiRequest<{ jadwal_id: string }>("/api/v1/jadwal", {
    method: "POST",
    body: payload,
  });
}

export async function updateJadwal(
  jadwalId: string,
  payload: UpdateJadwalPayload
): Promise<JadwalApi> {
  return apiRequest<JadwalApi>(
    `/api/v1/jadwal/${encodeURIComponent(jadwalId)}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
}

export async function deleteJadwal(
  jadwalId: string
): Promise<{ jadwal_id: string; dihapus: boolean }> {
  return apiRequest<{ jadwal_id: string; dihapus: boolean }>(
    `/api/v1/jadwal/${encodeURIComponent(jadwalId)}`,
    { method: "DELETE" }
  );
}
