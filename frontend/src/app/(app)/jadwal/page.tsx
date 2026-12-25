"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Pencil,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  isUuid,
  optimizeJadwalWithAi,
  type AksiDisarankanApi,
  type OptimasiJadwalResponseApi,
} from "@/api";
import { useToast } from "@/components/ToastProvider";
import {
  type AgendaStatus,
  type ScheduleItem,
  useGoTani,
} from "@/context/GoTaniContext";
import {
  buildDaysStrip,
  formatMonthYearId,
  formatShortDayMonthId,
  getJakartaTodayIso,
} from "@/lib/date";
import {
  buildHitlKey,
  loadHitlDecisions,
  saveHitlDecision,
  type HitlDecisionStatus,
} from "@/lib/hitlDecisions";
import { getUiText } from "@/lib/i18n";

function getActionDefaultDate(action: AksiDisarankanApi): string {
  return action.tipe === "ubah_jadwal"
    ? action.data.tanggal_baru
    : action.data.tanggal;
}

function getActionHitlKey(
  action: AksiDisarankanApi,
  lahanId: string | undefined
): string {
  return buildHitlKey({
    lahanId,
    tipe: action.tipe,
    jadwalId: action.tipe === "ubah_jadwal" ? action.data.jadwal_id : undefined,
    tanggal: getActionDefaultDate(action),
    aktivitas: action.data.aktivitas,
  });
}

function resolveInitialActionStatuses(
  actions: AksiDisarankanApi[],
  lahanId: string | undefined,
  existingSchedules: ScheduleItem[]
): {
  statuses: Record<number, HitlDecisionStatus>;
  dates: Record<number, string>;
} {
  const stored = loadHitlDecisions();
  const statuses: Record<number, HitlDecisionStatus> = {};
  const dates: Record<number, string> = {};

  actions.forEach((action, idx) => {
    const defaultDate = getActionDefaultDate(action);
    const key = getActionHitlKey(action, lahanId);
    const saved = stored[key];

    if (saved) {
      statuses[idx] = saved.status;
      dates[idx] = saved.appliedDate || defaultDate;
      return;
    }

    const normTitle = action.data.aktivitas.trim().toLowerCase();
    const alreadyInSchedules =
      action.tipe === "ubah_jadwal"
        ? existingSchedules.some(
            (s) =>
              s.id === action.data.jadwal_id &&
              s.tanggal === action.data.tanggal_baru
          )
        : existingSchedules.some(
            (s) =>
              (!lahanId || s.lahanId === lahanId) &&
              s.tanggal === action.data.tanggal &&
              s.title.trim().toLowerCase() === normTitle
          );

    statuses[idx] = alreadyInSchedules ? "approved" : "pending";
    dates[idx] = defaultDate;
  });

  return { statuses, dates };
}

export default function JadwalPage() {
  const { showToast } = useToast();
  const {
    language,
    apiMode,
    lands,
    activeLandId,
    schedules,
    proactiveMode,
    preferences,
    dashboardWeather,
    dashboardForecast,
    setActiveLandId,
    updatePreferences,
    addSchedule,
    rescheduleSchedule,
    toggleScheduleStatus,
    deleteSchedule,
    recordAiAction,
  } = useGoTani();
  const t = getUiText(language).jadwal;
  const daysStrip = useMemo(() => buildDaysStrip(6, 0), []);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getJakartaTodayIso()
  );
  const [statusFilter, setStatusFilter] = useState<
    "semua" | "aktif" | "selesai"
  >("semua");

  const [isOptimizing, setIsOptimizing] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);
  const [optimization, setOptimization] =
    useState<OptimasiJadwalResponseApi | null>(null);
  const [actionStatuses, setActionStatuses] = useState<
    Record<number, HitlDecisionStatus>
  >({});
  const [editedDates, setEditedDates] = useState<Record<number, string>>({});
  const [editingDateIdx, setEditingDateIdx] = useState<Record<number, boolean>>(
    {}
  );
  const [traceExpanded, setTraceExpanded] = useState(true);

  const autoRanLandsRef = useRef<Set<string>>(new Set());
  const schedulesRef = useRef<ScheduleItem[]>(schedules);
  const activeLandIdRef = useRef<string | null>(null);

  useEffect(() => {
    schedulesRef.current = schedules;
  }, [schedules]);

  const selectedDayNum = selectedDate.slice(8, 10);
  const activeLand = lands.find((l) => l.id === activeLandId) ?? lands[0];
  const activeLandIdResolved = activeLand?.id ?? null;

  useEffect(() => {
    activeLandIdRef.current = activeLandIdResolved;
  }, [activeLandIdResolved]);

  const isProactiveEnabled = proactiveMode && preferences.autoWeather;

  const hasWeatherRisk = useMemo(() => {
    if (!dashboardWeather) return false;
    const condLower = dashboardWeather.kondisi.toLowerCase();
    const rainNow =
      condLower.includes("hujan") || condLower.includes("petir");
    const rainSoon = dashboardForecast.some((f) =>
      f.kondisi.toLowerCase().includes("hujan")
    );
    const highHumidity = dashboardWeather.kelembapan_persen >= 85;
    return rainNow || rainSoon || highHumidity;
  }, [dashboardWeather, dashboardForecast]);

  const daySchedules = schedules.filter((s) =>
    s.tanggal ? s.tanggal === selectedDate : s.dayNum === selectedDayNum
  );
  const filtered = daySchedules.filter((item) => {
    if (statusFilter === "aktif") return item.status !== "Selesai";
    if (statusFilter === "selesai") return item.status === "Selesai";
    return true;
  });

  const fallbackWeatherSummary = useMemo(() => {
    const landLabel = activeLand?.name ?? "lahan Anda";
    const rainForecast = dashboardForecast.find((f) =>
      f.kondisi.toLowerCase().includes("hujan")
    );
    if (dashboardWeather) {
      const condLower = dashboardWeather.kondisi.toLowerCase();
      if (condLower.includes("hujan") || condLower.includes("petir")) {
        return `BMKG mencatat ${dashboardWeather.kondisi.toLowerCase()} di ${dashboardWeather.lokasi ?? "Kab. Kuningan"} (${dashboardWeather.suhu_celcius}°C). Jalankan Agen AI untuk mengecek jadwal ${landLabel} yang perlu digeser.`;
      }
      if (rainForecast) {
        return `${rainForecast.kondisi} diprediksi pada ${formatShortDayMonthId(rainForecast.tanggal)} di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Klik tombol di bawah agar Agen AI memeriksa jadwal ${landLabel} yang bentrok hujan.`;
      }
      if (dashboardWeather.kelembapan_persen >= 85) {
        return `Kelembapan udara saat ini tinggi (${dashboardWeather.kelembapan_persen}%) di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Jalankan Agen AI untuk menyusun jadwal pemantauan jamur & optimasi perawatan ${landLabel}.`;
      }
      return `Cuaca ${dashboardWeather.kondisi.toLowerCase()} (${dashboardWeather.suhu_celcius}°C, kelembapan ${dashboardWeather.kelembapan_persen}%) di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Klik untuk audit jadwal otomatis ${landLabel}.`;
    }
    return `Jalankan Agen AI Proaktif untuk mengecek jadwal ${landLabel} terhadap prakiraan BMKG 3 hari dan riwayat sawah Anda.`;
  }, [activeLand, dashboardWeather, dashboardForecast]);

  const runOptimizer = useCallback(
    async (isAuto: boolean) => {
      if (!activeLandIdResolved || !isUuid(activeLandIdResolved)) {
        if (!isAuto) {
          showToast(
            "Tambahkan minimal 1 lahan terlebih dahulu untuk menjalankan optimasi jadwal AI.",
            "info"
          );
        }
        return;
      }

      const requestedLandId = activeLandIdResolved;
      setIsOptimizing(true);
      setAutoTriggered(isAuto);
      setEditingDateIdx({});
      try {
        const result = await optimizeJadwalWithAi(requestedLandId);
        // Cegah race condition jika pengguna sempat berpindah lahan saat optimasi berjalan
        if (activeLandIdRef.current !== requestedLandId) {
          return;
        }
        const resolved = resolveInitialActionStatuses(
          result.aksi_disarankan,
          requestedLandId,
          schedulesRef.current
        );
        setOptimization(result);
        setActionStatuses(resolved.statuses);
        setEditedDates(resolved.dates);
        setTraceExpanded(true);
        if (!isAuto) {
          showToast(
            `Analisis Agen AI selesai (${result.jejak_tool.length} tool dipanggil)!`,
            "success"
          );
        }
      } catch (error) {
        if (!isAuto) {
          showToast(
            error instanceof Error
              ? error.message
              : "Gagal menjalankan optimasi jadwal Agen AI.",
            "info"
          );
        }
      } finally {
        setIsOptimizing(false);
      }
    },
    [activeLandIdResolved, showToast]
  );

  // Auto-trigger Agen AI Proaktif jika toggle Mode Proaktif + Penyesuaian Cuaca aktif & BMKG mendeteksi risiko
  useEffect(() => {
    if (
      !isProactiveEnabled ||
      apiMode !== "live" ||
      !activeLandIdResolved ||
      !isUuid(activeLandIdResolved) ||
      !hasWeatherRisk ||
      isOptimizing
    ) {
      return;
    }

    if (autoRanLandsRef.current.has(activeLandIdResolved)) {
      return;
    }

    autoRanLandsRef.current.add(activeLandIdResolved);
    void runOptimizer(true);
  }, [
    isProactiveEnabled,
    apiMode,
    activeLandIdResolved,
    hasWeatherRisk,
    isOptimizing,
    runOptimizer,
  ]);

  const executeSingleAction = (action: AksiDisarankanApi, index: number) => {
    if ((actionStatuses[index] ?? "pending") !== "pending") return;

    const landName = activeLand?.name ?? "Lahan Aktif";
    const targetDate = editedDates[index] || getActionDefaultDate(action);
    const hitlKey = getActionHitlKey(action, activeLand?.id);

    if (action.tipe === "ubah_jadwal") {
      rescheduleSchedule(
        action.data.jadwal_id,
        targetDate,
        action.data.alasan
      );
      recordAiAction(
        `Jadwal Digeser AI: ${action.data.aktivitas}`,
        "Jadwal Disesuaikan Cuaca (HITL)",
        `${action.data.aktivitas} dipindahkan ke ${formatShortDayMonthId(targetDate)}.`,
        "Disetujui"
      );
      setSelectedDate(targetDate);
    } else {
      addSchedule({
        lahanId: activeLand?.id,
        tanggal: targetDate,
        dayNum: targetDate.slice(8, 10),
        time: "07:30",
        title: action.data.aktivitas,
        subtitle: action.data.alasan || `${landName} (Proaktif Agen AI)`,
        landName,
        activityType: action.data.jenis_aktivitas || "Pemantauan",
        status: "Terjadwal",
        accent: action.data.prioritas === "tinggi" ? "#DC2626" : "#2E9E53",
        fromAi: true,
        prioritas: action.data.prioritas,
        sumber: "asisten_chat",
      });
      recordAiAction(
        `Jadwal Proaktif AI: ${action.data.aktivitas}`,
        "Jadwal Proaktif Ditambahkan",
        `${action.data.aktivitas} dijadwalkan pada ${formatShortDayMonthId(targetDate)}.`,
        "Disetujui"
      );
      setSelectedDate(targetDate);
    }

    saveHitlDecision(hitlKey, "approved", targetDate);
    setActionStatuses((prev) => ({ ...prev, [index]: "approved" }));
    setEditingDateIdx((prev) => ({ ...prev, [index]: false }));
    showToast(
      action.tipe === "ubah_jadwal"
        ? `Jadwal berhasil digeser ke ${formatShortDayMonthId(targetDate)}!`
        : `Jadwal "${action.data.aktivitas}" ditambahkan (${formatShortDayMonthId(targetDate)})!`,
      "success"
    );
  };

  const rejectSingleAction = (action: AksiDisarankanApi, index: number) => {
    if ((actionStatuses[index] ?? "pending") !== "pending") return;

    const hitlKey = getActionHitlKey(action, activeLand?.id);
    saveHitlDecision(hitlKey, "rejected");
    recordAiAction(
      `Usulan Jadwal Ditolak: ${action.data.aktivitas}`,
      undefined,
      undefined,
      "Ditolak"
    );
    setActionStatuses((prev) => ({ ...prev, [index]: "rejected" }));
    setEditingDateIdx((prev) => ({ ...prev, [index]: false }));
    showToast("Usulan jadwal ditolak dan tidak dijalankan.", "info");
  };

  const executeAllPendingActions = () => {
    if (!optimization) return;
    optimization.aksi_disarankan.forEach((action, idx) => {
      if ((actionStatuses[idx] ?? "pending") === "pending") {
        executeSingleAction(action, idx);
      }
    });
  };

  const statusBadgeClass = (status: AgendaStatus) => {
    if (status === "Selesai") return "bg-[#E6F4EA] text-[#1E6B38]";
    if (status === "Berjalan") return "bg-[#E0F2FE] text-[#0369A1]";
    return "bg-[#FEF3C7] text-[#B45309]";
  };

  const pendingActionCount = optimization
    ? optimization.aksi_disarankan.filter(
        (_act, idx) => (actionStatuses[idx] ?? "pending") === "pending"
      ).length
    : 0;

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
            {t.title}
          </h1>
          <p className="text-[11px] text-[#546658] lg:text-[12px]">
            {formatMonthYearId(selectedDate)} • {lands.length} {t.activeFields}
          </p>
        </div>
        <Link
          href="/jadwal/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-95"
        >
          {t.addBtn}
        </Link>
      </header>

      {/* Land Switcher if multiple lands */}
      {lands.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {lands.map((land) => {
            const active = land.id === activeLand?.id;
            return (
              <button
                key={land.id}
                type="button"
                disabled={isOptimizing}
                onClick={() => {
                  setActiveLandId(land.id);
                  setOptimization(null);
                  setActionStatuses({});
                  setEditedDates({});
                  setEditingDateIdx({});
                  setAutoTriggered(false);
                }}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors disabled:opacity-50 ${
                  active
                    ? "bg-[#1E6B38] text-white"
                    : "border border-[#E2E8DF] bg-white text-[#546658] hover:border-[#C8E6D0]"
                }`}
              >
                {land.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Date Strip with live task count dots */}
      <div className="grid grid-cols-6 gap-2 sm:gap-3">
        {daysStrip.map((item) => {
          const active = selectedDate === item.iso;
          const count = schedules.filter((s) =>
            s.tanggal ? s.tanggal === item.iso : s.dayNum === item.num
          ).length;
          return (
            <button
              key={item.iso}
              type="button"
              onClick={() => setSelectedDate(item.iso)}
              className={`flex flex-col items-center gap-1 rounded-[16px] border py-2.5 transition-all active:scale-95 ${
                active
                  ? "border-[#1E6B38] bg-[#1E6B38] text-white shadow-[0px_4px_14px_0px_rgba(30,107,56,0.22)]"
                  : "border-[#E2E8DF] bg-white text-[#162619] hover:border-[#C8E6D0]"
              }`}
            >
              <span
                className={`text-[10px] font-medium ${
                  active ? "text-[#C8E6D0]" : "text-[#859689]"
                }`}
              >
                {item.isToday ? "Hari Ini" : item.day}
              </span>
              <span className="text-[14px] font-bold">{item.num}</span>
              <span
                className={`size-1.5 rounded-full ${
                  count > 0
                    ? active
                      ? "bg-[#6EE79A]"
                      : "bg-[#2E9E53]"
                    : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Proactive Weather-Schedule AI Optimizer Card */}
        <section className="h-fit space-y-3 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-4 lg:col-span-5 lg:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-[#1E6B38]" />
              <h2 className="text-[13px] font-bold text-[#143D22]">
                Agen AI Optimasi Jadwal Proaktif
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !isProactiveEnabled;
                updatePreferences({
                  proactiveMode: next,
                  autoWeather: next,
                });
                showToast(
                  next
                    ? "Mode Agen AI Proaktif diaktifkan (otomatis cek risiko cuaca BMKG)."
                    : "Mode Agen AI Proaktif dimatikan (beralih ke mode manual).",
                  "info"
                );
              }}
              title="Klik untuk mengaktifkan / mematikan Mode Agen AI Proaktif"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                isProactiveEnabled
                  ? "bg-[#1E6B38] text-white hover:bg-[#143D22]"
                  : "bg-white/90 text-[#546658] hover:bg-white"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  isProactiveEnabled
                    ? "animate-pulse bg-[#6EE79A]"
                    : "bg-[#9CA3AF]"
                }`}
              />
              <span>
                {isProactiveEnabled ? "Proaktif Aktif" : "Mode Manual"}
              </span>
            </button>
          </div>

          {autoTriggered && optimization && (
            <p className="rounded-[10px] bg-white/75 px-2.5 py-1.5 text-[10.5px] font-medium text-[#1E6B38]">
              Dipicu otomatis oleh <strong>Mode Agen AI Proaktif</strong> karena
              terdeteksi risiko cuaca BMKG.
            </p>
          )}

          <p className="text-[12px] leading-[18px] text-[#24472E]">
            {optimization ? optimization.ringkasan : fallbackWeatherSummary}
          </p>

          {/* Detected Conflicts */}
          {optimization && optimization.konflik_terdeteksi.length > 0 && (
            <div className="space-y-1.5 rounded-[14px] border border-[#FCD34D] bg-[#FEF3C7]/75 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#92400E]">
                <AlertTriangle className="size-3.5 shrink-0" />
                <span>Konflik / Risiko Terdeteksi</span>
              </p>
              <ul className="list-disc space-y-1 pl-4 text-[11px] leading-4 text-[#78350F]">
                {optimization.konflik_terdeteksi.map((konflik, idx) => (
                  <li key={`${idx}-${konflik}`}>{konflik}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Proposed Multi-Actions (Complete HITL: Approve / Edit Date / Reject) */}
          {optimization && optimization.aksi_disarankan.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-[#143D22] uppercase">
                  Usulan Rencana Aksi ({optimization.aksi_disarankan.length})
                </p>
                <span className="text-[10px] font-semibold text-[#1E6B38]">
                  Persetujuan Petani (HITL)
                </span>
              </div>
              {optimization.aksi_disarankan.map((action, idx) => {
                const status = actionStatuses[idx] ?? "pending";
                const isApproved = status === "approved";
                const isRejected = status === "rejected";
                const isPending = status === "pending";
                const isReschedule = action.tipe === "ubah_jadwal";
                const defaultDate = getActionDefaultDate(action);
                const activeDate = editedDates[idx] || defaultDate;
                const isEditing = Boolean(editingDateIdx[idx]);

                return (
                  <div
                    key={`${action.tipe}-${idx}`}
                    className={`space-y-2 rounded-[14px] border p-3 transition-opacity ${
                      isRejected
                        ? "border-[#E2E8DF] bg-white/60 opacity-75"
                        : "border-[#C8E6D0] bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${
                              isReschedule
                                ? "bg-[#FEF3C7] text-[#B45309]"
                                : "bg-[#E6F4EA] text-[#1E6B38]"
                            }`}
                          >
                            <CalendarClock className="size-2.5" />
                            {isReschedule ? "Geser Jadwal" : "Jadwal Baru"}
                          </span>
                          {activeDate !== defaultDate && !isRejected && (
                            <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[9.5px] font-semibold text-[#0369A1]">
                              Disesuaikan
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[12px] font-semibold ${
                            isRejected
                              ? "text-[#859689] line-through"
                              : "text-[#162619]"
                          }`}
                        >
                          {action.data.aktivitas}
                        </p>
                        <p className="flex items-center gap-1 text-[11px] font-medium text-[#1E6B38]">
                          {isReschedule ? (
                            <>
                              <span>
                                {action.data.tanggal_lama
                                  ? formatShortDayMonthId(
                                      action.data.tanggal_lama
                                    )
                                  : "Jadwal lama"}
                              </span>
                              <ArrowRight className="size-3" />
                              <span>{formatShortDayMonthId(activeDate)}</span>
                            </>
                          ) : (
                            <span>
                              {formatShortDayMonthId(activeDate)} • Prioritas{" "}
                              {action.data.prioritas}
                            </span>
                          )}
                        </p>
                        {action.data.alasan && (
                          <p className="text-[10.5px] leading-4 text-[#546658]">
                            {action.data.alasan}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1">
                        {isPending && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingDateIdx((prev) => ({
                                  ...prev,
                                  [idx]: !prev[idx],
                                }))
                              }
                              title="Ubah tanggal sebelum menyetujui"
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition-colors ${
                                isEditing
                                  ? "border-[#1E6B38] bg-[#E6F4EA] text-[#1E6B38]"
                                  : "border-[#E2E8DF] bg-[#F6F8F4] text-[#546658] hover:border-[#C8E6D0]"
                              }`}
                            >
                              <Pencil className="size-2.5" />
                              <span>Ubah</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectSingleAction(action, idx)}
                              className="inline-flex items-center gap-1 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-1 text-[10px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2]"
                            >
                              <X className="size-2.5" />
                              <span>Tolak</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => executeSingleAction(action, idx)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#1E6B38] px-3 py-1 text-[10.5px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-95"
                            >
                              <Check className="size-2.5" />
                              <span>Setujui</span>
                            </button>
                          </>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#2E9E53] px-2.5 py-1 text-[10.5px] font-semibold text-white">
                            <Check className="size-2.5" />
                            <span>Diterapkan</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#E2E8DF] px-2.5 py-1 text-[10.5px] font-semibold text-[#546658]">
                            <X className="size-2.5" />
                            <span>Ditolak</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {isPending && isEditing && (
                      <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-[#C8E6D0] bg-[#F6F8F4] px-2.5 py-1.5 text-[10.5px]">
                        <label
                          htmlFor={`jadwal-date-${idx}`}
                          className="font-semibold text-[#143D22]"
                        >
                          Tanggal:
                        </label>
                        <input
                          id={`jadwal-date-${idx}`}
                          type="date"
                          value={activeDate}
                          onChange={(e) => {
                            if (!e.target.value) return;
                            setEditedDates((prev) => ({
                              ...prev,
                              [idx]: e.target.value,
                            }));
                          }}
                          className="rounded-lg border border-[#C8E6D0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#162619] outline-none focus:border-[#1E6B38]"
                        />
                      </div>
                    )}
                  </div>
                );
              })}

              {pendingActionCount > 1 && (
                <button
                  type="button"
                  onClick={executeAllPendingActions}
                  className="flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-[#143D22] py-2 text-[11.5px] font-semibold text-white transition-all hover:bg-[#0E2B18]"
                >
                  <Check className="size-3.5" />
                  <span>
                    Setujui Semua yang Tersisa ({pendingActionCount} Aksi)
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Collapsible Real Agent Execution Trace */}
          {optimization && optimization.jejak_tool.length > 0 && (
            <div className="space-y-1.5 rounded-[14px] border border-[#C8E6D0] bg-white/80 p-3">
              <button
                type="button"
                onClick={() => setTraceExpanded((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <p className="text-[10px] font-bold text-[#143D22] uppercase">
                  Jejak Tool Agen ({optimization.jejak_tool.length} langkah)
                </p>
                <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-[#1E6B38]">
                  <span>
                    {optimization.jejak_tool.reduce(
                      (sum, item) => sum + item.durasi_ms,
                      0
                    )}{" "}
                    ms
                  </span>
                  {traceExpanded ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </span>
              </button>
              {traceExpanded && (
                <div className="space-y-1.5 pt-1">
                  {optimization.jejak_tool.map((trace, idx) => (
                    <div
                      key={`${trace.tool}-${idx}`}
                      className="flex items-start gap-2 text-[10.5px]"
                    >
                      <Check
                        className="mt-0.5 size-3 shrink-0 text-[#1E6B38]"
                        strokeWidth={3}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 font-mono text-[9.5px] font-semibold text-[#1E6B38]">
                            <Wrench className="size-2.5" />
                            {trace.tool}
                          </span>
                          <span className="font-mono text-[9.5px] text-[#546658]">
                            {trace.durasi_ms} ms
                          </span>
                        </div>
                        <p className="leading-3.5 text-[#24472E]">
                          {trace.ringkasan}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void runOptimizer(false)}
              disabled={isOptimizing || !activeLand}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1E6B38] px-3.5 py-2 text-[11px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-95 disabled:opacity-60"
            >
              {isOptimizing ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Sparkles className="size-3.5" />
              )}
              <span>
                {isOptimizing
                  ? "Agen Menganalisis BMKG & Jadwal..."
                  : optimization
                    ? "Analisis Ulang Jadwal"
                    : "Analisis & Optimasi Jadwal AI"}
              </span>
            </button>
            <Link
              href="/asisten"
              className="rounded-full bg-white px-3 py-2 text-[11px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#F6F8F4]"
            >
              Diskusi di Agen AI
            </Link>
          </div>
        </section>

        {/* Timeline List */}
        <section className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#162619]">
              Agenda Tanggal {formatShortDayMonthId(selectedDate)} (
              {filtered.length})
            </h2>
            <div className="flex gap-1.5">
              {[
                { key: "semua" as const, label: "Semua" },
                { key: "aktif" as const, label: "Belum" },
                { key: "selesai" as const, label: "Selesai" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setStatusFilter(f.key)}
                  className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                    statusFilter === f.key
                      ? "bg-[#1E6B38] text-white"
                      : "border border-[#E2E8DF] bg-white text-[#546658]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-[18px] border border-dashed border-[#C8E6D0] bg-white p-6 text-center">
              <p className="text-[13px] font-semibold text-[#162619]">
                Belum ada agenda pada filter ini
              </p>
              <p className="mt-1 text-[11.5px] text-[#546658]">
                Tambahkan jadwal baru, pilih tanggal lain, atau jalankan Agen AI
                Optimasi Jadwal di samping.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2 rounded-[16px] border border-[#E2E8DF] bg-white py-3 pl-3 pr-2.5 transition-all hover:border-[#C8E6D0]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      const next = toggleScheduleStatus(item.id);
                      showToast(
                        next === "Selesai"
                          ? `"${item.title}" ditandai selesai!`
                          : `"${item.title}" dikembalikan ke Terjadwal`,
                        next === "Selesai" ? "success" : "info"
                      );
                    }}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className="h-[42px] w-1 shrink-0 rounded-full"
                      style={{ backgroundColor: item.accent }}
                    />
                    <div className="flex shrink-0 flex-col items-start">
                      <span className="text-[13px] font-bold text-[#162619]">
                        {item.time}
                      </span>
                      <span className="text-[9px] font-medium text-[#859689]">
                        WIB
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-[13px] font-semibold ${
                          item.status === "Selesai"
                            ? "text-[#546658] line-through"
                            : "text-[#162619]"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-[#546658]">
                        {item.subtitle}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusBadgeClass(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Hapus jadwal"
                    onClick={() => {
                      deleteSchedule(item.id);
                      showToast(`Jadwal "${item.title}" dihapus`, "info");
                    }}
                    className="rounded-lg p-1.5 text-[#859689] transition-colors hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
