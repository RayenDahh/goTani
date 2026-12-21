"use client";

import { apiRequest } from "./client";
import type { DashboardApi } from "./types";

export async function getDashboard(lahanId: string): Promise<DashboardApi> {
  return apiRequest<DashboardApi>(
    `/api/v1/dashboard?lahan_id=${encodeURIComponent(lahanId)}`
  );
}
