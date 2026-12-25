export const PRIORITAS = ["rendah", "sedang", "tinggi"] as const;

export const JENIS_AKTIVITAS = [
    "tanam",
    "pemupukan",
    "penyemprotan",
    "pengairan",
    "penyiangan",
    "pemantauan",
    "panen",
    "lainnya"
] as const;

export type PrioritasValue = (typeof PRIORITAS)[number];

export interface CreateScheduleAction {
    tipe: "buat_jadwal";
    data: {
        tanggal: string;
        aktivitas: string;
        jenis_aktivitas: string;
        prioritas: PrioritasValue;
        alasan?: string | null;
    };
}

export interface RescheduleAction {
    tipe: "ubah_jadwal";
    data: {
        jadwal_id: string;
        tanggal_lama: string | null;
        tanggal_baru: string;
        aktivitas: string;
        prioritas: PrioritasValue;
        alasan: string | null;
    };
}

export type AgentAction = CreateScheduleAction | RescheduleAction;

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
    return (
        typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            value
        )
    );
}

function isValidDate(value: unknown): value is string {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return false;
    }
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

function isOneOf<T extends readonly string[]>(
    values: T,
    value: unknown
): value is T[number] {
    return typeof value === "string" && values.includes(value as T[number]);
}

/**
 * Memvalidasi daftar aksi_disarankan dari AI Agent.
 * Mendukung multi-aksi: `buat_jadwal` dan `ubah_jadwal` (reschedule).
 */
export function parseAgentActions(value: unknown): AgentAction[] | null {
    if (!Array.isArray(value)) return null;

    const actions: AgentAction[] = [];

    for (const item of value.slice(0, 8)) {
        if (!isRecord(item) || !isRecord(item.data)) {
            continue;
        }

        if (item.tipe === "buat_jadwal") {
            const { tanggal, aktivitas, jenis_aktivitas, prioritas, alasan } =
                item.data;

            if (
                !isValidDate(tanggal) ||
                typeof aktivitas !== "string" ||
                !aktivitas.trim()
            ) {
                continue;
            }

            const normalizedJenis =
                jenis_aktivitas === "pengendalian_opt"
                    ? "penyemprotan"
                    : jenis_aktivitas;
            const safeJenisAktivitas = isOneOf(JENIS_AKTIVITAS, normalizedJenis)
                ? normalizedJenis
                : "lainnya";
            const safePrioritas: PrioritasValue = isOneOf(PRIORITAS, prioritas)
                ? prioritas
                : "sedang";

            actions.push({
                tipe: "buat_jadwal",
                data: {
                    tanggal,
                    aktivitas: aktivitas.trim().slice(0, 160),
                    jenis_aktivitas: safeJenisAktivitas,
                    prioritas: safePrioritas,
                    alasan:
                        typeof alasan === "string" && alasan.trim()
                            ? alasan.trim().slice(0, 300)
                            : null
                }
            });
            continue;
        }

        if (item.tipe === "ubah_jadwal") {
            const {
                jadwal_id,
                tanggal_lama,
                tanggal_baru,
                aktivitas,
                prioritas,
                alasan
            } = item.data;

            if (
                !isUuid(jadwal_id) ||
                !isValidDate(tanggal_baru) ||
                typeof aktivitas !== "string" ||
                !aktivitas.trim()
            ) {
                continue;
            }

            const safePrioritas: PrioritasValue = isOneOf(PRIORITAS, prioritas)
                ? prioritas
                : "sedang";

            actions.push({
                tipe: "ubah_jadwal",
                data: {
                    jadwal_id,
                    tanggal_lama: isValidDate(tanggal_lama)
                        ? tanggal_lama
                        : null,
                    tanggal_baru,
                    aktivitas: aktivitas.trim().slice(0, 160),
                    prioritas: safePrioritas,
                    alasan:
                        typeof alasan === "string" && alasan.trim()
                            ? alasan.trim().slice(0, 300)
                            : null
                }
            });
        }
    }

    return actions;
}
