"use client";

import { apiRequest } from "./client";
import type { CuacaKuninganApi, DashboardApi } from "./types";

export async function getDashboard(lahanId: string): Promise<DashboardApi> {
  return apiRequest<DashboardApi>(
    `/api/v1/dashboard?lahan_id=${encodeURIComponent(lahanId)}`
  );
}

export async function getCuacaByAdm4(
  kodeAdm4: string = "32.08.09.1002"
): Promise<CuacaKuninganApi> {
  return apiRequest<CuacaKuninganApi>(
    `/api/v1/cuaca?kode_adm4=${encodeURIComponent(kodeAdm4)}`,
    { requireAuth: false }
  );
}
