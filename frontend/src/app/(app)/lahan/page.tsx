"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { useGoTani } from "@/context/GoTaniContext";

export default function LahanPage() {
  const { lands, setActiveLandId } = useGoTani();
  const [query, setQuery] = useState("");

  const filteredLands = lands.filter(
    (l) =>
      l.name.toLowerCase().includes(query.toLowerCase()) ||
      l.commodity.toLowerCase().includes(query.toLowerCase()) ||
      l.variety.toLowerCase().includes(query.toLowerCase())
  );

  const avgHealth = Math.round(
    lands.reduce((acc, l) => acc + l.healthScore, 0) / Math.max(1, lands.length)
  );
  const warningCount = lands.filter((l) => l.statusTone !== "healthy").length;

  return (
    <div className="animate-fade-up space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
          Lahan Saya
        </h1>
        <Link
          href="/lahan/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-95"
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
            {lands.length} Lahan Aktif
          </h2>
          <p className="text-[11px] text-[#C8E6D0] lg:text-[12px]">
            Agen AI memantau cuaca &amp; fase tanam otomatis
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:max-w-lg">
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Rata-rata Sehat</p>
            <p className="text-[12.5px] font-semibold text-white">
              {avgHealth}% Optimal
            </p>
          </div>
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Status Perhatian</p>
            <p className="text-[12.5px] font-semibold text-white">
              {warningCount > 0 ? `${warningCount} Blok Perlu Siram` : "Semua Aman"}
            </p>
          </div>
        </div>
      </section>

      {/* Search Bar */}
      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E2E8DF] bg-white px-3.5 py-2.5 focus-within:border-[#1E6B38]">
        <Search className="size-4 text-[#859689]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama blok atau komoditas (misal: Padi, Cabai)..."
          className="w-full bg-transparent text-[13px] text-[#162619] outline-none placeholder:text-[#859689]"
        />
      </div>

      {/* Field Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {filteredLands.map((field) => {
          const isWarning = field.statusTone === "warning";
          return (
            <Link
              key={field.id}
              href="/analisis"
              onClick={() => setActiveLandId(field.id)}
              className="flex flex-col gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:-translate-y-0.5 hover:border-[#1E6B38]/50 hover:shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-bold text-[#162619]">
                  {field.name} — {field.variety}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                    isWarning
                      ? "bg-[#FEF3C7] text-[#B45309]"
                      : "bg-[#E6F4EA] text-[#1E6B38]"
                  }`}
                >
                  {field.statusLabel}
                </span>
              </div>

              <p className="text-[11.5px] text-[#546658]">
                Luas {field.area} • {field.phase}
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="text-[#546658]">Indeks Tumbuh</span>
                  <span className="font-semibold text-[#162619]">
                    {field.growthIndex}%
                  </span>
                </div>
                <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isWarning ? "bg-[#D97706]" : "bg-[#2E9E53]"
                    }`}
                    style={{ width: `${field.growthIndex}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-0.5 text-[11px]">
                <span className="font-medium text-[#859689]">
                  {field.footerNote}
                </span>
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E6B38]">
                  Lihat Analisis
                  <ChevronRight className="size-3.5" />
                </span>
              </div>
            </Link>
          );
        })}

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
