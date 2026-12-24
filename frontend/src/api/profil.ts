"use client";

import { apiRequest } from "./client";
import type { ProfilApi, UpdateProfilPayload } from "./types";

export async function getProfil(): Promise<ProfilApi> {
  return apiRequest<ProfilApi>("/api/v1/profil");
}

export async function updateProfil(
  payload: UpdateProfilPayload
): Promise<ProfilApi> {
  return apiRequest<ProfilApi>("/api/v1/profil", {
    method: "PATCH",
    body: payload,
  });
}
