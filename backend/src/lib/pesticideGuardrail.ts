export interface GuardrailResult {
    triggered: boolean;
    sanitizedText: string;
    matchedPatterns: string[];
}

const CHEMICAL_CONTEXT_REGEX =
    /\b(pestisida|insektisida|fungisida|herbisida|bakterisida|moluskisida|akarisida|rodentisida|racun\s+hama|bahan\s+aktif|semprot(?:an|kan)?|larut(?:kan|an))\b/i;

const DOSAGE_PATTERNS: Array<{ name: string; regex: RegExp }> = [
    {
        name: "volume_per_liquid_or_tank",
        regex: /\b\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:ml|cc|gram|gr|g|sendok\s+makan|sdm|tutup\s+botol)\s*(?:\/|per)\s*(?:liter|l|ltr|tangki|tank|semprotan|ha|hektar)\b/gi
    },
    {
        name: "liter_or_kg_per_hectare",
        regex: /\b\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:liter|l|kg|kilogram)\s*(?:\/|per)\s*(?:ha|hektar)\b/gi
    },
    {
        name: "explicit_dosage_phrase",
        regex: /\b(?:dosis|takaran|konsentrasi)\s*(?:pestisida|insektisida|fungisida|herbisida|bakterisida|penyemprotan)?\s*(?:sebesar|sebanyak|adalah|:)?\s*\d+(?:[.,]\d+)?\s*(?:ml|cc|gram|gr|g|ppm|%)\b/gi
    }
];

function getRedactionNotice(language: "id" | "en"): string {
    if (language === "en") {
        return "[dosage redacted — consult your local agricultural extension officer (PPL)]";
    }
    return "[takaran disensor — konsultasikan dosis aman dengan PPL setempat]";
}

function getSafetyFooter(language: "id" | "en"): string {
    if (language === "en") {
        return "Safety Guardrail: GoTani does not provide chemical pesticide dosages. Please consult your local agricultural extension officer (PPL) before applying chemical pesticides.";
    }
    return "Guardrail Keamanan: GoTani tidak memberikan dosis pestisida kimia. Konsultasikan takaran dan jenis pengendalian kimiawi yang aman dengan PPL/POPT kecamatan setempat.";
}

/**
 * Filter deterministik anti-dosis pestisida kimia.
 * Jika teks menyebut konteks pestisida/penyemprotan sekaligus angka dosis/takaran,
 * pola takaran disensor dan flag `triggered = true` dikembalikan agar backend
 * memaksa `rujuk_penyuluh = true`.
 */
export function enforcePesticideGuardrail(
    text: string,
    language: "id" | "en" = "id"
): GuardrailResult {
    if (!text || !CHEMICAL_CONTEXT_REGEX.test(text)) {
        return {
            triggered: false,
            sanitizedText: text,
            matchedPatterns: []
        };
    }

    let sanitized = text;
    const matchedPatterns: string[] = [];
    const notice = getRedactionNotice(language);

    for (const pattern of DOSAGE_PATTERNS) {
        pattern.regex.lastIndex = 0;
        if (pattern.regex.test(sanitized)) {
            matchedPatterns.push(pattern.name);
            pattern.regex.lastIndex = 0;
            sanitized = sanitized.replace(pattern.regex, notice);
        }
    }

    if (matchedPatterns.length === 0) {
        return {
            triggered: false,
            sanitizedText: text,
            matchedPatterns: []
        };
    }

    const footer = getSafetyFooter(language);
    const finalText = sanitized.includes("Guardrail Keamanan:")
        ? sanitized
        : `${sanitized}\n\n${footer}`;

    return {
        triggered: true,
        sanitizedText: finalText,
        matchedPatterns
    };
}

export function enforcePesticideGuardrailList(
    items: string[],
    language: "id" | "en" = "id"
): { triggered: boolean; sanitizedItems: string[] } {
    let triggered = false;
    const sanitizedItems = items.map(item => {
        const res = enforcePesticideGuardrail(item, language);
        if (res.triggered) {
            triggered = true;
            return res.sanitizedText;
        }
        return item;
    });

    return { triggered, sanitizedItems };
}
