import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { getCuacaBMKG } from "../src/services/bmkg.service.ts";

interface ForecastRecord {
    local_datetime: string;
    tp?: unknown;
    t: number;
    [key: string]: unknown;
}

interface BMKGFixture {
    lokasi: Record<string, unknown>;
    data: Array<{
        cuaca: unknown[];
    }>;
}

const fixturePath = fileURLToPath(
    new URL(
        "../../docs/references/bmkg-prakiraan-kuningan.json",
        import.meta.url
    )
);

const fixture = JSON.parse(
    readFileSync(fixturePath, "utf8")
) as BMKGFixture;

const allRecords = fixture.data.flatMap(
    group => group.cuaca.flat(Infinity)
) as ForecastRecord[];

const completeDayRecords = allRecords.filter(
    record => record.local_datetime.startsWith("2026-12-13")
);

const partialDayRecords = allRecords.filter(
    record => record.local_datetime.startsWith("2026-12-12")
);

assert.equal(
    completeDayRecords.length,
    8,
    "Fixture harus menyediakan delapan interval untuk 13 Desember."
);

assert.equal(
    partialDayRecords.length,
    4,
    "Fixture harus menyediakan empat interval untuk 12 Desember."
);

function createPayload(records: ForecastRecord[]) {
    return {
        lokasi: fixture.lokasi,
        data: [
            {
                cuaca: [records]
            }
        ]
    };
}

async function fetchForecast(
    kodeAdm4: string,
    records: ForecastRecord[]
) {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () =>
        new Response(
            JSON.stringify(createPayload(records)),
            {
                status: 200,
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

    try {
        return await getCuacaBMKG(kodeAdm4);
    } finally {
        globalThis.fetch = originalFetch;
    }
}

function cloneRecords(
    records: ForecastRecord[]
): ForecastRecord[] {
    return records.map(record => ({ ...record }));
}

test(
    "menghitung hujan jika delapan interval lengkap dan valid",
    async () => {
        const records = cloneRecords(completeDayRecords);

        const rawTotal = records.reduce(
            (total, record) => total + (record.tp as number),
            0
        );

        const expected = Math.round(
            (rawTotal + Number.EPSILON) * 10
        ) / 10;

        const result = await fetchForecast(
            "32.08.09.9001",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            expected
        );
    }
);

test(
    "menghasilkan null jika satu slot hilang meski jumlah record tetap delapan",
    async () => {
        const records = cloneRecords(completeDayRecords);

        // Slot 10:00 hilang, tetapi slot 07:00 terduplikasi.
        records[3] = { ...records[2] };

        assert.equal(records.length, 8);
        assert.equal(
            records[2].local_datetime,
            records[3].local_datetime
        );

        const result = await fetchForecast(
            "32.08.09.9002",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            null
        );
    }
);

test(
    "menghasilkan null untuk tanggal dengan prakiraan parsial",
    async () => {
        const records = cloneRecords(partialDayRecords);

        const result = await fetchForecast(
            "32.08.09.9003",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            null
        );
    }
);

test(
    "menghasilkan null jika nilai tp tidak tersedia",
    async () => {
        const records = cloneRecords(completeDayRecords);

        delete records[0].tp;

        const result = await fetchForecast(
            "32.08.09.9004",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            null
        );
    }
);

test(
    "menolak record yang memiliki tp dengan tipe data salah",
    async () => {
        const records = cloneRecords(completeDayRecords);

        records[0].tp = "0.5";
        records[0].t = 99;

        const result = await fetchForecast(
            "32.08.09.9005",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            null
        );

        assert.ok(
            result.prakiraan[0]!.suhu_max_celcius < 99,
            "Record dengan tp tidak valid seharusnya ditolak."
        );
    }
);

test(
    "menghitung hujan jika cadence 3-jam bergeser (02:00..23:00)",
    async () => {
        const shiftedTimes = [
            "02:00:00",
            "05:00:00",
            "08:00:00",
            "11:00:00",
            "14:00:00",
            "17:00:00",
            "20:00:00",
            "23:00:00"
        ];

        const records = cloneRecords(completeDayRecords).map(
            (record, index) => ({
                ...record,
                local_datetime: `2026-12-25 ${shiftedTimes[index]}`
            })
        );

        const rawTotal = records.reduce(
            (total, record) => total + (record.tp as number),
            0
        );

        const expected = Math.round(
            (rawTotal + Number.EPSILON) * 10
        ) / 10;

        const result = await fetchForecast(
            "32.08.09.9006",
            records
        );

        assert.equal(
            result.prakiraan[0]?.curah_hujan_mm,
            expected
        );
    }
);