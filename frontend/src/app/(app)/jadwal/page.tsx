"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

const DAYS_STRIP = [
  { day: "Sen", num: "09" },
  { day: "Sel", num: "10" },
  { day: "Rab", num: "11" },
  { day: "Kam", num: "12" },
  { day: "Jum", num: "13" },
  { day: "Sab", num: "14" },
];

type AgendaStatus = "Selesai" | "Berjalan" | "Terjadwal";

interface AgendaItem {
  id: string;
  time: string;
  title: string;
  subtitle: string;
  status: AgendaStatus;
  accent: string;
}

const INITIAL_AGENDA: AgendaItem[] = [
  {
    id: "1",
    time: "07:30",
    title: "Semprot Fungisida Nabati",
    subtitle: "Blok B - Cabai Rawit Merah",
    status: "Selesai",
    accent: "#2E9E53",
  },
  {
    id: "2",
    time: "10:00",
    title: "Penyiraman Pagi (Disarankan)",
    subtitle: "Blok B, Prediksi AI: 3 hari tanpa hujan",
    status: "Berjalan",
    accent: "#0284C7",
  },
  {
    id: "3",
    time: "15:30",
    title: "Pemupukan NPK Susulan",
    subtitle: "Blok A - Padi Ciherang",
    status: "Terjadwal",
    accent: "#D97706",
  },
];

export default function JadwalPage() {
  const { showToast } = useToast();
  const [selectedDay, setSelectedDay] = useState("11");
  const [agenda, setAgenda] = useState<AgendaItem[]>(INITIAL_AGENDA);
  const [recommendationApplied, setRecommendationApplied] = useState(false);

  const toggleStatus = (id: string) => {
    setAgenda((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextStatus: AgendaStatus =
          item.status === "Selesai" ? "Terjadwal" : "Selesai";
        showToast(
          nextStatus === "Selesai"
            ? `"${item.title}" ditandai selesai!`
            : `"${item.title}" dikembalikan ke Terjadwal`,
          "info"
        );
        return { ...item, status: nextStatus };
      })
    );
  };

  const applyAiRecommendation = () => {
    setRecommendationApplied(true);
    showToast("Rekomendasi Agen AI diterapkan ke jadwal pagi ini!");
  };

  const statusBadgeClass = (status: AgendaStatus) => {
    if (status === "Selesai") return "bg-[#E6F4EA] text-[#1E6B38]";
    if (status === "Berjalan") return "bg-[#E0F2FE] text-[#0369A1]";
    return "bg-[#FEF3C7] text-[#B45309]";
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
            Jadwal Perawatan
          </h1>
          <p className="text-[11px] text-[#546658] lg:text-[12px]">
            Desember 2026, 2 Lahan Aktif
          </p>
        </div>
        <Link
          href="/jadwal/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#143D22]"
        >
          + Tambah
        </Link>
      </header>

      {/* Date Strip */}
      <div className="grid grid-cols-6 gap-2 sm:gap-3">
        {DAYS_STRIP.map((item) => {
          const active = selectedDay === item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => setSelectedDay(item.num)}
              className={`flex flex-col items-center gap-1 rounded-[16px] border py-2.5 transition-all ${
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
                {item.day}
              </span>
              <span className="text-[14px] font-bold">{item.num}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Grid (Responsive 2-col on Desktop) */}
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
            Hujan ringan diprediksi besok pukul 13:00. Jadwal semprot fungisida
            Blok B sebaiknya dilakukan pagi ini pukul 07:30 agar terserap
            optimal.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={applyAiRecommendation}
              disabled={recommendationApplied}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[11px] font-semibold text-white transition-colors ${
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
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#162619]">
              Agenda Hari Ini
            </h2>
            <span className="text-[12px] font-medium text-[#546658]">
              {agenda.length} Aktivitas
            </span>
          </div>

          <div className="space-y-2.5">
            {agenda.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleStatus(item.id)}
                className="flex w-full items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-white py-3 pl-3 pr-3.5 text-left transition-all hover:border-[#C8E6D0]"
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
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
