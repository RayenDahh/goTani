"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  archiveLahan,
  createJadwal,
  createLahan,
  createLogAktivitas,
  deleteJadwal,
  getAccessToken,
  getCuacaByAdm4,
  getDashboard,
  getJadwalList,
  getLahanList,
  getNearestWilayah,
  getProfil,
  getRiwayat,
  isUuid,
  updateJadwal,
  updateLahan,
  updateProfil,
  type CatatanAktivitasItemApi,
  type CuacaHariIniApi,
  type JadwalApi,
  type LahanApi,
  type NearestWilayahApi,
  type PrakiraanMendatangApi,
  type PrioritasApi,
  type RiwayatDiagnosaItemApi,
  type SumberJadwalApi,
} from "@/api";
import { isSupabaseConfigured } from "@/lib/auth";
import {
  addDaysIso,
  formatShortDayMonthId,
  formatWeekdayShortId,
  getJakartaTodayIso,
} from "@/lib/date";
import { GeolocationError, requestBrowserLocation } from "@/lib/geolocation";
import { clearHitlDecisions } from "@/lib/hitlDecisions";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { AppLang } from "@/lib/i18n";

export interface LandItem {
  id: string;
  name: string;
  commodity: string;
  variety: string;
  area: string;
  location: string;
  kodeAdm4?: string;
  kecamatan?: string;
  desa?: string;
  lat?: number | null;
  lon?: number | null;
  startDate?: string;
  phase: string;
  dayCount: number;
  totalDays: number;
  healthScore: number;
  growthIndex: number;
  statusLabel: string;
  statusTone: "healthy" | "warning" | "danger";
  footerNote: string;
  humidity: string;
  pestRisk: string;
  temp: string;
  nutrition: string;
  weeklyTrend: number[];
  weeklyLabels: string[];
  aiMonitoring: boolean;
}

export type AgendaStatus = "Selesai" | "Berjalan" | "Terjadwal";

export interface ScheduleItem {
  id: string;
  lahanId?: string;
  tanggal?: string;
  dayNum: string;
  time: string;
  title: string;
  subtitle: string;
  landName: string;
  activityType: string;
  status: AgendaStatus;
  accent: string;
  fromAi?: boolean;
  prioritas?: PrioritasApi;
  sumber?: SumberJadwalApi;
  diagnosaId?: string | null;
}

export interface NotifItem {
  id: string;
  group: "Hari Ini" | "Kemarin";
  category: "peringatan" | "agen";
  title: string;
  desc: string;
  time: string;
  unread: boolean;
  ctaLabel?: string;
  ctaHref?: string;
  iconBg: string;
  iconColor: string;
  iconType: "rain" | "alert" | "leaf" | "water";
}

export interface AgentLogItem {
  id: string;
  title: string;
  time: string;
  status: "Selesai" | "Disetujui" | "Ditolak";
}

export interface FarmerProfile {
  name: string;
  shortName: string;
  initials: string;
  location: string;
  phone: string;
  scanCount: number;
}

export interface UserPreferences {
  proactiveMode: boolean;
  autoWeather: boolean;
  earlyPestAlert: boolean;
  sundaVoice: boolean;
  rainAlert: boolean;
  dataSaver: boolean;
  voiceReply: boolean;
}

interface GoTaniState {
  language: AppLang;
  farmer: FarmerProfile;
  lands: LandItem[];
  activeLandId: string;
  schedules: ScheduleItem[];
  agentLogs: AgentLogItem[];
  preferences: UserPreferences;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  proactiveMode: true,
  autoWeather: true,
  earlyPestAlert: true,
  sundaVoice: true,
  rainAlert: true,
  dataSaver: true,
  voiceReply: true,
};

const INITIAL_STATE: GoTaniState = {
  language: "id",
  farmer: {
    name: "Petani GoTani",
    shortName: "Petani",
    initials: "GT",
    location: "Kab. Kuningan, Jawa Barat",
    phone: "",
    scanCount: 0,
  },
  activeLandId: "",
  lands: [],
  schedules: [],
  agentLogs: [],
  preferences: DEFAULT_PREFERENCES,
};

const PREFS_STORAGE_KEY = "gotani_user_prefs_v1";
const READ_NOTIFS_STORAGE_KEY = "gotani_read_notifs_v1";
const GPS_PROMPTED_KEY = "gotani_gps_prompted_v1";
const DEFAULT_KUNINGAN_ADM4 = "32.08.09.1002";

let clientIdCounter = 0;

function makeClientId(prefix: string): string {
  clientIdCounter += 1;
  return `${prefix}-${Date.now()}-${clientIdCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseAreaToM2(area: string): number {
  const lower = area.trim().toLowerCase();
  const isM2 =
    /\bm\s*(?:2|²)\b/.test(lower) || lower.includes("meter");

  // Hapus satuan terlebih dahulu agar angka "2" pada "m2" tidak menempel ke nilai luas
  const stripped = lower
    .replace(/meter\s*persegi|hektar|\bha\b|\bm\s*(?:2|²)\b|\bmeter\b/g, " ")
    .replace(/[^0-9.,]/g, "")
    .trim();

  if (!stripped) return 5000;

  let numericStr = stripped;
  if (stripped.includes(".") && stripped.includes(",")) {
    numericStr = stripped.replace(/\./g, "").replace(",", ".");
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(stripped)) {
    numericStr = stripped.replace(/\./g, "");
  } else {
    numericStr = stripped.replace(",", ".");
  }

  const num = parseFloat(numericStr);
  if (!Number.isFinite(num) || num <= 0) return 5000;
  return isM2 ? Math.round(num) : Math.round(num * 10000);
}

function mapActivityTypeToApi(activityType: string): string {
  const lower = activityType.toLowerCase();
  if (lower.includes("tanam")) return "tanam";
  if (lower.includes("pupuk")) return "pemupukan";
  if (
    lower.includes("siram") ||
    lower.includes("air") ||
    lower.includes("irigasi")
  ) {
    return "pengairan";
  }
  if (lower.includes("siang") || lower.includes("gulma")) return "penyiangan";
  if (lower.includes("semprot") || lower.includes("hama") || lower.includes("opt")) {
    return "penyemprotan";
  }
  if (lower.includes("panen")) return "panen";
  if (lower.includes("pantau") || lower.includes("cek")) return "pemantauan";
  return "lainnya";
}

function normalizeSumberToApi(
  sumber?: SumberJadwalApi,
  fromAi?: boolean
): SumberJadwalApi {
  if (sumber === "asisten_ai" || sumber === "asisten_chat") {
    return "asisten_chat";
  }
  if (sumber === "diagnosa_ai" || sumber === "fase_tanam" || sumber === "manual") {
    return sumber;
  }
  return fromAi ? "asisten_chat" : "manual";
}

function mapApiActivityToUi(jenis: string): string {
  switch (jenis) {
    case "pemupukan":
      return "Pemupukan";
    case "pengairan":
      return "Penyiraman";
    case "penyemprotan":
    case "pengendalian_opt":
      return "Semprot Hama";
    case "pemantauan":
      return "Pemantauan";
    case "panen":
      return "Panen";
    default:
      return "Pemeliharaan";
  }
}

function buildLast7DaysMeta(): { dates: string[]; labels: string[] } {
  const todayIso = getJakartaTodayIso();
  const dates: string[] = [];
  const labels: string[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const iso = addDaysIso(todayIso, offset);
    dates.push(iso);
    labels.push(formatWeekdayShortId(iso));
  }
  return { dates, labels };
}

function computeLandHealth(
  dayCount: number,
  diagnoses: RiwayatDiagnosaItemApi[],
  logs: CatatanAktivitasItemApi[],
  weather: CuacaHariIniApi | null
): Pick<
  LandItem,
  | "healthScore"
  | "pestRisk"
  | "nutrition"
  | "statusLabel"
  | "statusTone"
  | "weeklyTrend"
  | "weeklyLabels"
> {
  const { dates, labels } = buildLast7DaysMeta();
  const activeIssues = diagnoses.filter(
    (d) => d.opt_id !== "sehat" && d.status_penanganan !== "selesai"
  );
  const latestIssue = activeIssues[0] ?? null;

  let baseScore = 94;
  if (latestIssue) {
    baseScore = Math.max(
      48,
      Math.round(92 - latestIssue.tingkat_keyakinan * 34)
    );
  }
  if (weather && weather.kelembapan_persen >= 90) {
    baseScore = Math.max(45, baseScore - 3);
  }
  const hasFertilizationLog = logs.some(
    (l) => l.jenis_aktivitas === "pemupukan"
  );
  if (hasFertilizationLog) {
    baseScore = Math.min(98, baseScore + 2);
  }

  let pestRisk = "Rendah";
  if (latestIssue && latestIssue.tingkat_keyakinan >= 0.75) {
    pestRisk = "Tinggi";
  } else if (latestIssue || (weather && weather.kelembapan_persen >= 85)) {
    pestRisk = "Sedang";
  }

  let nutrition = "Optimal";
  if (!hasFertilizationLog && dayCount >= 25) {
    nutrition = "Perlu Cek";
  } else if (!hasFertilizationLog) {
    nutrition = "Cukup";
  }

  let statusLabel = `Sehat ${baseScore}%`;
  let statusTone: "healthy" | "warning" | "danger" = "healthy";
  if (latestIssue) {
    statusLabel = latestIssue.nama_opt;
    statusTone = latestIssue.tingkat_keyakinan >= 0.75 ? "danger" : "warning";
  } else if (weather && weather.kelembapan_persen >= 88) {
    statusLabel = "Pantau Kelembapan";
    statusTone = "warning";
  }

  // Bangun tren 7 hari berdasarkan tanggal riwayat diagnosa & aktivitas aktual
  const diagByDate = new Map<string, RiwayatDiagnosaItemApi[]>();
  for (const d of diagnoses) {
    const key = d.tanggal.slice(0, 10);
    const list = diagByDate.get(key) ?? [];
    list.push(d);
    diagByDate.set(key, list);
  }
  const logDates = new Set(logs.map((l) => l.tanggal.slice(0, 10)));

  let running = Math.min(96, baseScore + (latestIssue ? 8 : 0));
  const weeklyTrend = dates.map((iso, idx) => {
    const dayDiags = diagByDate.get(iso) ?? [];
    for (const d of dayDiags) {
      if (d.opt_id === "sehat") {
        running = Math.min(98, running + 4);
      } else {
        running = Math.max(
          45,
          Math.round(90 - d.tingkat_keyakinan * 32)
        );
      }
    }
    if (logDates.has(iso)) {
      running = Math.min(98, running + 3);
    }
    if (idx === dates.length - 1) {
      return baseScore;
    }
    return running;
  });

  return {
    healthScore: baseScore,
    pestRisk,
    nutrition,
    statusLabel,
    statusTone,
    weeklyTrend,
    weeklyLabels: labels,
  };
}

function mapLahanApiToUi(lahan: LahanApi): LandItem {
  const areaHa = (lahan.luas_lahan_m2 / 10000).toFixed(2).replace(/\.?0+$/, "");
  const faseLabel = lahan.fase_tanam
    ? lahan.fase_tanam
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : "Vegetatif";
  const dayCount = Math.max(0, lahan.usia_hst ?? 0);
  const totalDays = 105;
  const remaining = Math.max(0, totalDays - dayCount);
  const { labels } = buildLast7DaysMeta();

  return {
    id: lahan.lahan_id,
    name: lahan.nama_lahan,
    commodity:
      lahan.komoditas.charAt(0).toUpperCase() + lahan.komoditas.slice(1),
    variety: lahan.varietas_padi || lahan.komoditas,
    area: `${areaHa} Ha`,
    location: [lahan.desa, lahan.kecamatan, lahan.kabupaten]
      .filter(Boolean)
      .join(", "),
    kodeAdm4: lahan.kode_adm4,
    kecamatan: lahan.kecamatan,
    desa: lahan.desa,
    lat: lahan.lat,
    lon: lahan.lon,
    startDate: lahan.tanggal_mulai_tanam,
    phase: `${faseLabel} (H-${dayCount})`,
    dayCount,
    totalDays,
    healthScore: 94,
    growthIndex: Math.min(
      100,
      Math.max(10, Math.round((dayCount / totalDays) * 100))
    ),
    statusLabel: "Aktif Dipantau",
    statusTone: "healthy",
    footerNote: lahan.estimasi_panen
      ? `Estimasi panen ${lahan.estimasi_panen} (~${remaining} hari)`
      : `Panen ~${remaining} hari lagi`,
    humidity: "—",
    pestRisk: "Rendah",
    temp: "—",
    nutrition: dayCount >= 25 ? "Perlu Cek" : "Cukup",
    weeklyTrend: [90, 91, 92, 92, 93, 93, 94],
    weeklyLabels: labels,
    aiMonitoring: true,
  };
}

function mapJadwalApiToUi(
  item: JadwalApi,
  landsById: Map<string, LandItem>
): ScheduleItem {
  const landName = landsById.get(item.lahan_id)?.name ?? "Lahan Saya";
  const todayIso = getJakartaTodayIso();
  const tanggal = item.tanggal || todayIso;
  const dayNum = tanggal.slice(8, 10);
  const fromAi =
    item.sumber === "diagnosa_ai" ||
    item.sumber === "asisten_ai" ||
    item.sumber === "asisten_chat";
  const accent =
    item.prioritas === "tinggi"
      ? "#DC2626"
      : item.jenis_aktivitas === "pemupukan"
        ? "#D97706"
        : item.jenis_aktivitas === "pengairan"
          ? "#0284C7"
          : "#2E9E53";

  return {
    id: item.jadwal_id,
    lahanId: item.lahan_id,
    tanggal,
    dayNum,
    time: "07:30",
    title: item.aktivitas,
    subtitle: item.catatan || `${landName} • ${formatShortDayMonthId(tanggal)}`,
    landName,
    activityType: mapApiActivityToUi(item.jenis_aktivitas),
    status: item.status_selesai ? "Selesai" : "Terjadwal",
    accent,
    fromAi,
    prioritas: item.prioritas,
    sumber: (item.sumber as SumberJadwalApi) || "manual",
    diagnosaId: item.diagnosa_id,
  };
}

interface GoTaniContextValue extends GoTaniState {
  notifications: NotifItem[];
  unreadCount: number;
  apiMode: "live" | "offline";
  isSyncing: boolean;
  gpsStatus: "idle" | "loading" | "granted" | "denied" | "error";
  proactiveMode: boolean;
  dashboardWeather: CuacaHariIniApi | null;
  dashboardForecast: PrakiraanMendatangApi[];
  diagnosisHistory: RiwayatDiagnosaItemApi[];
  refreshFromApi: () => Promise<void>;
  selectWeatherRegion: (kodeAdm4: string, locationLabel: string) => Promise<void>;
  detectLocationWeather: () => Promise<{
    ok: boolean;
    message: string;
    nearest?: NearestWilayahApi;
  }>;
  setLanguage: (lang: AppLang) => void;
  setActiveLandId: (id: string) => void;
  setProactiveMode: (val: boolean) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  updateFarmer: (patch: Partial<FarmerProfile>) => void;
  addLand: (
    land: Omit<
      LandItem,
      | "id"
      | "weeklyTrend"
      | "weeklyLabels"
      | "humidity"
      | "pestRisk"
      | "temp"
      | "nutrition"
      | "dayCount"
      | "totalDays"
      | "healthScore"
      | "growthIndex"
      | "statusLabel"
      | "statusTone"
      | "footerNote"
      | "phase"
    >
  ) => void;
  updateLand: (
    id: string,
    patch: Partial<Pick<LandItem, "name" | "variety" | "area" | "location">>
  ) => void;
  archiveLand: (id: string) => void;
  addSchedule: (item: Omit<ScheduleItem, "id">) => void;
  rescheduleSchedule: (
    id: string,
    newDate: string,
    reason?: string | null
  ) => Promise<boolean>;
  toggleScheduleStatus: (id: string) => AgendaStatus | null;
  deleteSchedule: (id: string) => void;
  markNotifRead: (id: string) => void;
  markAllNotifsRead: () => void;
  recordAiAction: (
    title: string,
    notifTitle?: string,
    notifDesc?: string,
    status?: AgentLogItem["status"]
  ) => void;
  incrementScanCount: () => void;
}

const GoTaniContext = createContext<GoTaniContextValue | null>(null);

export function GoTaniProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicAuthRoute =
    pathname === "/" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/auth/callback" ||
    pathname === "/bantuan";
  const [state, setState] = useState<GoTaniState>(INITIAL_STATE);
  const stateRef = useRef<GoTaniState>(state);
  stateRef.current = state;
  const currentAuthUserIdRef = useRef<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [apiMode, setApiMode] = useState<"live" | "offline">("offline");
  const [isSyncing, setIsSyncing] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<
    "idle" | "loading" | "granted" | "denied" | "error"
  >("idle");
  const [dashboardWeather, setDashboardWeather] =
    useState<CuacaHariIniApi | null>(null);
  const [dashboardForecast, setDashboardForecast] = useState<
    PrakiraanMendatangApi[]
  >([]);
  const [diagnosisHistory, setDiagnosisHistory] = useState<
    RiwayatDiagnosaItemApi[]
  >([]);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [runtimeNotifications, setRuntimeNotifications] = useState<NotifItem[]>(
    []
  );

  // Hydrate preferensi & status baca notifikasi dari localStorage
  useEffect(() => {
    try {
      const savedPrefs = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (savedPrefs) {
        const parsed = JSON.parse(savedPrefs) as Partial<UserPreferences>;
        setState((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, ...parsed },
        }));
      }
      const savedRead = window.localStorage.getItem(READ_NOTIFS_STORAGE_KEY);
      if (savedRead) {
        const parsed = JSON.parse(savedRead) as unknown;
        if (Array.isArray(parsed)) {
          setReadNotifIds(parsed.filter((x): x is string => typeof x === "string"));
        }
      }
    } catch {
      // Abaikan jika storage tidak tersedia
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify(state.preferences)
      );
    } catch {
      // Abaikan error quota
    }
  }, [state.preferences, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        READ_NOTIFS_STORAGE_KEY,
        JSON.stringify(readNotifIds)
      );
    } catch {
      // Abaikan error quota
    }
  }, [readNotifIds, hydrated]);

  const syncKuninganWeather = useCallback(
    async (kodeAdm4?: string, targetLandId?: string) => {
      try {
        const res = await getCuacaByAdm4(kodeAdm4 || DEFAULT_KUNINGAN_ADM4);
        setDashboardWeather(res.cuaca_hari_ini ?? null);
        setDashboardForecast(res.prakiraan_mendatang ?? []);

        if (res.cuaca_hari_ini) {
          const w = res.cuaca_hari_ini;
          setState((prev) => ({
            ...prev,
            lands: prev.lands.map((land) =>
              !targetLandId || land.id === targetLandId
                ? {
                    ...land,
                    temp: `${w.suhu_celcius}°C`,
                    humidity: `${w.kelembapan_persen}%`,
                  }
                : land
            ),
          }));
        }
      } catch {
        // Backend tidak terjangkau
      }
    },
    []
  );

  const selectWeatherRegion = useCallback(
    async (kodeAdm4: string, locationLabel: string) => {
      await syncKuninganWeather(kodeAdm4);
      setState((prev) => ({
        ...prev,
        farmer: {
          ...prev.farmer,
          location: locationLabel,
        },
      }));
    },
    [syncKuninganWeather]
  );

  const detectLocationWeather = useCallback(async () => {
    setGpsStatus("loading");
    try {
      const coords = await requestBrowserLocation();
      const nearest = await getNearestWilayah(coords.lat, coords.lon);
      await syncKuninganWeather(nearest.kode_adm4);

      const locationLabel = `Kec. ${nearest.kecamatan}, Kab. ${nearest.kabupaten}`;
      setState((prev) => ({
        ...prev,
        farmer: {
          ...prev.farmer,
          location: locationLabel,
        },
      }));
      setGpsStatus("granted");

      const message = nearest.di_dalam_kuningan
        ? `Lokasi terdeteksi: ${nearest.desa}, ${locationLabel}`
        : `Posisi Anda di luar Kab. Kuningan (${nearest.jarak_km} km). Menampilkan cuaca BMKG terdekat: ${locationLabel}`;

      return { ok: true, message, nearest };
    } catch (error) {
      if (error instanceof GeolocationError && error.code === "DENIED") {
        setGpsStatus("denied");
      } else {
        setGpsStatus("error");
      }
      const message =
        error instanceof Error
          ? error.message
          : "Gagal mendeteksi lokasi GPS.";
      return { ok: false, message };
    }
  }, [syncKuninganWeather]);

  const syncLandTelemetry = useCallback(
    async (lahanId: string, fallbackAdm4?: string) => {
      if (!isUuid(lahanId)) return;

      const [dashboardRes, riwayatRes] = await Promise.allSettled([
        getDashboard(lahanId),
        getRiwayat(lahanId, 20),
      ]);

      let latestWeather: CuacaHariIniApi | null = null;
      if (dashboardRes.status === "fulfilled") {
        const dash = dashboardRes.value;
        if (dash.cuaca_hari_ini) {
          latestWeather = dash.cuaca_hari_ini;
          setDashboardWeather(dash.cuaca_hari_ini);
          setDashboardForecast(dash.prakiraan_mendatang ?? []);
        } else {
          await syncKuninganWeather(fallbackAdm4, lahanId);
        }
      } else {
        await syncKuninganWeather(fallbackAdm4, lahanId);
      }

      const diagnoses =
        riwayatRes.status === "fulfilled"
          ? (riwayatRes.value.riwayat_diagnosa ?? [])
          : [];
      const activityLogs =
        riwayatRes.status === "fulfilled"
          ? (riwayatRes.value.catatan_pupuk_aktivitas ?? [])
          : [];

      if (riwayatRes.status === "fulfilled") {
        setDiagnosisHistory(diagnoses);
      }

      setState((prev) => ({
        ...prev,
        farmer: {
          ...prev.farmer,
          scanCount:
            riwayatRes.status === "fulfilled"
              ? diagnoses.length
              : prev.farmer.scanCount,
        },
        agentLogs:
          riwayatRes.status === "fulfilled"
            ? activityLogs.map((log) => ({
                id: log.log_id,
                title: log.judul,
                time: formatShortDayMonthId(log.tanggal),
                status: "Selesai" as const,
              }))
            : prev.agentLogs,
        lands: prev.lands.map((land) => {
          if (land.id !== lahanId) return land;
          const computed = computeLandHealth(
            land.dayCount,
            diagnoses,
            activityLogs,
            latestWeather
          );
          return {
            ...land,
            ...computed,
            temp: latestWeather ? `${latestWeather.suhu_celcius}°C` : land.temp,
            humidity: latestWeather
              ? `${latestWeather.kelembapan_persen}%`
              : land.humidity,
            footerNote: latestWeather?.peringatan_ai || land.footerNote,
          };
        }),
      }));
    },
    [syncKuninganWeather]
  );

  const refreshFromApi = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setApiMode("offline");
      await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
      return;
    }

    setIsSyncing(true);
    try {
      const [profilRes, lahanRes, jadwalRes] = await Promise.allSettled([
        getProfil(),
        getLahanList(),
        getJadwalList(),
      ]);

      const anySuccess =
        profilRes.status === "fulfilled" ||
        lahanRes.status === "fulfilled" ||
        jadwalRes.status === "fulfilled";

      if (!anySuccess) {
        setApiMode("offline");
        await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
        return;
      }

      setApiMode("live");

      const mappedLands: LandItem[] =
        lahanRes.status === "fulfilled"
          ? lahanRes.value.map(mapLahanApiToUi)
          : [];
      const landsById = new Map(mappedLands.map((l) => [l.id, l]));

      // Hitung activeLand secara sinkron sebelum setState (menghindari async updater React 19)
      const currentActiveId = stateRef.current.activeLandId;
      const resolvedActiveId =
        mappedLands.length > 0
          ? mappedLands.some((l) => l.id === currentActiveId)
            ? currentActiveId
            : mappedLands[0].id
          : "";
      const activeLandObj = mappedLands.find((l) => l.id === resolvedActiveId);
      const chosenAdm4 = activeLandObj?.kodeAdm4;

      const nextSchedules =
        jadwalRes.status === "fulfilled"
          ? jadwalRes.value.map((j) => mapJadwalApiToUi(j, landsById))
          : [];

      setState((prev) => {
        const nextFarmer = { ...prev.farmer };
        if (profilRes.status === "fulfilled") {
          const p = profilRes.value;
          const name = p.nama_lengkap || "Petani GoTani";
          const parts = name.trim().split(/\s+/);
          nextFarmer.name = name;
          nextFarmer.shortName =
            parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Petani";
          nextFarmer.initials =
            parts
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? "")
              .join("") || "GT";
          nextFarmer.phone = p.nomor_telepon ?? "";
        }

        if (activeLandObj?.location) {
          nextFarmer.location = activeLandObj.location;
        } else if (mappedLands.length === 0) {
          nextFarmer.location = INITIAL_STATE.farmer.location;
          nextFarmer.scanCount = 0;
        }

        return {
          ...prev,
          language:
            profilRes.status === "fulfilled" && profilRes.value.bahasa
              ? profilRes.value.bahasa
              : prev.language,
          farmer: nextFarmer,
          lands: mappedLands,
          activeLandId: resolvedActiveId,
          schedules: nextSchedules,
          agentLogs: mappedLands.length === 0 ? [] : prev.agentLogs,
        };
      });

      if (resolvedActiveId) {
        await syncLandTelemetry(resolvedActiveId, chosenAdm4);
      } else {
        setDiagnosisHistory([]);
        await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
      }
    } catch {
      setApiMode("offline");
      await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
    } finally {
      setIsSyncing(false);
    }
  }, [syncLandTelemetry, syncKuninganWeather]);

  const resetUserSessionState = useCallback(() => {
    setState((prev) => ({
      ...INITIAL_STATE,
      language: prev.language,
      preferences: prev.preferences,
    }));
    setRuntimeNotifications([]);
    setDiagnosisHistory([]);
    setReadNotifIds([]);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(READ_NOTIFS_STORAGE_KEY);
      } catch {
        // Abaikan jika storage tidak tersedia
      }
    }
    clearHitlDecisions();
  }, []);

  useEffect(() => {
    if (!hydrated || isPublicAuthRoute) return;
    void refreshFromApi();
  }, [hydrated, isPublicAuthRoute, refreshFromApi]);

  // Sinkronkan perubahan sesi akun Supabase (cegah kebocoran state saat logout / ganti akun)
  useEffect(() => {
    if (!hydrated || !isSupabaseConfigured()) return;

    const supabase = getSupabaseBrowserClient();
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        currentAuthUserIdRef.current = data.session?.user?.id ?? null;
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      const nextUid = session?.user?.id ?? null;

      if (event === "SIGNED_OUT" || !nextUid) {
        currentAuthUserIdRef.current = null;
        resetUserSessionState();
        setApiMode("offline");
        return;
      }

      if (nextUid !== currentAuthUserIdRef.current) {
        if (currentAuthUserIdRef.current !== null) {
          resetUserSessionState();
        }
        currentAuthUserIdRef.current = nextUid;
        void refreshFromApi();
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [hydrated, refreshFromApi, resetUserSessionState]);

  // Minta izin lokasi browser sekali per sesi saat berada di halaman aplikasi (bukan halaman login/landing)
  useEffect(() => {
    if (!hydrated || isPublicAuthRoute || typeof window === "undefined") return;
    if (window.sessionStorage.getItem(GPS_PROMPTED_KEY)) return;
    window.sessionStorage.setItem(GPS_PROMPTED_KEY, "1");
    void detectLocationWeather();
  }, [hydrated, isPublicAuthRoute, detectLocationWeather]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = state.language;
    }
  }, [state.language]);

  // Bangun daftar notifikasi asli secara dinamis dari BMKG, diagnosa, jadwal, dan log aktivitas
  const notifications = useMemo<NotifItem[]>(() => {
    const readSet = new Set(readNotifIds);
    const items: NotifItem[] = [];
    const todayIso = getJakartaTodayIso();
    const activeLand =
      state.lands.find((l) => l.id === state.activeLandId) ?? state.lands[0];

    // 1. Peringatan cuaca live BMKG (hujan / kelembapan tinggi) mengikuti preferensi otonomi
    if (dashboardWeather) {
      const condLower = dashboardWeather.kondisi.toLowerCase();
      const forecastRain = dashboardForecast.find((f) =>
        f.kondisi.toLowerCase().includes("hujan")
      );
      if (
        state.preferences.rainAlert &&
        (condLower.includes("hujan") || condLower.includes("petir"))
      ) {
        const id = `weather-now-${todayIso}-${dashboardWeather.kondisi}`;
        items.push({
          id,
          group: "Hari Ini",
          category: "peringatan",
          title: `Cuaca ${dashboardWeather.kondisi} di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}`,
          desc:
            dashboardWeather.peringatan_ai ||
            `Suhu ${dashboardWeather.suhu_celcius}°C, kelembapan ${dashboardWeather.kelembapan_persen}%. Tunda penyemprotan hingga cuaca reda.`,
          time: "Live BMKG",
          unread: !readSet.has(id),
          ctaLabel: "Buka Agen AI",
          ctaHref: "/asisten",
          iconBg: "bg-[#FEF3C7]",
          iconColor: "text-[#D97706]",
          iconType: "rain",
        });
      } else if (state.preferences.rainAlert && forecastRain) {
        const id = `weather-fc-${forecastRain.tanggal}`;
        items.push({
          id,
          group: "Hari Ini",
          category: "peringatan",
          title: `Prakiraan ${forecastRain.kondisi} (${formatShortDayMonthId(forecastRain.tanggal)})`,
          desc: `BMKG memprediksi ${forecastRain.kondisi.toLowerCase()} dengan suhu ${Math.round(forecastRain.suhu_min_celcius)}°–${Math.round(forecastRain.suhu_max_celcius)}°C. Pertimbangkan jadwal semprot/pemupukan lebih awal.`,
          time: "Prakiraan BMKG",
          unread: !readSet.has(id),
          ctaLabel: "Atur Jadwal",
          ctaHref: "/jadwal",
          iconBg: "bg-[#FEF3C7]",
          iconColor: "text-[#D97706]",
          iconType: "rain",
        });
      } else if (
        state.preferences.earlyPestAlert &&
        dashboardWeather.kelembapan_persen >= 85
      ) {
        const id = `weather-hum-${todayIso}`;
        items.push({
          id,
          group: "Hari Ini",
          category: "peringatan",
          title: `Kelembapan Tinggi (${dashboardWeather.kelembapan_persen}%)`,
          desc:
            dashboardWeather.peringatan_ai ||
            "Kelembapan tinggi meningkatkan risiko penyakit jamur pada padi. Pantau bercak daun secara rutin.",
          time: "Live BMKG",
          unread: !readSet.has(id),
          ctaLabel: "Scan Daun",
          ctaHref: "/scan",
          iconBg: "bg-[#E0F2FE]",
          iconColor: "text-[#0284C7]",
          iconType: "water",
        });
      }
    }

    // 2. Notifikasi dari hasil diagnosa penyakit/hama asli di Supabase (aktif jika earlyPestAlert menyala)
    if (state.preferences.earlyPestAlert) {
      for (const diag of diagnosisHistory.slice(0, 3)) {
        if (diag.opt_id === "sehat") continue;
        const diagDate = diag.tanggal.slice(0, 10);
        const id = `diag-${diag.diagnosa_id}`;
        items.push({
          id,
          group: diagDate === todayIso ? "Hari Ini" : "Kemarin",
          category: "peringatan",
          title: `Terdeteksi ${diag.nama_opt}${activeLand ? ` — ${activeLand.name}` : ""}`,
          desc: `Hasil scan AI (${Math.round(diag.tingkat_keyakinan * 100)}% keyakinan, status: ${diag.status_penanganan.replace(/_/g, " ")}).`,
          time: formatShortDayMonthId(diagDate),
          unread: !readSet.has(id),
          ctaLabel: "Lihat Analisis",
          ctaHref: "/analisis",
          iconBg: "bg-[#FEE2E2]",
          iconColor: "text-[#DC2626]",
          iconType: "alert",
        });
      }
    }

    // 3. Pengingat jadwal perawatan aktif hari ini / mendatang
    const upcomingSchedules = state.schedules
      .filter((s) => s.status !== "Selesai" && (s.tanggal ?? todayIso) >= todayIso)
      .slice(0, 3);
    for (const sched of upcomingSchedules) {
      const schedDate = sched.tanggal ?? todayIso;
      const id = `sched-${sched.id}`;
      items.push({
        id,
        group: "Hari Ini",
        category: "agen",
        title: `Jadwal: ${sched.title}`,
        desc: `${sched.landName} • ${schedDate === todayIso ? "Hari ini" : formatShortDayMonthId(schedDate)} pukul ${sched.time} WIB.`,
        time: schedDate === todayIso ? "Hari ini" : formatShortDayMonthId(schedDate),
        unread: !readSet.has(id),
        ctaLabel: "Buka Jadwal",
        ctaHref: "/jadwal",
        iconBg: "bg-[#E6F4EA]",
        iconColor: "text-[#1E6B38]",
        iconType: "leaf",
      });
    }

    // 4. Notifikasi runtime selama sesi aktif (mis. jadwal baru disetujui)
    for (const rn of runtimeNotifications) {
      items.unshift({
        ...rn,
        unread: !readSet.has(rn.id),
      });
    }

    return items;
  }, [
    readNotifIds,
    dashboardWeather,
    dashboardForecast,
    diagnosisHistory,
    state.schedules,
    state.lands,
    state.activeLandId,
    state.preferences.rainAlert,
    state.preferences.earlyPestAlert,
    runtimeNotifications,
  ]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const setLanguage = (lang: AppLang) => {
    setState((prev) => ({ ...prev, language: lang }));
    if (apiMode === "live") {
      void updateProfil({ bahasa: lang === "en" ? "en" : "id" }).catch(() => {});
    }
  };

  const setActiveLandId = (id: string) => {
    const selected = state.lands.find((l) => l.id === id);
    setState((prev) => ({ ...prev, activeLandId: id }));
    if (apiMode === "live" && isUuid(id)) {
      void syncLandTelemetry(id, selected?.kodeAdm4);
    } else if (selected?.kodeAdm4) {
      void syncKuninganWeather(selected.kodeAdm4, id);
    }
  };

  const updatePreferences = (patch: Partial<UserPreferences>) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  };

  const setProactiveMode = (val: boolean) => {
    updatePreferences({ proactiveMode: val });
  };

  const updateFarmer = (patch: Partial<FarmerProfile>) => {
    setState((prev) => {
      const name = patch.name ?? prev.farmer.name;
      const parts = name.trim().split(/\s+/);
      const shortName =
        parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Petani";
      const initials = parts
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() ?? "")
        .join("");
      return {
        ...prev,
        farmer: {
          ...prev.farmer,
          ...patch,
          shortName: patch.shortName ?? shortName,
          initials: patch.initials ?? (initials || "GT"),
        },
      };
    });

    if (apiMode === "live") {
      void updateProfil({
        nama_lengkap: patch.name,
        nomor_telepon: patch.phone,
      }).catch(() => {});
    }
  };

  const addLand: GoTaniContextValue["addLand"] = (input) => {
    const tempId = makeClientId("lahan");
    const { labels } = buildLast7DaysMeta();
    const newLand: LandItem = {
      id: tempId,
      name: input.name,
      commodity: input.commodity,
      variety: input.variety || input.commodity,
      area: input.area,
      location: input.location,
      kodeAdm4: input.kodeAdm4 || DEFAULT_KUNINGAN_ADM4,
      kecamatan: input.kecamatan,
      desa: input.desa,
      lat: input.lat ?? null,
      lon: input.lon ?? null,
      startDate: input.startDate || getJakartaTodayIso(),
      phase: "Fase Awal (H-0)",
      dayCount: 0,
      totalDays: 105,
      healthScore: 95,
      growthIndex: 10,
      statusLabel: "Baru Aktif",
      statusTone: "healthy",
      footerNote: "Agen AI mulai memantau cuaca & jadwal",
      humidity: dashboardWeather ? `${dashboardWeather.kelembapan_persen}%` : "—",
      pestRisk: "Rendah",
      temp: dashboardWeather ? `${dashboardWeather.suhu_celcius}°C` : "—",
      nutrition: "Cukup",
      weeklyTrend: [92, 93, 93, 94, 94, 95, 95],
      weeklyLabels: labels,
      aiMonitoring: input.aiMonitoring,
    };

    setState((prev) => ({
      ...prev,
      lands: [...prev.lands, newLand],
      activeLandId: tempId,
    }));

    if (apiMode === "live") {
      void createLahan({
        nama_lahan: input.name,
        provinsi: "Jawa Barat",
        kabupaten: "Kuningan",
        kecamatan: input.kecamatan || "Kuningan",
        desa: input.desa || input.location.split(",")[0]?.trim() || "Kuningan",
        kode_adm4: input.kodeAdm4 || DEFAULT_KUNINGAN_ADM4,
        lat: input.lat ?? null,
        lon: input.lon ?? null,
        luas_lahan_m2: parseAreaToM2(input.area),
        komoditas: (input.commodity || "padi").toLowerCase(),
        varietas_padi: input.variety || input.commodity || "Ciherang",
        tanggal_mulai_tanam: input.startDate || getJakartaTodayIso(),
      })
        .then(() => refreshFromApi())
        .catch(() => {});
    }
  };

  const updateLand: GoTaniContextValue["updateLand"] = (id, patch) => {
    setState((prev) => ({
      ...prev,
      lands: prev.lands.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));

    if (apiMode === "live" && isUuid(id)) {
      void updateLahan(id, {
        nama_lahan: patch.name,
        varietas_padi: patch.variety,
        luas_lahan_m2: patch.area ? parseAreaToM2(patch.area) : undefined,
      }).catch(() => {});
    }
  };

  const archiveLand: GoTaniContextValue["archiveLand"] = (id) => {
    const remaining = stateRef.current.lands.filter((l) => l.id !== id);
    const nextActive =
      stateRef.current.activeLandId === id
        ? remaining[0]
        : remaining.find((l) => l.id === stateRef.current.activeLandId);

    setState((prev) => {
      const nextLands = prev.lands.filter((l) => l.id !== id);
      return {
        ...prev,
        lands: nextLands,
        schedules: prev.schedules.filter((s) => s.lahanId !== id),
        activeLandId:
          prev.activeLandId === id
            ? (nextLands[0]?.id ?? "")
            : prev.activeLandId,
      };
    });

    if (apiMode === "live" && isUuid(id)) {
      void archiveLahan(id).catch(() => {});
    }
    if (nextActive && isUuid(nextActive.id) && stateRef.current.activeLandId === id) {
      void syncLandTelemetry(nextActive.id, nextActive.kodeAdm4);
    }
  };

  const addSchedule: GoTaniContextValue["addSchedule"] = (item) => {
    const tempId = makeClientId("sched");
    const tanggal = item.tanggal || getJakartaTodayIso();
    const newSched: ScheduleItem = {
      ...item,
      id: tempId,
      tanggal,
      dayNum: item.dayNum || tanggal.slice(8, 10),
    };
    setState((prev) => ({
      ...prev,
      schedules: [newSched, ...prev.schedules],
    }));

    const targetLahanId =
      item.lahanId ||
      state.lands.find((l) => l.name === item.landName)?.id ||
      state.activeLandId;

    if (apiMode === "live" && isUuid(targetLahanId)) {
      void createJadwal({
        lahan_id: targetLahanId,
        tanggal,
        aktivitas: item.title,
        jenis_aktivitas: mapActivityTypeToApi(item.activityType),
        sumber: normalizeSumberToApi(item.sumber, item.fromAi),
        prioritas: item.prioritas || "sedang",
        catatan: item.subtitle || null,
        diagnosa_id: item.diagnosaId ?? null,
      })
        .then((res) => {
          setState((prev) => ({
            ...prev,
            schedules: prev.schedules.map((s) =>
              s.id === tempId ? { ...s, id: res.jadwal_id } : s
            ),
          }));
        })
        .catch(() => {});
    }
  };

  const rescheduleSchedule = async (
    id: string,
    newDate: string,
    reason?: string | null
  ): Promise<boolean> => {
    const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(newDate)
      ? newDate
      : getJakartaTodayIso();

    if (apiMode === "live" && isUuid(id)) {
      try {
        await updateJadwal(id, {
          tanggal: safeDate,
          catatan: reason ? `Digeser oleh Agen AI: ${reason}` : undefined,
        });
      } catch (err) {
        console.error("[rescheduleSchedule] Gagal update jadwal:", err);
        return false;
      }
    }

    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id
          ? {
              ...s,
              tanggal: safeDate,
              dayNum: safeDate.slice(8, 10),
              subtitle: reason
                ? `${s.landName} • Digeser AI: ${reason}`
                : `${s.landName} • Digeser ke ${formatShortDayMonthId(safeDate)}`,
              fromAi: true,
            }
          : s
      ),
    }));
    return true;
  };

  const toggleScheduleStatus = (id: string): AgendaStatus | null => {
    const target = stateRef.current.schedules.find((s) => s.id === id);
    if (!target) return null;

    const nextStatus: AgendaStatus =
      target.status === "Selesai" ? "Terjadwal" : "Selesai";

    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id ? { ...s, status: nextStatus } : s
      ),
    }));

    if (apiMode === "live" && isUuid(id)) {
      void updateJadwal(id, {
        status_selesai: nextStatus === "Selesai",
      }).catch(() => {});
    }
    return nextStatus;
  };

  const deleteSchedule = (id: string) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));

    if (apiMode === "live" && isUuid(id)) {
      void deleteJadwal(id).catch(() => {});
    }
  };

  const markNotifRead = (id: string) => {
    setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const markAllNotifsRead = () => {
    const allIds = notifications.map((n) => n.id);
    setReadNotifIds((prev) => Array.from(new Set([...prev, ...allIds])));
  };

  const recordAiAction = (
    title: string,
    notifTitle?: string,
    notifDesc?: string,
    status: AgentLogItem["status"] = "Disetujui"
  ) => {
    const newLog: AgentLogItem = {
      id: makeClientId("log"),
      title,
      time: "Baru saja",
      status,
    };

    setState((prev) => ({
      ...prev,
      agentLogs: [newLog, ...prev.agentLogs],
    }));

    if (notifTitle) {
      setRuntimeNotifications((prev) => [
        {
          id: makeClientId("rt"),
          group: "Hari Ini",
          category: "agen",
          title: notifTitle,
          desc: notifDesc ?? title,
          time: "Baru saja",
          unread: true,
          ctaLabel: "Lihat Jadwal",
          ctaHref: "/jadwal",
          iconBg: "bg-[#E6F4EA]",
          iconColor: "text-[#1E6B38]",
          iconType: "leaf",
        },
        ...prev,
      ]);
    }

    if (apiMode === "live" && isUuid(state.activeLandId)) {
      void createLogAktivitas({
        lahan_id: state.activeLandId,
        tanggal: getJakartaTodayIso(),
        jenis_aktivitas: "pemantauan",
        judul: title,
        detail: notifTitle ?? null,
        catatan: notifDesc ?? null,
      }).catch(() => {});
    }
  };

  const incrementScanCount = () => {
    setState((prev) => ({
      ...prev,
      farmer: { ...prev.farmer, scanCount: prev.farmer.scanCount + 1 },
    }));
  };

  return (
    <GoTaniContext.Provider
      value={{
        ...state,
        notifications,
        unreadCount,
        apiMode,
        isSyncing,
        gpsStatus,
        proactiveMode: state.preferences.proactiveMode,
        dashboardWeather,
        dashboardForecast,
        diagnosisHistory,
        refreshFromApi,
        selectWeatherRegion,
        detectLocationWeather,
        setLanguage,
        setActiveLandId,
        setProactiveMode,
        updatePreferences,
        updateFarmer,
        addLand,
        updateLand,
        archiveLand,
        addSchedule,
        rescheduleSchedule,
        toggleScheduleStatus,
        deleteSchedule,
        markNotifRead,
        markAllNotifsRead,
        recordAiAction,
        incrementScanCount,
      }}
    >
      {children}
    </GoTaniContext.Provider>
  );
}

export function useGoTani(): GoTaniContextValue {
  const ctx = useContext(GoTaniContext);
  if (!ctx) {
    throw new Error("useGoTani must be used within GoTaniProvider");
  }
  return ctx;
}
