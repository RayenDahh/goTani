"use client";

import React, { useState } from "react";
import { Bug, Droplets, Leaf, Thermometer } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export default function AnalisisPage() {
  const { showToast } = useToast();
  const [proactiveMode, setProactiveMode] = useState(true);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Blok A — Padi Ciherang"
        backHref="/beranda"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#1E6B38]">
            <span className="size-2 rounded-full bg-[#2E9E53]" />
            AI Aktif
          </span>
        }
      />

      {/* Top Row: Field Summary + Proactive Agent Card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="space-y-3 rounded-[20px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[#162619]">
                Fase Vegetatif Aktif
              </h2>
              <p className="text-[11px] text-[#546658]">
                Luas 1.2 Ha, Analisis Foto &amp; Cuaca AI
              </p>
            </div>
            <div className="flex flex-col items-center rounded-[14px] bg-[#E6F4EA] px-3 py-1.5 text-[#1E6B38]">
              <span className="text-[16px] font-bold leading-tight">94%</span>
              <span className="text-[9px] font-semibold">Sehat</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#546658]">
                Hari ke-42 dari 105
              </span>
              <span className="font-semibold text-[#1E6B38]">
                Panen ~63 hari lagi
              </span>
            </div>
            <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#E8EEE5]">
              <div className="h-full w-[44%] rounded-full bg-[#2E9E53]" />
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
          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E0F2FE] text-[#0284C7]">
                <Droplets className="size-4" />
              </div>
              <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[10px] font-semibold text-[#0369A1]">
                Optimal
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">71%</p>
              <p className="text-[11px] text-[#546658]">Indeks Kelembapan</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E6F4EA] text-[#1E6B38]">
                <Bug className="size-4" />
              </div>
              <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                Aman
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">Rendah</p>
              <p className="text-[11px] text-[#546658]">Risiko Hama AI</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#FEF3C7] text-[#D97706]">
                <Thermometer className="size-4" />
              </div>
              <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]">
                Normal
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">24.5°C</p>
              <p className="text-[11px] text-[#546658]">Suhu Lokal (BMKG)</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex size-8 items-center justify-center rounded-[10px] bg-[#E6F4EA] text-[#1E6B38]">
                <Leaf className="size-4" />
              </div>
              <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                Sehat
              </span>
            </div>
            <div>
              <p className="text-[20px] font-bold text-[#162619]">Optimal</p>
              <p className="text-[11px] text-[#546658]">Nutrisi Daun (AI)</p>
            </div>
          </div>
        </div>
      </section>

      {/* Moisture / Health Trend Chart */}
      <section className="space-y-3 rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-[#162619]">
            Tren Kesehatan Lahan (7 Hari)
          </h2>
          <span className="text-[11px] font-semibold text-[#1E6B38]">
            Rata-rata 69%
          </span>
        </div>

        <div className="w-full">
          <svg
            viewBox="0 0 340 96"
            className="h-[100px] w-full overflow-visible lg:h-[140px]"
            role="img"
            aria-label="Grafik tren kesehatan lahan 7 hari terakhir"
          >
            <defs>
              <linearGradient id="gotaniArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2E9E53" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#2E9E53" stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* Grid Lines */}
            <line x1="0" y1="20" x2="340" y2="20" stroke="#E8EEE5" strokeDasharray="3 3" />
            <line x1="0" y1="50" x2="340" y2="50" stroke="#E8EEE5" strokeDasharray="3 3" />
            <line x1="0" y1="80" x2="340" y2="80" stroke="#E8EEE5" strokeDasharray="3 3" />
            {/* Area */}
            <path
              d="M 10 60 C 50 56, 65 44, 115 48 C 165 52, 185 30, 230 34 C 275 38, 290 22, 330 24 L 330 88 L 10 88 Z"
              fill="url(#gotaniArea)"
            />
            {/* Line */}
            <path
              d="M 10 60 C 50 56, 65 44, 115 48 C 165 52, 185 30, 230 34 C 275 38, 290 22, 330 24"
              fill="none"
              stroke="#1E6B38"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            {/* Highlight Dots */}
            <circle cx="290" cy="26" r="4" fill="#FFFFFF" stroke="#1E6B38" strokeWidth="2.5" />
            <circle cx="330" cy="24" r="4.5" fill="#2E9E53" />
          </svg>
        </div>

        <div className="flex items-center justify-between text-[10px] font-medium text-[#859689]">
          {DAYS.map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
      </section>
    </div>
  );
}
