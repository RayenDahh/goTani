"use client";

import { apiRequest } from "./client";
import type {
  CreateLahanPayload,
  CreateLahanResponseApi,
  KecamatanKuninganItemApi,
  LahanApi,
  NearestWilayahApi,
  UpdateLahanPayload,
  WilayahResponseApi,
} from "./types";

export async function getWilayah(
  indukKode?: string
): Promise<WilayahResponseApi> {
  const query = indukKode
    ? `?induk_kode=${encodeURIComponent(indukKode)}`
    : "";
  return apiRequest<WilayahResponseApi>(`/api/v1/wilayah${query}`);
}

export async function getKuninganKecamatanList(): Promise<
  KecamatanKuninganItemApi[]
> {
  const data = await apiRequest<{ kecamatan: KecamatanKuninganItemApi[] }>(
    "/api/v1/wilayah/kuningan",
    { requireAuth: false }
  );
  return data.kecamatan ?? [];
}

export async function getNearestWilayah(
  lat: number,
  lon: number
): Promise<NearestWilayahApi> {
  return apiRequest<NearestWilayahApi>(
    `/api/v1/wilayah/terdekat?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}`,
    { requireAuth: false }
  );
}

export async function getLahanList(): Promise<LahanApi[]> {
  const data = await apiRequest<{ lahan: LahanApi[] }>("/api/v1/lahan");
  return data.lahan ?? [];
}

export async function getLahanById(lahanId: string): Promise<LahanApi> {
  return apiRequest<LahanApi>(`/api/v1/lahan/${encodeURIComponent(lahanId)}`);
}

export async function createLahan(
  payload: CreateLahanPayload
): Promise<CreateLahanResponseApi> {
  return apiRequest<CreateLahanResponseApi>("/api/v1/lahan", {
    method: "POST",
    body: payload,
  });
}

export async function updateLahan(
  lahanId: string,
  payload: UpdateLahanPayload
): Promise<LahanApi> {
  return apiRequest<LahanApi>(`/api/v1/lahan/${encodeURIComponent(lahanId)}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function archiveLahan(
  lahanId: string
): Promise<{ lahan_id: string; diarsipkan: boolean }> {
  return apiRequest<{ lahan_id: string; diarsipkan: boolean }>(
    `/api/v1/lahan/${encodeURIComponent(lahanId)}`,
    { method: "DELETE" }
  );
}
