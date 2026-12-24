"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Sparkles, Trash2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { AgendaStatus, useGoTani } from "@/context/GoTaniContext";
import {
  buildDaysStrip,
  formatMonthYearId,
  formatShortDayMonthId,
  getJakartaTodayIso,
} from "@/lib/date";
import { getUiText } from "@/lib/i18n";

export default function JadwalPage() {
  const { showToast } = useToast();
  const {
    language,
    lands,
    activeLandId,
    schedules,
    dashboardWeather,
    dashboardForecast,
    addSchedule,
    toggleScheduleStatus,
    deleteSchedule,
    recordAiAction,
  } = useGoTani();
  const t = getUiText(language).jadwal;
  const daysStrip = useMemo(() => buildDaysStrip(6, 0), []);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    getJakartaTodayIso()
  );
  const [statusFilter, setStatusFilter] = useState<"semua" | "aktif" | "selesai">(
    "semua"
  );
  const [recommendationApplied, setRecommendationApplied] = useState(false);

  const selectedDayNum = selectedDate.slice(8, 10);
  const activeLand = lands.find((l) => l.id === activeLandId) ?? lands[0];

  const daySchedules = schedules.filter((s) =>
    s.tanggal ? s.tanggal === selectedDate : s.dayNum === selectedDayNum
  );
  const filtered = daySchedules.filter((item) => {
    if (statusFilter === "aktif") return item.status !== "Selesai";
    if (statusFilter === "selesai") return item.status === "Selesai";
    return true;
  });

  const aiRecommendationText = useMemo(() => {
    const landLabel = activeLand?.name ?? "lahan Anda";
    const rainForecast = dashboardForecast.find((f) =>
      f.kondisi.toLowerCase().includes("hujan")
    );
    if (dashboardWeather) {
      const condLower = dashboardWeather.kondisi.toLowerCase();
      if (condLower.includes("hujan") || condLower.includes("petir")) {
        return `BMKG mencatat ${dashboardWeather.kondisi.toLowerCase()} di ${dashboardWeather.lokasi ?? "Kab. Kuningan"} (${dashboardWeather.suhu_celcius}°C). Tunda penyemprotan di ${landLabel} dan prioritaskan pengecekan drainase.`;
      }
      if (rainForecast) {
        return `${rainForecast.kondisi} diprediksi pada ${formatShortDayMonthId(rainForecast.tanggal)} di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Jadwal perawatan ${landLabel} sebaiknya dilakukan lebih awal di pagi hari agar optimal.`;
      }
      if (dashboardWeather.kelembapan_persen >= 85) {
        return `Kelembapan udara saat ini tinggi (${dashboardWeather.kelembapan_persen}%) di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Disarankan pemantauan dini penyakit jamur pada ${landLabel}.`;
      }
      return `Cuaca ${dashboardWeather.kondisi.toLowerCase()} (${dashboardWeather.suhu_celcius}°C, kelembapan ${dashboardWeather.kelembapan_persen}%) di ${dashboardWeather.lokasi ?? "Kab. Kuningan"}. Kondisi cukup baik untuk perawatan rutin ${landLabel}.`;
    }
    return `Tambahkan jadwal perawatan ${landLabel} atau konsultasikan waktu terbaik dengan Agen AI GoTani berdasarkan prakiraan cuaca BMKG.`;
  }, [activeLand, dashboardWeather, dashboardForecast]);

  const applyAiRecommendation = () => {
    const landName = activeLand?.name ?? "Lahan Aktif";
    addSchedule({
      lahanId: activeLand?.id,
      tanggal: selectedDate,
      dayNum: selectedDayNum,
      time: "07:30",
      title: `Pemantauan & Perawatan ${landName} (Rekomendasi AI)`,
      subtitle: aiRecommendationText.slice(0, 120),
      landName,
      activityType: "Pemantauan",
      status: "Terjadwal",
      accent: "#2E9E53",
      fromAi: true,
    });
    recordAiAction(
      `Jadwal Perawatan ${landName} Ditambahkan`,
      "Jadwal Diperbarui Agen AI",
      `Perawatan ${landName} dijadwalkan pukul 07:30 WIB pada ${formatShortDayMonthId(selectedDate)}.`
    );
    setRecommendationApplied(true);
    showToast("Rekomendasi Agen AI berhasil ditambahkan ke jadwal!");
  };

  const statusBadgeClass = (status: AgendaStatus) => {
    if (status === "Selesai") return "bg-[#E6F4EA] text-[#1E6B38]";
    if (status === "Berjalan") return "bg-[#E0F2FE] text-[#0369A1]";
    return "bg-[#FEF3C7] text-[#B45309]";
  };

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
        {/* AI Advisor Card */}
        <section className="h-fit space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-4 lg:col-span-5 lg:p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-[#1E6B38]" />
            <h2 className="text-[13px] font-bold text-[#143D22]">
              Rekomendasi Agen AI GoTani
            </h2>
          </div>
          <p className="text-[12px] leading-[18px] text-[#24472E]">
            {aiRecommendationText}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={applyAiRecommendation}
              disabled={recommendationApplied}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold text-white transition-all active:scale-95 ${
                recommendationApplied
                  ? "bg-[#2E9E53]"
                  : "bg-[#1E6B38] hover:bg-[#143D22]"
              }`}
            >
              {recommendationApplied && <Check className="size-3.5" />}
              <span>
                {recommendationApplied
                  ? "Rekomendasi Diterapkan"
                  : "Terapkan Rekomendasi"}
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
              Agenda Tanggal {formatShortDayMonthId(selectedDate)} ({filtered.length})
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
                Tambahkan jadwal baru atau pilih tanggal lain di atas.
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
