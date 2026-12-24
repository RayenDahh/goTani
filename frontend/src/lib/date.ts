const JAKARTA_TZ = "Asia/Jakarta";

export function getJakartaTodayIso(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, offsetDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function isoToUtcDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatWeekdayShortId(isoDate: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    timeZone: "UTC",
  }).format(isoToUtcDate(isoDate));
}

export function formatShortDayMonthId(isoDate: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(isoToUtcDate(isoDate));
}

export function formatMonthYearId(isoDate: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(isoToUtcDate(isoDate));
}

export interface DayStripItem {
  iso: string;
  day: string;
  num: string;
  isToday: boolean;
}

export function buildDaysStrip(count = 6, startOffset = 0): DayStripItem[] {
  const todayIso = getJakartaTodayIso();
  return Array.from({ length: count }, (_, idx) => {
    const iso = addDaysIso(todayIso, startOffset + idx);
    return {
      iso,
      day: formatWeekdayShortId(iso),
      num: iso.slice(8, 10),
      isToday: iso === todayIso,
    };
  });
}
