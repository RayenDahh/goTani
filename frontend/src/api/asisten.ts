"use client";

import { apiRequest } from "./client";
import type {
  AsistenChatHistoryResponseApi,
  AsistenChatRequestApi,
  AsistenChatResponseApi
} from "./types";

export async function getLatestAsistenChat(
  lahanId: string
): Promise<AsistenChatHistoryResponseApi> {
  return apiRequest<AsistenChatHistoryResponseApi>(
    `/api/v1/asisten/chat?lahan_id=${encodeURIComponent(lahanId)}`
  );
}

export async function sendAsistenChat(
  payload: AsistenChatRequestApi
): Promise<AsistenChatResponseApi> {
  return apiRequest<AsistenChatResponseApi>("/api/v1/asisten/chat", {
    method: "POST",
    body: payload,
  });
}
