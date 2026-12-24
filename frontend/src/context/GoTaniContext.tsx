"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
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
  type CuacaHariIniApi,
  type JadwalApi,
  type LahanApi,
  type NearestWilayahApi,
  type PrakiraanMendatangApi,
  type PrioritasApi,
  type RiwayatDiagnosaItemApi,
  type SumberJadwalApi,
} from "@/api";

import type { AppLang } from "@/lib/i18n";
import { GeolocationError, requestBrowserLocation } from "@/lib/geolocation";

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
  aiMonitoring: boolean;
}

export type AgendaStatus = "Selesai" | "Berjalan" | "Terjadwal";

export interface ScheduleItem {
  id: string;
  lahanId?: string;
  tanggal?: string;
  dayNum: string; // "09" .. "14"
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
  status: "Selesai" | "Disetujui";
}

export interface FarmerProfile {
  name: string;
  shortName: string;
  initials: string;
  location: string;
  phone: string;
  scanCount: number;
}

interface GoTaniState {
  language: AppLang;
  farmer: FarmerProfile;
  lands: LandItem[];
  activeLandId: string;
  schedules: ScheduleItem[];
  notifications: NotifItem[];
  agentLogs: AgentLogItem[];
  proactiveMode: boolean;
}

const DEFAULT_STATE: GoTaniState = {
  language: "id",
  farmer: {
    name: "Pak Asep",
    shortName: "Asep",
    initials: "PA",
    location: "Kab. Kuningan, Jawa Barat",
    phone: "812-3456-7890",
    scanCount: 12,
  },
  activeLandId: "blok-a",
  proactiveMode: true,
  lands: [
    {
      id: "blok-a",
      name: "Blok A - Padi",
      commodity: "Padi",
      variety: "Ciherang",
      area: "1.2 Ha",
      location: "Kuningan, Kab. Kuningan",
      kodeAdm4: "32.08.09.1002",
      phase: "Vegetatif (H-42)",
      dayCount: 42,
      totalDays: 105,
      healthScore: 94,
      growthIndex: 71,
      statusLabel: "Sehat 94%",
      statusTone: "healthy",
      footerNote: "Panen ~63 hari lagi",
      humidity: "71%",
      pestRisk: "Rendah",
      temp: "24.5°C",
      nutrition: "Optimal",
      weeklyTrend: [64, 66, 68, 67, 72, 70, 71],
      aiMonitoring: true,
    },
    {
      id: "blok-b",
      name: "Blok B - Cabai",
      commodity: "Cabai",
      variety: "Rawit Merah",
      area: "0.6 Ha",
      location: "Cigugur, Kab. Kuningan",
      kodeAdm4: "32.08.18.1001",
      phase: "Berbunga (H-28)",
      dayCount: 28,
      totalDays: 90,
      healthScore: 76,
      growthIndex: 42,
      statusLabel: "Perlu Siram",
      statusTone: "warning",
      footerNote: "Agen AI: Bercak daun tahap awal",
      humidity: "48%",
      pestRisk: "Sedang",
      temp: "26.1°C",
      nutrition: "Cukup",
      weeklyTrend: [58, 55, 52, 49, 46, 44, 42],
      aiMonitoring: true,
    },
  ],
  schedules: [
    {
      id: "s-09-1",
      dayNum: "09",
      time: "07:00",
      title: "Pengecekan Saluran Irigasi",
      subtitle: "Blok A - Padi Ciherang",
      landName: "Blok A - Padi",
      activityType: "Penyiraman",
      status: "Selesai",
      accent: "#2E9E53",
    },
    {
      id: "s-10-1",
      dayNum: "10",
      time: "08:00",
      title: "Penyiangan Gulma Ringan",
      subtitle: "Blok B - Cabai Rawit Merah",
      landName: "Blok B - Cabai",
      activityType: "Pemeliharaan",
      status: "Selesai",
      accent: "#2E9E53",
    },
    {
      id: "s-11-1",
      dayNum: "11",
      time: "07:30",
      title: "Semprot Fungisida Nabati",
      subtitle: "Blok B - Cabai Rawit Merah",
      landName: "Blok B - Cabai",
      activityType: "Semprot Hama",
      status: "Selesai",
      accent: "#2E9E53",
    },
    {
      id: "s-11-2",
      dayNum: "11",
      time: "10:00",
      title: "Siram Lahan Blok B",
      subtitle: "10:00 WIB, Agen AI deteksi 3 hari kering",
      landName: "Blok B - Cabai",
      activityType: "Penyiraman",
      status: "Berjalan",
      accent: "#0284C7",
      fromAi: true,
    },
    {
      id: "s-11-3",
      dayNum: "11",
      time: "15:30",
      title: "Pemupukan NPK Susulan",
      subtitle: "Blok A - Padi Ciherang",
      landName: "Blok A - Padi",
      activityType: "Pemupukan",
      status: "Terjadwal",
      accent: "#D97706",
    },
    {
      id: "s-12-1",
      dayNum: "12",
      time: "07:30",
      title: "Pemantauan Ulang Bercak Daun",
      subtitle: "Blok B - Cabai Rawit Merah",
      landName: "Blok B - Cabai",
      activityType: "Pemantauan",
      status: "Terjadwal",
      accent: "#0284C7",
      fromAi: true,
    },
    {
      id: "s-13-1",
      dayNum: "13",
      time: "08:00",
      title: "Cek Kelembapan Pasca Hujan",
      subtitle: "Blok A - Padi Ciherang",
      landName: "Blok A - Padi",
      activityType: "Pemantauan",
      status: "Terjadwal",
      accent: "#2E9E53",
    },
    {
      id: "s-14-1",
      dayNum: "14",
      time: "07:00",
      title: "Pemupukan Organik Cair",
      subtitle: "Blok A & Blok B",
      landName: "Blok A - Padi",
      activityType: "Pemupukan",
      status: "Terjadwal",
      accent: "#D97706",
    },
  ],
  notifications: [
    {
      id: "n1",
      group: "Hari Ini",
      category: "peringatan",
      title: "Peringatan Hujan Besok Siang",
      desc: "BMKG memprediksi hujan 80% besok pukul 13:00 WIB. Agen AI menyarankan semprot maju pagi ini.",
      time: "10 menit lalu",
      unread: true,
      ctaLabel: "Lihat Rencana Agen AI",
      ctaHref: "/asisten",
      iconBg: "bg-[#FEF3C7]",
      iconColor: "text-[#D97706]",
      iconType: "rain",
    },
    {
      id: "n2",
      group: "Hari Ini",
      category: "peringatan",
      title: "Risiko Bercak Daun Blok B",
      desc: "Hasil scan terakhir mendeteksi infeksi awal Cercospora pada Cabai Rawit Merah.",
      time: "1 jam lalu",
      unread: true,
      ctaLabel: "Buka Hasil Scan",
      ctaHref: "/scan",
      iconBg: "bg-[#FEE2E2]",
      iconColor: "text-[#DC2626]",
      iconType: "alert",
    },
    {
      id: "n3",
      group: "Kemarin",
      category: "agen",
      title: "Jadwal Pemupukan NPK Diperbarui",
      desc: "Agen AI GoTani menyesuaikan jadwal susulan Blok A.",
      time: "Kemarin, 16:20 WIB",
      unread: false,
      ctaHref: "/jadwal",
      iconBg: "bg-[#E6F4EA]",
      iconColor: "text-[#1E6B38]",
      iconType: "leaf",
    },
    {
      id: "n4",
      group: "Kemarin",
      category: "agen",
      title: "Prediksi 3 Hari Tanpa Hujan",
      desc: "Disarankan penyiraman pagi di Blok B agar kelembapan terjaga.",
      time: "Kemarin, 08:00 WIB",
      unread: false,
      ctaHref: "/jadwal",
      iconBg: "bg-[#E0F2FE]",
      iconColor: "text-[#0284C7]",
      iconType: "water",
    },
  ],
  agentLogs: [
    {
      id: "log-1",
      title: "Jadwal Semprot Blok B Dimajukan",
      time: "Hari ini, 07:10 WIB",
      status: "Selesai",
    },
    {
      id: "log-2",
      title: "Rekomendasi Dosis Pupuk NPK",
      time: "Kemarin, 16:20 WIB",
      status: "Disetujui",
    },
  ],
};

const STORAGE_KEY = "gotani_interactive_state_v1";
const GPS_PROMPTED_KEY = "gotani_gps_prompted_v1";
const DEFAULT_KUNINGAN_ADM4 = "32.08.09.1002";

function formatTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function parseAreaToM2(area: string): number {
  const normalized = area.replace(",", ".").toLowerCase();
  const num = parseFloat(normalized.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(num) || num <= 0) return 5000;
  if (normalized.includes("m2") || normalized.includes("m²")) {
    return Math.round(num);
  }
  return Math.round(num * 10000);
}

function mapActivityTypeToApi(activityType: string): string {
  const lower = activityType.toLowerCase();
  if (lower.includes("pupuk")) return "pemupukan";
  if (lower.includes("siram") || lower.includes("air") || lower.includes("irigasi")) {
    return "pengairan";
  }
  if (lower.includes("semprot") || lower.includes("hama") || lower.includes("opt")) {
    return "pengendalian_opt";
  }
  if (lower.includes("panen")) return "panen";
  if (lower.includes("pantau") || lower.includes("cek")) return "pemantauan";
  return "lainnya";
}

function mapApiActivityToUi(jenis: string): string {
  switch (jenis) {
    case "pemupukan":
      return "Pemupukan";
    case "pengairan":
      return "Penyiraman";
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
    phase: `${faseLabel} (H-${dayCount})`,
    dayCount,
    totalDays,
    healthScore: 92,
    growthIndex: Math.min(100, Math.max(15, Math.round((dayCount / totalDays) * 100))),
    statusLabel: "Aktif Dipantau",
    statusTone: "healthy",
    footerNote: lahan.estimasi_panen
      ? `Estimasi panen ${lahan.estimasi_panen} (~${remaining} hari)`
      : `Panen ~${remaining} hari lagi`,
    humidity: "-",
    pestRisk: "Rendah",
    temp: "-",
    nutrition: "Optimal",
    weeklyTrend: [66, 68, 70, 71, 72, 74, 75],
    aiMonitoring: true,
  };
}

function mapJadwalApiToUi(
  item: JadwalApi,
  landsById: Map<string, LandItem>
): ScheduleItem {
  const landName = landsById.get(item.lahan_id)?.name ?? "Lahan Saya";
  const dayNum = item.tanggal ? item.tanggal.slice(8, 10) : "11";
  const fromAi =
    item.sumber === "diagnosa_ai" || item.sumber === "asisten_ai";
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
    tanggal: item.tanggal,
    dayNum,
    time: "07:30",
    title: item.aktivitas,
    subtitle: item.catatan || `${landName} • ${item.tanggal}`,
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
  unreadCount: number;
  apiMode: "live" | "demo";
  isSyncing: boolean;
  gpsStatus: "idle" | "loading" | "granted" | "denied" | "error";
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
  updateFarmer: (patch: Partial<FarmerProfile>) => void;
  addLand: (
    land: Omit<
      LandItem,
      | "id"
      | "weeklyTrend"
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
  toggleScheduleStatus: (id: string) => AgendaStatus | null;
  deleteSchedule: (id: string) => void;
  markNotifRead: (id: string) => void;
  markAllNotifsRead: () => void;
  recordAiAction: (
    title: string,
    notifTitle?: string,
    notifDesc?: string
  ) => void;
  incrementScanCount: () => void;
  resetDemo: () => void;
}

const GoTaniContext = createContext<GoTaniContextValue | null>(null);

export function GoTaniProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GoTaniState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [apiMode, setApiMode] = useState<"live" | "demo">("demo");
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
        // Backend offline; keep existing weather or demo fallback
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

  const syncLandTelemetry = useCallback(async (lahanId: string, fallbackAdm4?: string) => {
    if (!isUuid(lahanId)) return;

    const [dashboardRes, riwayatRes] = await Promise.allSettled([
      getDashboard(lahanId),
      getRiwayat(lahanId, 20),
    ]);

    if (dashboardRes.status === "fulfilled") {
      const dash = dashboardRes.value;
      if (dash.cuaca_hari_ini) {
        setDashboardWeather(dash.cuaca_hari_ini);
        setDashboardForecast(dash.prakiraan_mendatang ?? []);

        const w = dash.cuaca_hari_ini;
        setState((prev) => ({
          ...prev,
          lands: prev.lands.map((land) =>
            land.id === lahanId
              ? {
                  ...land,
                  temp: `${w.suhu_celcius}°C`,
                  humidity: `${w.kelembapan_persen}%`,
                  footerNote: w.peringatan_ai || land.footerNote,
                }
              : land
          ),
        }));
      } else {
        await syncKuninganWeather(fallbackAdm4, lahanId);
      }
    } else {
      await syncKuninganWeather(fallbackAdm4, lahanId);
    }

    if (riwayatRes.status === "fulfilled") {
      const riwayat = riwayatRes.value;
      setDiagnosisHistory(riwayat.riwayat_diagnosa ?? []);
      setState((prev) => ({
        ...prev,
        farmer: {
          ...prev.farmer,
          scanCount: riwayat.riwayat_diagnosa?.length ?? prev.farmer.scanCount,
        },
        agentLogs:
          riwayat.catatan_pupuk_aktivitas?.length > 0
            ? riwayat.catatan_pupuk_aktivitas.map((log) => ({
                id: log.log_id,
                title: log.judul,
                time: log.tanggal,
                status: "Selesai" as const,
              }))
            : prev.agentLogs,
      }));
    }
  }, [syncKuninganWeather]);

  const refreshFromApi = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setApiMode("demo");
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
        setApiMode("demo");
        await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
        return;
      }

      setApiMode("live");

      let mappedLands: LandItem[] = [];
      let nextActiveLandId: string | null = null;
      let nextActiveAdm4: string | undefined;

      if (lahanRes.status === "fulfilled" && lahanRes.value.length > 0) {
        mappedLands = lahanRes.value.map(mapLahanApiToUi);
        nextActiveLandId = mappedLands[0].id;
        nextActiveAdm4 = mappedLands[0].kodeAdm4;
      }

      const landsById = new Map(mappedLands.map((l) => [l.id, l]));

      setState((prev) => {
        const nextFarmer = { ...prev.farmer };
        if (profilRes.status === "fulfilled") {
          const p = profilRes.value;
          const name = p.nama_lengkap || prev.farmer.name;
          const parts = name.trim().split(/\s+/);
          nextFarmer.name = name;
          nextFarmer.shortName =
            parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Petani";
          nextFarmer.initials =
            parts
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() ?? "")
              .join("") || "GT";
          if (p.nomor_telepon) {
            nextFarmer.phone = p.nomor_telepon;
          }
        }

        const nextLands = mappedLands.length > 0 ? mappedLands : prev.lands;
        const resolvedActiveId =
          mappedLands.length > 0
            ? mappedLands.some((l) => l.id === prev.activeLandId)
              ? prev.activeLandId
              : mappedLands[0].id
            : prev.activeLandId;

        if (mappedLands.length > 0 && mappedLands[0].location) {
          nextFarmer.location = mappedLands[0].location;
        }

        const nextSchedules =
          jadwalRes.status === "fulfilled"
            ? jadwalRes.value.map((j) => mapJadwalApiToUi(j, landsById))
            : prev.schedules;

        return {
          ...prev,
          language:
            profilRes.status === "fulfilled" && profilRes.value.bahasa
              ? profilRes.value.bahasa
              : prev.language,
          farmer: nextFarmer,
          lands: nextLands,
          activeLandId: resolvedActiveId,
          schedules: nextSchedules,
        };
      });

      if (nextActiveLandId) {
        await syncLandTelemetry(nextActiveLandId, nextActiveAdm4);
      } else {
        await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
      }
    } catch {
      setApiMode("demo");
      await syncKuninganWeather(DEFAULT_KUNINGAN_ADM4);
    } finally {
      setIsSyncing(false);
    }
  }, [syncLandTelemetry, syncKuninganWeather]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<GoTaniState>;
        setState((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void refreshFromApi();
  }, [hydrated, refreshFromApi]);

  // Minta izin lokasi browser sekali per sesi untuk mencocokkan cuaca BMKG Kuningan terdekat
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    if (window.sessionStorage.getItem(GPS_PROMPTED_KEY)) return;
    window.sessionStorage.setItem(GPS_PROMPTED_KEY, "1");
    void detectLocationWeather();
  }, [hydrated, detectLocationWeather]);

  useEffect(() => {
    if (!hydrated || apiMode === "live") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated, apiMode]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = state.language;
    }
  }, [state.language]);

  const unreadCount = state.notifications.filter((n) => n.unread).length;

  const setLanguage = (lang: AppLang) => {
    setState((prev) => ({ ...prev, language: lang }));
    if (apiMode === "live") {
      // Backend kontrak v1.2 menerima "id" | "en", untuk "su" (Sunda Kuningan) tetap simpan "id" di server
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

  const setProactiveMode = (val: boolean) =>
    setState((prev) => ({ ...prev, proactiveMode: val }));

  const updateFarmer = (patch: Partial<FarmerProfile>) => {
    setState((prev) => {
      const name = patch.name ?? prev.farmer.name;
      const parts = name.trim().split(/\s+/);
      const shortName =
        parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Asep";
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
          initials: patch.initials ?? (initials || "PA"),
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
    const id = `lahan-${Date.now()}`;
    const newLand: LandItem = {
      id,
      name: input.name,
      commodity: input.commodity,
      variety: input.variety || input.commodity,
      area: input.area,
      location: input.location,
      kodeAdm4: input.kodeAdm4 || "32.08.09.1002",
      phase: "Fase Awal (H-1)",
      dayCount: 1,
      totalDays: 100,
      healthScore: 96,
      growthIndex: 82,
      statusLabel: "Baru Aktif",
      statusTone: "healthy",
      footerNote: "Agen AI mulai memantau cuaca & jadwal",
      humidity: "68%",
      pestRisk: "Rendah",
      temp: "24.2°C",
      nutrition: "Optimal",
      weeklyTrend: [78, 79, 80, 81, 80, 82, 82],
      aiMonitoring: input.aiMonitoring,
    };
    setState((prev) => ({
      ...prev,
      lands: [...prev.lands, newLand],
      activeLandId: id,
    }));

    if (apiMode === "live") {
      void createLahan({
        nama_lahan: input.name,
        provinsi: "Jawa Barat",
        kabupaten: "Kuningan",
        kecamatan: input.kecamatan || "Kuningan",
        desa: input.desa || input.location.split(",")[0]?.trim() || "Kuningan",
        kode_adm4: input.kodeAdm4 || "32.08.09.1002",
        lat: input.lat ?? null,
        lon: input.lon ?? null,
        luas_lahan_m2: parseAreaToM2(input.area),
        varietas_padi: input.variety || input.commodity || "Ciherang",
        tanggal_mulai_tanam: input.startDate || formatTodayIso(),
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
    setState((prev) => {
      const remaining = prev.lands.filter((l) => l.id !== id);
      return {
        ...prev,
        lands: remaining,
        activeLandId:
          prev.activeLandId === id
            ? (remaining[0]?.id ?? "")
            : prev.activeLandId,
      };
    });

    if (apiMode === "live" && isUuid(id)) {
      void archiveLahan(id).catch(() => {});
    }
  };

  const addSchedule: GoTaniContextValue["addSchedule"] = (item) => {
    const tempId = `sched-${Date.now()}`;
    const newSched: ScheduleItem = {
      ...item,
      id: tempId,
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
        tanggal: item.tanggal || formatTodayIso(),
        aktivitas: item.title,
        jenis_aktivitas: mapActivityTypeToApi(item.activityType),
        sumber: item.sumber || (item.fromAi ? "diagnosa_ai" : "manual"),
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

  const toggleScheduleStatus = (id: string): AgendaStatus | null => {
    let nextStatus: AgendaStatus | null = null;
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) => {
        if (s.id !== id) return s;
        nextStatus = s.status === "Selesai" ? "Terjadwal" : "Selesai";
        return { ...s, status: nextStatus };
      }),
    }));

    if (apiMode === "live" && isUuid(id) && nextStatus) {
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
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n
      ),
    }));
  };

  const markAllNotifsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  const recordAiAction = (
    title: string,
    notifTitle?: string,
    notifDesc?: string
  ) => {
    const newLog: AgentLogItem = {
      id: `log-${Date.now()}`,
      title,
      time: "Baru saja",
      status: "Disetujui",
    };
    const newNotif: NotifItem | null = notifTitle
      ? {
          id: `n-${Date.now()}`,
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
        }
      : null;

    setState((prev) => ({
      ...prev,
      agentLogs: [newLog, ...prev.agentLogs],
      notifications: newNotif
        ? [newNotif, ...prev.notifications]
        : prev.notifications,
    }));

    if (apiMode === "live" && isUuid(state.activeLandId)) {
      void createLogAktivitas({
        lahan_id: state.activeLandId,
        tanggal: formatTodayIso(),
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

  const resetDemo = () => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <GoTaniContext.Provider
      value={{
        ...state,
        unreadCount,
        apiMode,
        isSyncing,
        gpsStatus,
        dashboardWeather,
        dashboardForecast,
        diagnosisHistory,
        refreshFromApi,
        selectWeatherRegion,
        detectLocationWeather,
        setLanguage,
        setActiveLandId,
        setProactiveMode,
        updateFarmer,
        addLand,
        updateLand,
        archiveLand,
        addSchedule,
        toggleScheduleStatus,
        deleteSchedule,
        markNotifRead,
        markAllNotifsRead,
        recordAiAction,
        incrementScanCount,
        resetDemo,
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
