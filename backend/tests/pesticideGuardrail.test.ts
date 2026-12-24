import assert from "node:assert/strict";
import { test } from "node:test";

import {
    enforcePesticideGuardrail,
    enforcePesticideGuardrailList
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

test("membiarkan angka jarak tanam dan HST tanpa konteks pestisida", () => {
    const safeAgronomy =
        "Pada usia 35 HST, jaga genangan air 3-5 cm dan pantau daun setiap 3 hari sekali.";

    const res = enforcePesticideGuardrail(safeAgronomy, "id");

    assert.equal(res.triggered, false);
    assert.equal(res.sanitizedText, safeAgronomy);
});
