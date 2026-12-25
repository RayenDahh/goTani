export type HitlDecisionStatus = "pending" | "approved" | "rejected";

export interface StoredHitlDecision {
  status: "approved" | "rejected";
  appliedDate?: string;
  updatedAt: string;
}

const HITL_STORAGE_KEY = "gotani_hitl_decisions_v1";

export function buildHitlKey(params: {
  lahanId?: string | null;
  tipe: "buat_jadwal" | "ubah_jadwal";
  jadwalId?: string | null;
  tanggal: string;
  aktivitas: string;
}): string {
  const normalizedTitle = params.aktivitas.trim().toLowerCase().slice(0, 80);
  return [
    params.lahanId ?? "default",
    params.tipe,
    params.jadwalId ?? "",
    params.tanggal,
    normalizedTitle,
  ].join("|");
}

export function loadHitlDecisions(): Record<string, StoredHitlDecision> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(HITL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Record<string, StoredHitlDecision>;
  } catch {
    return {};
  }
}

export function saveHitlDecision(
  key: string,
  status: "approved" | "rejected",
  appliedDate?: string
): Record<string, StoredHitlDecision> {
  const current = loadHitlDecisions();
  const next: Record<string, StoredHitlDecision> = {
    ...current,
    [key]: {
      status,
      appliedDate,
      updatedAt: new Date().toISOString(),
    },
  };

  // Batasi ukuran cache agar localStorage tetap ringan
  const entries = Object.entries(next);
  const trimmed =
    entries.length > 120
      ? Object.fromEntries(entries.slice(entries.length - 120))
      : next;

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(HITL_STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Abaikan jika storage penuh / mode privat
    }
  }
  return trimmed;
}

export function clearHitlDecisions(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(HITL_STORAGE_KEY);
  } catch {
    // Abaikan jika storage tidak tersedia
  }
}
