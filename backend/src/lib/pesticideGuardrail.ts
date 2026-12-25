import type { AgentAction } from "./agentActions.js";

export interface GuardrailResult {
    triggered: boolean;
    sanitizedText: string;
    matchedPatterns: string[];
}

const CHEMICAL_CONTEXT_REGEX =
    /\b(pestisida|insektisida|fungisida|herbisida|bakterisida|moluskisida|akarisida|rodentisida|racun\s+hama|bahan\s+aktif|semprot(?:an|kan)?|larut(?:kan|an)|pesticides?|insecticides?|fungicides?|herbicides?|bactericides?|molluscicides?|acaricides?|rodenticides?|agrochemicals?|chemical(?:s)?|active\s+ingredients?|spray(?:ing|ed)?|dilut(?:e|ed|ing|ion)|mix(?:ing|ed)?|drench(?:ing)?|dosis|takaran|dosages?|dose)\b/i;

const DOSAGE_PATTERNS: Array<{ name: string; regex: RegExp }> = [
    {
        name: "volume_per_liquid_or_tank",
        regex: /\b\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:ml|cc|gram|gr|g|sendok\s+makan|sdm|tutup\s+botol|tablespoons?|tbsp|teaspoons?|tsp|capfuls?|fl\s*oz|oz)\s*(?:\/|\bper\b|\bin\b)\s*(?:\d+(?:[.,]\d+)?\s*)?(?:liters?|litres?|ltr|l|tangki|tanks?|semprotan|sprayers?|gallons?|gal|ha|hektar|hectares?|acres?)\b/gi
    },
    {
        name: "liter_or_kg_per_area",
        regex: /\b\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:liters?|litres?|ltr|l|kg|kilograms?|lbs?)\s*(?:\/|\bper\b)\s*(?:ha|hektar|hectares?|acres?)\b/gi
    },
    {
        name: "explicit_dosage_phrase",
        regex: /\b(?:dosis|takaran|konsentrasi|dosage|dose|rate|concentration)\s*(?:pestisida|insektisida|fungisida|herbisida|bakterisida|penyemprotan|pesticide|insecticide|fungicide|herbicide|bactericide|spray(?:ing)?)?\s*(?:sebesar|sebanyak|adalah|of|at|is|:)?\s*\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*(?:ml|cc|gram|gr|g|kg|l|liter|litre|ppm|%)\b/gi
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
 * Filter deterministik anti-dosis pestisida kimia (Bahasa Indonesia & Inggris).
 * Jika teks menyebut konteks pestisida/penyemprotan sekaligus angka dosis/takaran,
 * pola takaran disensor dan flag `triggered = true` dikembalikan agar backend
 * memaksa `rujuk_penyuluh = true`.
 */
export function enforcePesticideGuardrail(
    text: string,
    language: "id" | "en" = "id",
    options?: { includeFooter?: boolean }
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

    const includeFooter = options?.includeFooter ?? true;
    const hasFooter =
        sanitized.includes("Guardrail Keamanan:") ||
        sanitized.includes("Safety Guardrail:");
    const finalText =
        !includeFooter || hasFooter
            ? sanitized
            : `${sanitized}\n\n${getSafetyFooter(language)}`;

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

export function enforcePesticideGuardrailOnActions(
    actions: AgentAction[],
    language: "id" | "en" = "id"
): { triggered: boolean; sanitizedActions: AgentAction[] } {
    let triggered = false;

    const sanitizedActions = actions.map(action => {
        const titleCheck = enforcePesticideGuardrail(
            action.data.aktivitas,
            language,
            { includeFooter: false }
        );
        const reasonCheck = action.data.alasan
            ? enforcePesticideGuardrail(action.data.alasan, language, {
                  includeFooter: false
              })
            : null;

        if (!titleCheck.triggered && !reasonCheck?.triggered) {
            return action;
        }

        triggered = true;

        if (action.tipe === "buat_jadwal") {
            return {
                ...action,
                data: {
                    ...action.data,
                    aktivitas: titleCheck.sanitizedText.slice(0, 160),
                    alasan: reasonCheck
                        ? reasonCheck.sanitizedText.slice(0, 300)
                        : action.data.alasan
                }
            };
        }

        return {
            ...action,
            data: {
                ...action.data,
                aktivitas: titleCheck.sanitizedText.slice(0, 160),
                alasan: reasonCheck
                    ? reasonCheck.sanitizedText.slice(0, 300)
                    : action.data.alasan
            }
        };
    });

    return { triggered, sanitizedActions };
}
