"use client";

import { apiRequest } from "./client";
import type { AsistenChatRequestApi, AsistenChatResponseApi } from "./types";

export async function sendAsistenChat(
  payload: AsistenChatRequestApi
): Promise<AsistenChatResponseApi> {
  return apiRequest<AsistenChatResponseApi>("/api/v1/asisten/chat", {
    method: "POST",
    body: payload,
  });
}
