"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bug, Droplets, Leaf, ScanLine, Thermometer } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export default function AnalisisPage() {
  const { showToast } = useToast();
  const { lands, activeLandId, setActiveLandId, proactiveMode, setProactiveMode } =
    useGoTani();
  const [selectedDayIdx, setSelectedDayIdx] = useState(6);

  const land = lands.find((l) => l.id === activeLandId) ?? lands[0];
  const progressPct = Math.min(
    100,
    Math.round((land.dayCount / land.totalDays) * 100)
  );
  const daysLeft = Math.max(0, land.totalDays - land.dayCount);
  const avgScore = Math.round(
    land.weeklyTrend.reduce((a, b) => a + b, 0) / land.weeklyTrend.length
  );

  // Build SVG points dynamically from land.weeklyTrend (values 0..100 -> y 82..14)
  const points = land.weeklyTrend.map((val, idx) => {
    const x = 14 + idx * 52;
    const y = 84 - ((val - 30) / 70) * 68;
    return { x, y: Math.max(12, Math.min(82, y)), val };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} 88 L ${points[0].x} 88 Z`;
  const activePoint = points[selectedDayIdx] ?? points[6];

  return (
    <div className="animate-fade-up space-y-4">
      <PageHeader
        title={`${land.name} (${land.variety})`}
        subtitle={land.location}
        backHref="/beranda"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#1E6B38]">
            <span className="size-2 animate-pulse rounded-full bg-[#2E9E53]" />
            AI Aktif
          </span>
        }
      />

      {/* Interactive Land Switcher Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {lands.map((item) => {
          const active = item.id === land.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveLandId(item.id);
                setSelectedDayIdx(6);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all active:scale-95 ${
                active
                  ? "bg-[#1E6B38] text-white shadow-sm"
                  : "border border-[#E2E8DF] bg-white text-[#546658] hover:border-[#C8E6D0]"
              }`}
            >
              {item.name}
            </button>
          );
        })}
        <Link
          href="/scan"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1.5 text-[11.5px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
        >
          <ScanLine className="size-3.5" />
          <span>Scan Lahan Ini</span>
        </Link>
      </div>

      {/* Top Row: Field Summary + Proactive Agent Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="space-y-3 rounded-[20px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#162619]">
                {land.phase}
              </h2>
              <p className="text-[11px] text-[#546658]">
                Luas {land.area}, Analisis Foto &amp; Cuaca AI
              </p>
            </div>
            <div
              className={`flex flex-col items-center rounded-[14px] px-3 py-1.5 ${
                land.healthScore >= 85
                  ? "bg-[#E6F4EA] text-[#1E6B38]"
                  : "bg-[#FEF3C7] text-[#B45309]"
              }`}
            >
              <span className="text-[16px] font-bold leading-tight">
                {land.healthScore}%
              </span>
              <span className="text-[9px] font-semibold">
                {land.healthScore >= 85 ? "Sehat" : "Pantau"}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#546658]">
                Hari ke-{land.dayCount} dari {land.totalDays}
              </span>
              <span className="font-semibold text-[#1E6B38]">
                Panen ~{daysLeft} hari lagi
              </span>
            </div>
            <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#E8EEE5]">
              <div
                className="h-full rounded-full bg-[#2E9E53] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* AI Agent Proactive Mode Card */}
        <section className="flex items-center justify-between gap-3 rounded-[20px] bg-[#143D22] px-4 py-4 text-white lg:col-span-5 lg:px-5">
          <div className="space-y-0.5">
            <h2 className="text-[14px] font-semibold">Mode Agen AI Proaktif</h2>
            <p className="text-[11px] text-[#C8E6D0]">
              Otomatis sesuaikan jadwal saat cuaca berubah
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={proactiveMode}
            onClick={() => {
              const next = !proactiveMode;
              setProactiveMode(next);
              showToast(
                next
                  ? "Mode Agen AI Proaktif diaktifkan"
                  : "Mode Agen AI Proaktif dimatikan",
                "info"
              );
            }}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
              proactiveMode ? "bg-[#2E9E53]" : "bg-white/25"
            }`}
          >
            <span
              className={`inline-block size-5 transform rounded-full bg-white shadow transition-transform ${
                proactiveMode ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </section>
      </div>

      {/* Analisis Kondisi Lahan (AI) Metrics */}
      <section className="space-y-3">
        <h2 className="text-[14px] font-semibold text-[#162619]">
          Analisis Kondisi Lahan (AI)
        </h2>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 transition-all hover:border-[#C8E6D0]">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E0F2FE] text-[#0284C7]">
                <Droplets className="size-4" />
              </div>
              <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-semibold text-[#0369A1]">
                Optimal
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">
                {land.humidity}
              </p>
              <p className="text-[11px] text-[#546658]">Indeks Kelembapan</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 transition-all hover:border-[#C8E6D0]">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E6F4EA] text-[#1E6B38]">
                <Bug className="size-4" />
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  land.pestRisk === "Rendah"
                    ? "bg-[#E6F4EA] text-[#1E6B38]"
                    : "bg-[#FEF3C7] text-[#B45309]"
                }`}
              >
                {land.pestRisk === "Rendah" ? "Aman" : "Waspada"}
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">
                {land.pestRisk}
              </p>
              <p className="text-[11px] text-[#546658]">Risiko Hama AI</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 transition-all hover:border-[#C8E6D0]">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#FEF3C7] text-[#D97706]">
                <Thermometer className="size-4" />
              </div>
              <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                Normal
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">
                {land.temp}
              </p>
              <p className="text-[11px] text-[#546658]">Suhu Lokal (BMKG)</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 transition-all hover:border-[#C8E6D0]">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E6F4EA] text-[#1E6B38]">
                <Leaf className="size-4" />
              </div>
              <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                Sehat
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">
                {land.nutrition}
              </p>
              <p className="text-[11px] text-[#546658]">Nutrisi Daun (AI)</p>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 7-Day Trend Chart */}
      <section className="space-y-3 rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[13px] font-semibold text-[#162619]">
              Tren Kesehatan Lahan (7 Hari)
            </h2>
            <p className="text-[11px] text-[#859689]">
              Klik hari di bawah untuk melihat detail skor harian
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-bold text-[#1E6B38]">
              {DAYS[selectedDayIdx]}: {activePoint.val}%
            </span>
            <span className="text-[11px] font-semibold text-[#546658]">
              Rata-rata {avgScore}%
            </span>
          </div>
        </div>

        <div className="w-full">
          <svg
            viewBox="0 0 340 96"
            className="h-[110px] w-full overflow-visible lg:h-[145px]"
            role="img"
            aria-label="Grafik interaktif tren kesehatan lahan 7 hari terakhir"
          >
            <defs>
              <linearGradient id="gotaniArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2E9E53" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#2E9E53" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" y1="20" x2="340" y2="20" stroke="#E8EEE5" strokeDasharray="3 3" />
            <line x1="0" y1="50" x2="340" y2="50" stroke="#E8EEE5" strokeDasharray="3 3" />
            <line x1="0" y1="80" x2="340" y2="80" stroke="#E8EEE5" strokeDasharray="3 3" />

            {/* Vertical guide for selected day */}
            <line
              x1={activePoint.x}
              y1="10"
              x2={activePoint.x}
              y2="88"
              stroke="#C8E6D0"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />

            <path d={areaPath} fill="url(#gotaniArea)" />
            <path
              d={linePath}
              fill="none"
              stroke="#1E6B38"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((p, idx) => {
              const isSelected = idx === selectedDayIdx;
              return (
                <g
                  key={DAYS[idx]}
                  className="cursor-pointer"
                  onClick={() => setSelectedDayIdx(idx)}
                >
                  <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isSelected ? 5.5 : 3.5}
                    fill={isSelected ? "#2E9E53" : "#FFFFFF"}
                    stroke="#1E6B38"
                    strokeWidth={isSelected ? 2.5 : 2}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {DAYS.map((day, idx) => {
            const active = idx === selectedDayIdx;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDayIdx(idx)}
                className={`rounded-lg py-1 text-[10.5px] font-semibold transition-colors ${
                  active
                    ? "bg-[#E6F4EA] text-[#1E6B38]"
                    : "text-[#859689] hover:bg-[#F6F8F4] hover:text-[#162619]"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
