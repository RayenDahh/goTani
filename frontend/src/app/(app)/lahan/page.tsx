"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

const FIELDS = [
  {
    id: "blok-a",
    name: "Blok A - Padi Ciherang",
    badge: "Sehat 94%",
    badgeClass: "bg-[#E6F4EA] text-[#1E6B38]",
    meta: "Luas 1.2 Ha, Fase Vegetatif (H-42)",
    growth: 71,
    barColor: "bg-[#2E9E53]",
    footer: "Panen ~63 hari lagi",
  },
  {
    id: "blok-b",
    name: "Blok B - Cabai Rawit Merah",
    badge: "Perlu Siram",
    badgeClass: "bg-[#FEF3C7] text-[#B45309]",
    meta: "Luas 0.6 Ha, Fase Berbunga (H-28)",
    growth: 42,
    barColor: "bg-[#D97706]",
    footer: "Agen AI: Bercak daun tahap awal",
  },
];

export default function LahanPage() {
  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between">
        <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
          Lahan Saya
        </h1>
        <Link
          href="/lahan/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#143D22]"
        >
          + Tambah
        </Link>
      </header>

      {/* Fields Summary Hero */}
      <section
        className="space-y-3 rounded-[22px] p-4 text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] sm:p-5"
        style={{
          backgroundImage:
            "linear-gradient(149deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
        }}
      >
        <div>
          <h2 className="text-[16px] font-bold text-white lg:text-[18px]">
            2 Lahan Aktif (Total 1.8 Ha)
          </h2>
          <p className="text-[11px] text-[#C8E6D0] lg:text-[12px]">
            Agen AI memantau cuaca &amp; fase tanam otomatis
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:max-w-lg">
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Rata-rata Sehat</p>
            <p className="text-[12.5px] font-semibold text-white">
              86% Optimal
            </p>
          </div>
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Status Perhatian</p>
            <p className="text-[12.5px] font-semibold text-white">
              1 Blok Perlu Siram
            </p>
          </div>
        </div>
      </section>

      {/* Field Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {FIELDS.map((field) => (
          <Link
            key={field.id}
            href="/analisis"
            className="flex flex-col gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-bold text-[#162619]">
                {field.name}
              </h3>
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${field.badgeClass}`}
              >
                {field.badge}
              </span>
            </div>

            <p className="text-[11.5px] text-[#546658]">{field.meta}</p>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[#546658]">Indeks Tumbuh</span>
                <span className="font-semibold text-[#162619]">
                  {field.growth}%
                </span>
              </div>
              <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                <div
                  className={`h-full rounded-full ${field.barColor}`}
                  style={{ width: `${field.growth}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5 text-[11px]">
              <span className="font-medium text-[#859689]">{field.footer}</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E6B38]">
                Lihat Analisis
                <ChevronRight className="size-3.5" />
              </span>
            </div>
          </Link>
        ))}

        {/* Add New Field Card */}
        <Link
          href="/lahan/tambah"
          className="flex flex-col items-center justify-center gap-1 rounded-[18px] border-[1.5px] border-dashed border-[#C8E6D0] bg-[#E6F4EA]/70 px-4 py-6 text-center transition-colors hover:bg-[#E6F4EA] md:col-span-2"
        >
          <span className="text-[13px] font-semibold text-[#1E6B38]">
            + Tambah Blok Lahan Baru
          </span>
          <span className="text-[11px] text-[#546658]">
            Pantau lahan baru cukup dengan foto &amp; lokasi
          </span>
        </Link>
      </div>
    </div>
  );
}
