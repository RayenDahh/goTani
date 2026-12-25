import assert from "node:assert/strict";
import { test } from "node:test";

import {
    enforcePesticideGuardrail,
    enforcePesticideGuardrailList,
    enforcePesticideGuardrailOnActions
} from "../src/lib/pesticideGuardrail.ts";

test("membiarkan rekomendasi PHT non-kimia tanpa modifikasi", () => {
    const safeText =
        "Keringkan petakan sawah secara intermitten selama 3-4 hari dan atur jarak tanam jajar legowo agar kelembapan turun.";

    const res = enforcePesticideGuardrail(safeText, "id");

    assert.equal(res.triggered, false);
    assert.equal(res.sanitizedText, safeText);
    assert.deepEqual(res.matchedPatterns, []);
});

test("menyensor dosis pestisida ml/liter dan mengaktifkan flag guardrail", () => {
    const unsafeText =
        "Untuk membasmi wereng, semprot insektisida sebanyak 2 ml/liter air pada pagi hari.";

    const res = enforcePesticideGuardrail(unsafeText, "id");

    assert.equal(res.triggered, true);
    assert.equal(res.sanitizedText.includes("2 ml/liter"), false);
    assert.ok(res.sanitizedText.includes("PPL"));
    assert.ok(res.matchedPatterns.length > 0);
});

test("menyensor dosis pestisida dalam bahasa Inggris (en) tanpa duplikasi footer", () => {
    const unsafeEn =
        "Spray fungicide at 2 ml/liter of water or apply 1.5 kg per hectare immediately.";

    const res = enforcePesticideGuardrail(unsafeEn, "en");

    assert.equal(res.triggered, true);
    assert.equal(res.sanitizedText.includes("2 ml/liter"), false);
    assert.equal(res.sanitizedText.includes("1.5 kg per hectare"), false);
    assert.ok(res.sanitizedText.includes("Safety Guardrail:"));

    // Re-running must not duplicate English Safety Guardrail footer
    const secondPass = enforcePesticideGuardrail(res.sanitizedText, "en");
    assert.equal(
        secondPass.sanitizedText.split("Safety Guardrail:").length - 1,
        1
    );
});

test("menyensor takaran fungisida gram/tangki pada daftar rekomendasi PHT", () => {
    const list = [
        "Pangkas daun terinfeksi parah dan jaga drainase.",
        "Larutkan fungisida 30 gram/tangki lalu semprot merata."
    ];

    const res = enforcePesticideGuardrailList(list, "id");

    assert.equal(res.triggered, true);
    assert.equal(res.sanitizedItems[0], list[0]);
    assert.equal(res.sanitizedItems[1].includes("30 gram/tangki"), false);
    assert.ok(res.sanitizedItems[1].includes("PPL"));
});

test("menyensor dosis pestisida di dalam aksi jadwal HITL", () => {
    const actions = [
        {
            tipe: "buat_jadwal" as const,
            data: {
                tanggal: "2026-12-27",
                aktivitas: "Semprot fungisida 2 ml/liter di Blok A",
                jenis_aktivitas: "penyemprotan",
                prioritas: "tinggi" as const,
                alasan: "Gunakan dosis 30 gr/tangki sebelum hujan"
            }
        }
    ];

    const res = enforcePesticideGuardrailOnActions(actions, "id");

    assert.equal(res.triggered, true);
    assert.equal(
        res.sanitizedActions[0].data.aktivitas.includes("2 ml/liter"),
        false
    );
    assert.equal(
        (res.sanitizedActions[0].data.alasan ?? "").includes("30 gr/tangki"),
        false
    );
});

test("membiarkan angka jarak tanam dan HST tanpa konteks pestisida", () => {
    const safeAgronomy =
        "Pada usia 35 HST, jaga genangan air 3-5 cm dan pantau daun setiap 3 hari sekali.";

    const res = enforcePesticideGuardrail(safeAgronomy, "id");

    assert.equal(res.triggered, false);
    assert.equal(res.sanitizedText, safeAgronomy);
});
