
export interface CuacaSaatIni {
    kondisi: string;
    suhu_celcius: number;
    kelembapan_persen: number;
    curah_hujan_mm: number | null;
}

export interface PrakiraanCuaca {
    tanggal: string;
    kondisi: string;
    suhu_min_celcius: number;
    suhu_max_celcius: number;
    curah_hujan_mm: number | null;
}

export interface DataCuacaBMKG {
    lokasi: string;
    saat_ini: CuacaSaatIni;
    prakiraan: PrakiraanCuaca[];
    diperbarui_pada: string;
}

interface BMKGForecast {
    localDateTime: string;
    tanggal: string;
    suhu: number;
    kelembapan: number;
    curahHujan: number | null;
    kodeCuaca: number;
    kondisi: string;
}

interface CacheEntry {
    data: DataCuacaBMKG;
    expiresAt: number;
}

type JsonObject = Record<string, unknown>;

export const DEFAULT_KUNINGAN_ADM4 = "32.08.09.1002";

const BMKG_URL =
    "https://www.bmkg.go.id/publik/cuaca/";

const CACHE_MINUTES = (() => {
    const value = Number(process.env.BMKG_CACHE_MENIT ?? 30);

    return Number.isInteger(value) &&
        value >= 1 &&
        value <= 1440
        ? value
        : 30;
})();

const cache = new Map<string, CacheEntry>();

const pendingRequests = new Map<
    string,
    Promise<DataCuacaBMKG>
>();

function isObject(value: unknown): value is JsonObject {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
}

function getString(value: unknown): string | null {
    return typeof value === "string" && value.trim()
        ? value.trim()
        : null;
}

function getNumber(value: unknown): number | null {
    return typeof value === "number" &&
        Number.isFinite(value)
        ? value
        : null;
}

function roundOne(value: number): number {
    return Math.round((value + Number.EPSILON) * 10) / 10;
}

// BMKG menggunakan waktu lokal tanpa offset pada local_datetime.
function getJakartaLocalTime(): string {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const values: Record<string, string> = {};

    for (const part of parts) {
        values[part.type] = part.value;
    }

    return [
        `${values.year}-${values.month}-${values.day}`,
        `${values.hour}:${values.minute}:${values.second}`
    ].join(" ");
}

// Tingkat kondisi cuaca untuk menentukan kondisi
// yang paling dominan dalam satu hari.
function getWeatherSeverity(code: number): number {
    const severity: Record<number, number> = {
        0: 0,
        1: 0,
        2: 1,
        3: 2,
        4: 3,
        10: 3,
        17: 8,
        45: 3,
        60: 4,
        61: 4,
        63: 5,
        65: 6,
        95: 8,
        96: 8,
        99: 8
    };

    return severity[code] ?? 0;
}

// Mengubah satu objek data BMKG menjadi format internal.
function parseForecast(value: unknown): BMKGForecast | null {
    if (!isObject(value)) return null;

    const localDateTime = getString(value.local_datetime);

    const suhu = getNumber(value.t);
    const kelembapan = getNumber(value.hu);
    const rainfallIsProvided =
        value.tp !== undefined &&
        value.tp !== null;
    const curahHujan = rainfallIsProvided
        ? getNumber(value.tp)
        : null;
    const kondisi = getString(value.weather_desc);
    const kodeCuaca = getNumber(value.weather);

    if (
        !localDateTime ||
        !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(
            localDateTime
        ) ||
        suhu === null ||
        kelembapan === null ||
        (rainfallIsProvided &&
            (curahHujan === null || curahHujan < 0)) ||
        !kondisi
    ) {
        return null;
    }

    return {
        localDateTime,
        tanggal: localDateTime.slice(0, 10),
        suhu,
        kelembapan,
        curahHujan,
        kodeCuaca: kodeCuaca ?? -1,
        kondisi
    };
}

// Mengambil kondisi yang paling sering muncul.
// Jika jumlahnya sama, kondisi dengan intensitas
// cuaca lebih tinggi diprioritaskan.
function getDominantCondition(
    entries: BMKGForecast[]
): string {
    const counts = new Map<
        string,
        { jumlah: number; severity: number }
    >();

    for (const entry of entries) {
        const existing = counts.get(entry.kondisi);

        if (existing) {
            existing.jumlah += 1;
        } else {
            counts.set(entry.kondisi, {
                jumlah: 1,
                severity: getWeatherSeverity(entry.kodeCuaca)
            });
        }
    }

    const sorted = [...counts.entries()].sort(
        (a, b) => {
            if (b[1].jumlah !== a[1].jumlah) {
                return b[1].jumlah - a[1].jumlah;
            }

            return b[1].severity - a[1].severity;
        }
    );

    return sorted[0]?.[0] ?? "Tidak diketahui";
}

// Total hujan hanya valid jika seluruh 8 slot 3-jam harian tersedia tepat satu kali
// (baik cadence 00/03/.../21, 01/04/.../22, maupun 02/05/.../23 WIB).
function hasCompleteDailyCoverage(
    records: BMKGForecast[]
): boolean {
    if (records.length !== 8) {
        return false;
    }

    const hours: number[] = [];

    for (const record of records) {
        const timePart = record.localDateTime.slice(11);
        const match = /^(\d{2}):00:00$/.exec(timePart);

        if (!match) {
            return false;
        }

        hours.push(Number(match[1]));
    }

    hours.sort((a, b) => a - b);

    for (let i = 1; i < hours.length; i += 1) {
        if (hours[i] - hours[i - 1] !== 3) {
            return false;
        }
    }

    return true;
}

export function buildWeatherAdvice(
    saatIni: CuacaSaatIni,
    prakiraan: PrakiraanCuaca[] = []
): string {
    const kondisiLower = saatIni.kondisi.toLowerCase();
    const besokHujan = prakiraan.some(
        item =>
            item.kondisi.toLowerCase().includes("hujan") ||
            item.kondisi.toLowerCase().includes("petir")
    );

    if (kondisiLower.includes("petir") || kondisiLower.includes("hujan lebat")) {
        return "Waspada hujan lebat/petir. Tunda aktivitas penyemprotan dan periksa saluran drainase sawah.";
    }

    if (
        kondisiLower.includes("hujan") ||
        (saatIni.curah_hujan_mm !== null && saatIni.curah_hujan_mm > 0)
    ) {
        return "Berpotensi hujan. Tunda penyemprotan pupuk daun atau pestisida agar tidak tercuci air hujan.";
    }

    if (saatIni.kelembapan_persen >= 85) {
        return besokHujan
            ? "Kelembapan tinggi & potensi hujan mendatang. Pantau risiko jamur (blas/bercak daun) pada padi."
            : "Kelembapan udara tinggi. Pantau gejala penyakit jamur dan pastikan sirkulasi air lahan baik.";
    }

    if (besokHujan) {
        return "Cuaca relatif kondusif hari ini, namun potensi hujan di hari mendatang. Jadwalkan perawatan lebih awal.";
    }

    return "Cuaca relatif kondusif untuk pemantauan lahan, pemupukan, atau perawatan rutin padi.";
}

// Menggabungkan data BMKG per tanggal lokal.
function aggregateDailyForecast(
    entries: BMKGForecast[],
    hari: number
): PrakiraanCuaca[] {
    const grouped = new Map<string, BMKGForecast[]>();

    for (const entry of entries) {
        const group = grouped.get(entry.tanggal) ?? [];

        group.push(entry);
        grouped.set(entry.tanggal, group);
    }

    return [...grouped.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(0, hari)
        .map(([tanggal, records]) => {
            const temperatures = records.map(
                record => record.suhu
            );

            const hasCompleteRainfall =
                hasCompleteDailyCoverage(records) &&
                records.every(
                record => record.curahHujan !== null
            );

            const totalRainfall = hasCompleteRainfall
                ? records.reduce(
                    (total, record) =>
                        total + (record.curahHujan ?? 0),
                    0
                )
                : null;

            return {
                tanggal,
                kondisi: getDominantCondition(records),
                suhu_min_celcius: Math.min(...temperatures),
                suhu_max_celcius: Math.max(...temperatures),
                curah_hujan_mm: totalRainfall === null ? null : roundOne(totalRainfall)
            };
        });
}

// Mengambil dan mengolah respons asli BMKG.
async function fetchBMKG(
    kodeAdm4: string
): Promise<DataCuacaBMKG> {
    const url = `${BMKG_URL}${encodeURIComponent(kodeAdm4)}`;

    const response = await fetch(url, {
        headers: {
            Accept: "application/json"
        },
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error(
            `BMKG mengembalikan HTTP ${response.status}.`
        );
    }

    const payload: unknown = await response.json();

    if (!isObject(payload) || !isObject(payload.lokasi)) {
        throw new Error("Struktur respons BMKG tidak valid.");
    }

    const lokasi = payload.lokasi;

    if (!Array.isArray(payload.data)) {
        throw new Error("Data prakiraan BMKG tidak tersedia.");
    }

    const kecamatan =
        getString(lokasi.kecamatan) ??
        getString(lokasi.desa);

    const kabupaten =
        getString(lokasi.kotkab);

    if (!kecamatan || !kabupaten) {
        throw new Error("Informasi lokasi BMKG tidak lengkap.");
    }

    const rawRecords: unknown[] = [];

    // Struktur BMKG berupa array bertingkat:
    // data -> cuaca -> kelompok waktu -> objek cuaca.
    for (const item of payload.data) {
        if (!isObject(item) || !Array.isArray(item.cuaca)) {
            continue;
        }

        rawRecords.push(
            ...item.cuaca.flat(Infinity)
        );
    }

    const forecasts = rawRecords
        .map(parseForecast)
        .filter(
            (item): item is BMKGForecast => item !== null
        )
        .sort((a, b) =>
            a.localDateTime.localeCompare(b.localDateTime)
        );

    if (forecasts.length === 0) {
        throw new Error("Tidak ada data cuaca BMKG yang valid.");
    }

    const nowLocal = getJakartaLocalTime();

    // Pilih prakiraan terdekat yang belum berlalu.
    // Jika semua data sudah berlalu, gunakan data terakhir.
    const currentForecast =
        forecasts.find(
            item => item.localDateTime >= nowLocal
        ) ?? forecasts[forecasts.length - 1];

    return {
        lokasi: `${kecamatan}, ${kabupaten}`,

        saat_ini: {
            kondisi: currentForecast.kondisi,
            suhu_celcius: currentForecast.suhu,
            kelembapan_persen: currentForecast.kelembapan,
            curah_hujan_mm: currentForecast.curahHujan
        },

        prakiraan: aggregateDailyForecast(forecasts, 3),

        // Waktu backend berhasil mengambil data BMKG.
        diperbarui_pada: new Date().toISOString()
    };
}

// API utama yang dipakai oleh dashboard dan endpoint internal.
export async function getCuacaBMKG(
    kodeAdm4: string,
    hari: number = 3
): Promise<DataCuacaBMKG> {
    if (!/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/.test(kodeAdm4)) {
        throw new Error("Kode wilayah ADM4 tidak valid.");
    }

    if (
        !Number.isInteger(hari) ||
        hari < 1 ||
        hari > 3
    ) {
        throw new Error("Jumlah hari harus antara 1 sampai 3.");
    }

    const now = Date.now();

    // Gunakan cache jika masih berlaku.
    const cached = cache.get(kodeAdm4);

    if (cached && cached.expiresAt > now) {
        return {
            ...cached.data,
            prakiraan: cached.data.prakiraan.slice(0, hari)
        };
    }

    // Cegah beberapa permintaan wilayah yang sama
    // memanggil server BMKG secara bersamaan.
    let request = pendingRequests.get(kodeAdm4);

    if (!request) {
        request = fetchBMKG(kodeAdm4)
            .then(data => {
                cache.set(kodeAdm4, {
                    data,
                    expiresAt:
                        Date.now() + CACHE_MINUTES * 60 * 1000
                });

                return data;
            })
            .finally(() => {
                pendingRequests.delete(kodeAdm4);
            });

        pendingRequests.set(kodeAdm4, request);
    }

    const data = await request;

    return {
        ...data,
        prakiraan: data.prakiraan.slice(0, hari)
    };
}