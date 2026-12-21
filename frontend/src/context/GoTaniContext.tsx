"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface LandItem {
  id: string;
  name: string;
  commodity: string;
  variety: string;
  area: string;
  location: string;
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
  dayNum: string; // "09" .. "14"
  time: string;
  title: string;
  subtitle: string;
  landName: string;
  activityType: string;
  status: AgendaStatus;
  accent: string;
  fromAi?: boolean;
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
  farmer: FarmerProfile;
  lands: LandItem[];
  activeLandId: string;
  schedules: ScheduleItem[];
  notifications: NotifItem[];
  agentLogs: AgentLogItem[];
  proactiveMode: boolean;
}

const DEFAULT_STATE: GoTaniState = {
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

interface GoTaniContextValue extends GoTaniState {
  unreadCount: number;
  setActiveLandId: (id: string) => void;
  setProactiveMode: (val: boolean) => void;
  updateFarmer: (patch: Partial<FarmerProfile>) => void;
  addLand: (land: Omit<LandItem, "id" | "weeklyTrend" | "humidity" | "pestRisk" | "temp" | "nutrition" | "dayCount" | "totalDays" | "healthScore" | "growthIndex" | "statusLabel" | "statusTone" | "footerNote" | "phase">) => void;
  addSchedule: (item: Omit<ScheduleItem, "id">) => void;
  toggleScheduleStatus: (id: string) => AgendaStatus | null;
  deleteSchedule: (id: string) => void;
  markNotifRead: (id: string) => void;
  markAllNotifsRead: () => void;
  recordAiAction: (title: string, notifTitle?: string, notifDesc?: string) => void;
  incrementScanCount: () => void;
  resetDemo: () => void;
}

const GoTaniContext = createContext<GoTaniContextValue | null>(null);

export function GoTaniProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GoTaniState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);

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
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, hydrated]);

  const unreadCount = state.notifications.filter((n) => n.unread).length;

  const setActiveLandId = (id: string) =>
    setState((prev) => ({ ...prev, activeLandId: id }));

  const setProactiveMode = (val: boolean) =>
    setState((prev) => ({ ...prev, proactiveMode: val }));

  const updateFarmer = (patch: Partial<FarmerProfile>) =>
    setState((prev) => {
      const name = patch.name ?? prev.farmer.name;
      const parts = name.trim().split(/\s+/);
      const shortName = parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Asep";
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

  const addLand: GoTaniContextValue["addLand"] = (input) => {
    const id = `lahan-${Date.now()}`;
    const newLand: LandItem = {
      id,
      name: input.name,
      commodity: input.commodity,
      variety: input.variety || input.commodity,
      area: input.area,
      location: input.location,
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
  };

  const addSchedule: GoTaniContextValue["addSchedule"] = (item) => {
    const newSched: ScheduleItem = {
      ...item,
      id: `sched-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      schedules: [newSched, ...prev.schedules],
    }));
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
    return nextStatus;
  };

  const deleteSchedule = (id: string) => {
    setState((prev) => ({
      ...prev,
      schedules: prev.schedules.filter((s) => s.id !== id),
    }));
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
        setActiveLandId,
        setProactiveMode,
        updateFarmer,
        addLand,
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
