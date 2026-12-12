const SOURCE_URL =
    process.env.DISKATAN_SOURCE_URL ??
    "https://diskatan.kuningankab.go.id/datadaninformasi";

    const DATASET_NAMES = [
    "padiPalawijaGrouped",
    "tanamanPanganData",
    "hortikulturaGrouped",
    "sayuranData",
    "perkebunanGrouped",
    "perkebunanTahunanData"
    ] as const;

    type DatasetName = (typeof DATASET_NAMES)[number];
    type JsonObject = Record<string, unknown>;

    export interface DiskatanDatasetPreview {
    name: DatasetName;
    topLevelKeys: string[];
    recordCount: number;
    sampleRecord: JsonObject | null;
    }

    export interface DiskatanCollectionPreview {
    sourceUrl: string;
    fetchedAt: string;
    httpStatus: number;
    contentType: string;
    htmlSize: number;
    rawDatasets: Record<DatasetName, JsonObject>;
    datasets: DiskatanDatasetPreview[];
    }

    function isRecord(value: unknown): value is JsonObject {
    return (
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
    );
    }

    function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    /**
     * Mengambil isi object literal JavaScript berdasarkan
     * nama variabelnya tanpa menjalankan JavaScript sumber.
     */
    function extractObject(
    source: string,
    variableName: string
    ): JsonObject {
    const declaration = new RegExp(
        `\\b(?:const|let|var)\\s+${escapeRegExp(variableName)}\\s*=\\s*`,
        "m"
    );

    const match = declaration.exec(source);

    if (!match) {
        throw new Error(
        `Variabel ${variableName} tidak ditemukan di HTML.`
        );
    }

    const start = match.index + match[0].length;

    if (source[start] !== "{") {
        throw new Error(
        `Format data ${variableName} bukan object literal.`
        );
    }

    let depth = 0;
    let quote: string | null = null;
    let escaped = false;
    let lineComment = false;
    let blockComment = false;

    for (let i = start; i < source.length; i++) {
        const char = source[i];
        const next = source[i + 1];

        if (lineComment) {
        if (char === "\n") lineComment = false;
        continue;
        }

        if (blockComment) {
        if (char === "*" && next === "/") {
            blockComment = false;
            i++;
        }
        continue;
        }

        if (quote) {
        if (escaped) {
            escaped = false;
        } else if (char === "\\") {
            escaped = true;
        } else if (char === quote) {
            quote = null;
        }
        continue;
        }

        if (char === "/" && next === "/") {
        lineComment = true;
        i++;
        continue;
        }

        if (char === "/" && next === "*") {
        blockComment = true;
        i++;
        continue;
        }

        if (char === '"' || char === "'" || char === "`") {
        quote = char;
        continue;
        }

        if (char === "{") depth++;

        if (char === "}") {
        depth--;

        if (depth === 0) {
            const objectText = source.slice(start, i + 1);

            try {
            const parsed: unknown = JSON.parse(objectText);

            if (!isRecord(parsed)) {
                throw new Error("Hasil bukan object JSON.");
            }

            return parsed;
            } catch {
            throw new Error(
                `Data ${variableName} bukan JSON valid. ` +
                "Collector tidak akan menjalankan JavaScript dari sumber."
            );
            }
        }
        }
    }

    throw new Error(
        `Penutup object ${variableName} tidak ditemukan.`
    );
    }

    function countRecords(value: unknown): number {
    if (Array.isArray(value)) {
        const objectRows = value.filter(isRecord);

        if (objectRows.length === value.length) {
        return objectRows.length;
        }

        return value.reduce<number>(
        (total, item) => total + countRecords(item),
        0
        );
    }

    if (isRecord(value)) {
        return Object.values(value).reduce<number>(
        (total, item) => total + countRecords(item),
        0
        );
    }

    return 0;
    }

    function findSampleRecord(
    value: unknown
    ): JsonObject | null {
    if (Array.isArray(value)) {
        const firstRecord = value.find(isRecord);

        if (firstRecord) return firstRecord;

        for (const item of value) {
        const result = findSampleRecord(item);
        if (result) return result;
        }
    }

    if (isRecord(value)) {
        for (const item of Object.values(value)) {
        const result = findSampleRecord(item);
        if (result) return result;
        }
    }

    return null;
    }

    export async function collectDiskatanData():
    Promise<DiskatanCollectionPreview> {

    const url = new URL(SOURCE_URL);

    if (
        url.protocol !== "https:" ||
        url.hostname !== "diskatan.kuningankab.go.id"
    ) {
        throw new Error("Alamat sumber DISKATAN tidak diizinkan.");
    }

    const response = await fetch(url, {
        method: "GET",
        headers: {
        Accept: "text/html",
        "User-Agent": "goTani-Public-Data-Collector/1.0"
        },
        signal: AbortSignal.timeout(30000)
    });

    if (!response.ok) {
        throw new Error(
        `DISKATAN mengembalikan HTTP ${response.status}.`
        );
    }

    const finalUrl = new URL(response.url);

    if (finalUrl.hostname !== "diskatan.kuningankab.go.id") {
        throw new Error("Sumber melakukan redirect ke host lain.");
    }

    const contentType =
        response.headers.get("content-type") ?? "";

    if (!contentType.includes("text/html")) {
        throw new Error(
        `Respons bukan HTML. Content-Type: ${contentType}`
        );
    }

    const html = await response.text();

    if (html.length > 25_000_000) {
        throw new Error("Ukuran HTML melebihi batas 25 MB.");
    }

    const datasets: DiskatanDatasetPreview[] = [];
    const rawDatasets = {} as Record<DatasetName, JsonObject>;

    for (const name of DATASET_NAMES) {
        const data = extractObject(html, name);
        rawDatasets[name] = data;

        datasets.push({
            name,
            topLevelKeys: Object.keys(data),
            recordCount: countRecords(data),
            sampleRecord: findSampleRecord(data)
            });
        }

    return {
        sourceUrl: url.toString(),
        fetchedAt: new Date().toISOString(),
        httpStatus: response.status,
        contentType,
        htmlSize: html.length,
        rawDatasets,
        datasets
    };
}