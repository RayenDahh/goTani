"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Leaf,
  Loader2,
  LocateFixed,
  MapPin,
  ScanLine,
  Sun,
} from "lucide-react";
import {
  getKuninganKecamatanList,
  type KecamatanKuninganItemApi,
} from "@/api";
import { useGoTani } from "@/context/GoTaniContext";
import { useToast } from "@/components/ToastProvider";
import { getJakartaTodayIso } from "@/lib/date";
import { getUiText } from "@/lib/i18n";

function classifyWeatherIcon(kondisi: string): "thunder" | "rain" | "cloudy" | "partly" | "sun" {
  const lower = kondisi.toLowerCase();
  if (lower.includes("petir")) return "thunder";
  if (lower.includes("hujan")) return "rain";
  if (lower.includes("cerah berawan")) return "partly";
  if (lower.includes("berawan") || lower.includes("kabut") || lower.includes("udara")) return "cloudy";
  return "sun";
}

function formatForecastDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function formatShortName(rawName?: string | null): string {
  const parts = (rawName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Farmer";
  if (/^(pak|bu|bapak|ibu)$/i.test(parts[0]) && parts[1]) {
    return parts[1];
  }
  return parts[0];
}

export default function BerandaPage() {
  const {
    farmer,
    language,
    lands,
    schedules,
    unreadCount,
    gpsStatus,
    dashboardWeather,
    dashboardForecast,
    selectWeatherRegion,
    detectLocationWeather,
    setActiveLandId,
    toggleScheduleStatus,
  } = useGoTani();
  const t = getUiText(language).beranda;
  const { showToast } = useToast();
  const [showForecast, setShowForecast] = useState(false);
  const [kecamatanList, setKecamatanList] = useState<KecamatanKuninganItemApi[]>([]);
  const [selectedAdm4, setSelectedAdm4] = useState("32.08.09.1002");

  useEffect(() => {
    let active = true;
    getKuninganKecamatanList()
      .then((list) => {
        if (active && list.length > 0) {
          setKecamatanList(list);
        }
      })
      .catch(() => {
        // Backend offline; keep default
      });
    return () => {
      active = false;
    };
  }, []);

  const todayIso = getJakartaTodayIso();
  const todayDayNum = todayIso.slice(8, 10);
  const todayTasks = schedules.filter((s) =>
    s.tanggal ? s.tanggal === todayIso : s.dayNum === todayDayNum
  );
  const remainingCount = todayTasks.filter((s) => s.status !== "Selesai").length;

  const weatherTemp = dashboardWeather
    ? `${Math.round(dashboardWeather.suhu_celcius)}°C`
    : "—";
  const weatherCond = dashboardWeather?.kondisi ?? "Memuat BMKG...";
  const weatherHeroIcon = dashboardWeather
    ? classifyWeatherIcon(weatherCond)
    : "partly";
  const weatherLocation = dashboardWeather?.lokasi
    ? `${dashboardWeather.lokasi}, Jawa Barat`
    : farmer.location;
  const weatherAdvice =
    dashboardWeather?.peringatan_ai ??
    (dashboardWeather
      ? "Data prakiraan cuaca langsung dari BMKG untuk wilayah lahan Anda"
      : "Menghubungkan ke layanan prakiraan cuaca BMKG Kab. Kuningan...");
  const weatherHumidity = dashboardWeather
    ? `${dashboardWeather.kelembapan_persen}%`
    : "—";
  const weatherRain = dashboardWeather
    ? dashboardWeather.curah_hujan_mm != null
      ? `${dashboardWeather.curah_hujan_mm} mm`
      : "—"
    : "—";

  const forecastList = dashboardForecast.slice(0, 3).map((item) => ({
    day: formatForecastDate(item.tanggal),
    cond: item.kondisi,
    temp: `${Math.round(item.suhu_min_celcius)}°–${Math.round(item.suhu_max_celcius)}°C`,
    rain: item.curah_hujan_mm != null ? `${item.curah_hujan_mm} mm` : "—",
    icon: classifyWeatherIcon(item.kondisi),
  }));

  return (
    <div className="animate-fade-up space-y-5">
      {/* Header Greeting */}
      <header className="flex items-center justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#1E6B38]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" />
              <span>{farmer.location}</span>
            </span>
            {kecamatanList.length > 0 && (
              <select
                aria-label="Pilih Kecamatan Kabupaten Kuningan"
                value={selectedAdm4}
                onChange={async (e) => {
                  const adm4 = e.target.value;
                  setSelectedAdm4(adm4);
                  const found = kecamatanList.find((k) => k.kode_adm4 === adm4);
                  if (found) {
                    const label = `Kec. ${found.nama}, Kab. Kuningan`;
                    await selectWeatherRegion(adm4, label);
                    showToast(`Cuaca BMKG diperbarui: ${label}`, "success");
                  }
                }}
                className="rounded-full border border-[#C8E6D0] bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#1E6B38] outline-none focus:border-[#1E6B38]"
              >
                {kecamatanList.map((kec) => (
                  <option key={kec.kode} value={kec.kode_adm4}>
                    Kec. {kec.nama}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={gpsStatus === "loading"}
              onClick={async () => {
                const res = await detectLocationWeather();
                if (res.ok && res.nearest) {
                  setSelectedAdm4(res.nearest.kode_adm4);
                }
                showToast(res.message, res.ok ? "success" : "info");
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#C8E6D0] bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc] disabled:opacity-60"
            >
              {gpsStatus === "loading" ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <LocateFixed className="size-3" />
              )}
              <span>{gpsStatus === "loading" ? "Mendeteksi..." : "Lokasi Saya"}</span>
            </button>
          </div>
          <h1 className="mt-0.5 text-[20px] font-bold text-[#162619] lg:text-[24px]">
            {t.hello}, {formatShortName(farmer.name || farmer.shortName)}
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/asisten"
            className="hidden items-center gap-2 rounded-full border border-[#C8E6D0] bg-[#E6F4EA] px-3.5 py-2 text-[12px] font-semibold text-[#1E6B38] transition-all hover:bg-[#d7eedc] active:scale-95 sm:inline-flex"
          >
            <Bot className="size-4" />
            <span>{t.askAi}</span>
          </Link>
          <Link
            href="/notifikasi"
            aria-label="Notifikasi"
            className="relative flex size-10 items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0] active:scale-95"
          >
            <Bell className="size-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-[#DC2626] text-[9px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* Top Grid: Weather Hero + AI Scan Banner */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Hero Weather Card */}
        <section
          className="flex flex-col justify-between gap-3.5 rounded-[24px] p-[18px] text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] lg:col-span-7 lg:p-6"
          style={{
            backgroundImage:
              "linear-gradient(142deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[10px] font-semibold tracking-wider text-[#A7E0B8] uppercase">
                {t.weatherTitle}{dashboardWeather ? " • LIVE BMKG" : ""}
              </p>
              <p className="text-[11px] font-medium text-[#D8F3DF]">
                {weatherLocation}
              </p>
              <div className="flex items-end gap-2">
                <span className="text-[28px] font-bold leading-none lg:text-[34px]">
                  {weatherTemp}
                </span>
                <span className="pb-0.5 text-[13px] font-medium text-[#D8F3DF]">
                  {weatherCond}
                </span>
              </div>
              <p className="pt-0.5 text-[11px] text-[#C8E6D0]">
                {weatherAdvice}
              </p>
            </div>
            <div className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-white/15">
              {weatherHeroIcon === "thunder" ? (
                <CloudLightning className="size-7 text-[#FDE047]" />
              ) : weatherHeroIcon === "rain" ? (
                <CloudRain className="size-7 text-[#7DD3FC]" />
              ) : weatherHeroIcon === "cloudy" ? (
                <Cloud className="size-7 text-[#E2E8F0]" />
              ) : weatherHeroIcon === "partly" ? (
                <CloudSun className="size-7 text-[#FDE047]" />
              ) : (
                <Sun className="size-7 text-[#FDE047]" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">{t.humidity}</p>
              <p className="text-[13px] font-semibold text-white">
                {weatherHumidity}
              </p>
            </div>
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">
                {dashboardWeather ? t.rainfall : t.rainChance}
              </p>
              <p className="text-[13px] font-semibold text-white">
                {weatherRain}
              </p>
            </div>
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">{t.source}</p>
              <p className="text-[13px] font-semibold text-white">
                {dashboardWeather?.sumber ?? "BMKG"}
              </p>
            </div>
          </div>

          {/* Expandable 3-day Forecast */}
          <div className="border-t border-white/15 pt-2">
            <button
              type="button"
              onClick={() => setShowForecast((prev) => !prev)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-[#D8F3DF] transition-colors hover:text-white"
            >
              <span>{t.forecast3d}</span>
              {showForecast ? (
                <ChevronUp className="size-4" />
              ) : (
                <ChevronDown className="size-4" />
              )}
            </button>

            {showForecast && (
              forecastList.length > 0 ? (
                <div className="animate-fade-up mt-2.5 grid grid-cols-3 gap-2">
                  {forecastList.map((f) => (
                    <div
                      key={f.day}
                      className="rounded-[12px] bg-black/15 px-2.5 py-2 text-[10.5px]"
                    >
                      <p className="font-semibold text-white">{f.day}</p>
                      <div className="my-1 flex items-center gap-1 text-[#D8F3DF]">
                        {f.icon === "thunder" ? (
                          <CloudLightning className="size-3.5 text-[#FDE047]" />
                        ) : f.icon === "rain" ? (
                          <CloudRain className="size-3.5 text-[#7DD3FC]" />
                        ) : f.icon === "cloudy" ? (
                          <Cloud className="size-3.5 text-[#E2E8F0]" />
                        ) : f.icon === "partly" ? (
                          <CloudSun className="size-3.5 text-[#FDE047]" />
                        ) : (
                          <Sun className="size-3.5 text-[#FDE047]" />
                        )}
                        <span className="truncate">{f.cond}</span>
                      </div>
                      <p className="font-medium text-[#A7E0B8]">
                        {f.temp} • Hujan {f.rain}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2.5 text-[11px] text-[#C8E6D0]">
                  Prakiraan BMKG mendatang sedang dimuat atau belum tersedia.
                </p>
              )
            )}
          </div>
        </section>

        {/* Right Stack on Desktop: AI Scan Banner + Quick Agent CTA */}
        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <Link
            href="/scan"
            className="group flex items-center gap-3 rounded-[20px] border border-[#C8E6D0] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#1E6B38] hover:shadow-md active:scale-[0.99] lg:flex-1 lg:p-5"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E6F4EA] text-[#1E6B38] transition-transform group-hover:scale-105">
              <ScanLine className="size-[22px]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#162619]">
                Deteksi Penyakit AI
              </p>
              <p className="text-[11px] text-[#546658]">
                Upload atau scan daun untuk diagnosis instan
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors group-hover:bg-[#143D22]">
              Scan
            </span>
          </Link>

          <Link
            href="/asisten"
            className="group flex items-center gap-3 rounded-[20px] border border-[#E2E8DF] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#1E6B38] hover:shadow-md active:scale-[0.99] lg:flex-1 lg:p-5"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E6F4EA] text-[#1E6B38] transition-transform group-hover:scale-105">
              <Bot className="size-[22px]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#162619]">
                Agen AI GoTani
              </p>
              <p className="text-[11px] text-[#546658]">
                Konsultasi PHT &amp; susun jadwal otomatis
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#E6F4EA] px-3 py-1.5 text-[11px] font-semibold text-[#1E6B38]">
              Chat
            </span>
          </Link>
        </div>
      </div>

      {/* Bottom Grid: Monitoring Lahan + Tugas Hari Ini */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monitoring Lahan */}
        <section className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#162619]">
              Monitoring Lahan ({lands.length})
            </h2>
            <Link
              href="/lahan"
              className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
            >
              Lihat Semua
            </Link>
          </div>

          {lands.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-[#C8E6D0] bg-white p-6 text-center">
              <p className="text-[13px] font-semibold text-[#162619]">
                Belum ada lahan terdaftar
              </p>
              <p className="text-[11.5px] text-[#546658]">
                Tambahkan lahan padi Anda untuk memantau fase tanam, cuaca BMKG,
                dan diagnosa penyakit AI.
              </p>
              <Link
                href="/lahan/tambah"
                className="mt-1 rounded-full bg-[#1E6B38] px-4 py-2 text-[11.5px] font-semibold text-white hover:bg-[#143D22]"
              >
                + Tambah Lahan Pertama
              </Link>
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-3">
            {lands.slice(0, 4).map((land) => {
              const isDanger = land.statusTone === "danger";
              const isWarning = land.statusTone === "warning";
              return (
                <Link
                  key={land.id}
                  href="/analisis"
                  onClick={() => setActiveLandId(land.id)}
                  className="flex flex-col gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#1E6B38]/50 hover:shadow-md active:scale-[0.98]"
                >
                  <span
                    className={`w-fit rounded-full px-2 py-1 text-[10px] font-semibold ${
                      isDanger
                        ? "bg-[#FEE2E2] text-[#DC2626]"
                        : isWarning
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : "bg-[#E6F4EA] text-[#1E6B38]"
                    }`}
                  >
                    {land.statusLabel}
                  </span>
                  <div>
                    <p className="truncate text-[14px] font-semibold text-[#162619]">
                      {land.name}
                    </p>
                    <p className="truncate text-[11px] text-[#546658]">
                      {land.variety}, {land.area}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-[#546658]">Indeks Tumbuh</span>
                      <span className="font-semibold text-[#162619]">
                        {land.growthIndex}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isDanger
                            ? "bg-[#DC2626]"
                            : isWarning
                              ? "bg-[#D97706]"
                              : "bg-[#2E9E53]"
                        }`}
                        style={{ width: `${land.growthIndex}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-[10px] font-medium text-[#859689]">
                    {land.phase}
                  </p>
                </Link>
              );
            })}
          </div>
          )}
        </section>

        {/* Tugas Hari Ini (Interactive Quick Check) */}
        <section className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#162619]">
              Tugas Hari Ini
            </h2>
            <Link
              href="/jadwal"
              className="text-[12px] font-medium text-[#546658] hover:text-[#1E6B38]"
            >
              {remainingCount > 0 ? `${remainingCount} tersisa` : "Semua selesai!"}
            </Link>
          </div>

          {todayTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-[#C8E6D0] bg-white p-6 text-center">
              <p className="text-[13px] font-semibold text-[#162619]">
                Belum ada jadwal tugas hari ini
              </p>
              <p className="text-[11.5px] text-[#546658]">
                Buat jadwal perawatan baru atau minta Agen AI menyusunnya.
              </p>
              <Link
                href="/jadwal/tambah"
                className="mt-1 rounded-full bg-[#E6F4EA] px-4 py-1.5 text-[11.5px] font-semibold text-[#1E6B38] hover:bg-[#d7eedc]"
              >
                + Tambah Jadwal
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {todayTasks.map((task) => {
                  const isDone = task.status === "Selesai";
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => {
                        const next = toggleScheduleStatus(task.id);
                        showToast(
                          next === "Selesai"
                            ? `"${task.title}" selesai dikerjakan!`
                            : `"${task.title}" dibuka kembali`,
                          next === "Selesai" ? "success" : "info"
                        );
                      }}
                      className={`flex w-full items-center gap-3 rounded-[16px] border bg-white p-3 text-left transition-all hover:border-[#C8E6D0] active:scale-[0.99] ${
                        isDone ? "border-[#E2E8DF] opacity-75" : "border-[#E2E8DF]"
                      }`}
                    >
                      <div
                        className={`flex size-[38px] shrink-0 items-center justify-center rounded-[12px] transition-colors ${
                          isDone
                            ? "bg-[#1E6B38] text-white"
                            : task.activityType === "Penyiraman"
                            ? "bg-[#E0F2FE] text-[#0284C7]"
                            : "bg-[#E6F4EA] text-[#1E6B38]"
                        }`}
                      >
                        {isDone ? (
                          <Check className="size-[18px]" strokeWidth={2.5} />
                        ) : task.activityType === "Penyiraman" ? (
                          <Droplets className="size-[18px]" />
                        ) : (
                          <Leaf className="size-[18px]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-[13px] font-semibold ${
                            isDone
                              ? "text-[#546658] line-through"
                              : "text-[#162619]"
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="truncate text-[11px] text-[#546658]">
                          {task.subtitle}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          isDone
                            ? "bg-[#E6F4EA] text-[#1E6B38]"
                            : task.status === "Berjalan"
                            ? "bg-[#FEF3C7] text-[#B45309]"
                            : "bg-[#E6F4EA] text-[#1E6B38]"
                        }`}
                      >
                        {isDone
                          ? "Selesai"
                          : task.status === "Berjalan"
                          ? "Prioritas"
                          : "Terjadwal"}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#859689]">
                Tips: Klik kartu tugas di atas untuk menandai selesai secara langsung.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
