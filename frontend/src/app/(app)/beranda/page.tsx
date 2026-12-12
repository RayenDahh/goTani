"use client";

import React from "react";
import Link from "next/link";
import {
  Bell,
  Bot,
  Droplets,
  Leaf,
  MapPin,
  ScanLine,
  Sun,
} from "lucide-react";

export default function BerandaPage() {
  return (
    <div className="space-y-5">
      {/* Header Greeting */}
      <header className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1 text-[11px] font-medium text-[#1E6B38]">
            <MapPin className="size-3.5" />
            <span>Kab. Kuningan, Jawa Barat</span>
          </div>
          <h1 className="mt-0.5 text-[20px] font-bold text-[#162619] lg:text-[24px]">
            Halo, Asep
          </h1>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/asisten"
            className="hidden items-center gap-2 rounded-full border border-[#C8E6D0] bg-[#E6F4EA] px-3.5 py-2 text-[12px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc] sm:inline-flex"
          >
            <Bot className="size-4" />
            <span>Tanya Agen AI</span>
          </Link>
          <Link
            href="/notifikasi"
            aria-label="Notifikasi"
            className="relative flex size-10 items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-colors hover:border-[#C8E6D0]"
          >
            <Bell className="size-[18px]" />
            <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#DC2626]" />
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
                CUACA LAHAN SAAT INI
              </p>
              <div className="flex items-end gap-2">
                <span className="text-[28px] font-bold leading-none lg:text-[34px]">
                  24°C
                </span>
                <span className="pb-0.5 text-[13px] font-medium text-[#D8F3DF]">
                  Cerah Berawan
                </span>
              </div>
              <p className="pt-0.5 text-[11px] text-[#C8E6D0]">
                Ideal untuk penyemprotan pagi ini
              </p>
            </div>
            <div className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-white/15">
              <Sun className="size-7 text-[#FDE047]" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">Kelembapan</p>
              <p className="text-[13px] font-semibold text-white">68%</p>
            </div>
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">Peluang Hujan</p>
              <p className="text-[13px] font-semibold text-white">12%</p>
            </div>
            <div className="rounded-[12px] bg-white/12 px-2.5 py-2">
              <p className="text-[10px] text-[#C8E6D0]">Angin</p>
              <p className="text-[13px] font-semibold text-white">9 km/j</p>
            </div>
          </div>
        </section>

        {/* Right Stack on Desktop: AI Scan Banner + Quick Agent CTA */}
        <div className="flex flex-col justify-between gap-3 lg:col-span-5">
          <Link
            href="/scan"
            className="flex items-center gap-3 rounded-[20px] border border-[#C8E6D0] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#1E6B38] lg:flex-1 lg:p-5"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E6F4EA] text-[#1E6B38]">
              <ScanLine className="size-[22px]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-[#162619]">
                Deteksi Penyakit AI
              </p>
              <p className="text-[11px] text-[#546658]">
                Scan daun untuk diagnosis instan
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white">
              Scan
            </span>
          </Link>

          <Link
            href="/asisten"
            className="flex items-center gap-3 rounded-[20px] border border-[#E2E8DF] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0] lg:flex-1 lg:p-5"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E6F4EA] text-[#1E6B38]">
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
              Monitoring Lahan
            </h2>
            <Link
              href="/lahan"
              className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
            >
              Lihat Semua
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Blok A - Padi */}
            <Link
              href="/analisis"
              className="flex flex-col gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0]"
            >
              <span className="w-fit rounded-full bg-[#E6F4EA] px-2 py-1 text-[10px] font-semibold text-[#1E6B38]">
                Sehat 94%
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[#162619]">
                  Blok A - Padi
                </p>
                <p className="text-[11px] text-[#546658]">Ciherang, 1.2 Ha</p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#546658]">Indeks Tumbuh</span>
                  <span className="font-semibold text-[#162619]">71%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                  <div className="h-full w-[71%] rounded-full bg-[#2E9E53]" />
                </div>
              </div>
              <p className="text-[10px] font-medium text-[#859689]">
                Vegetatif (H-42)
              </p>
            </Link>

            {/* Blok B - Cabai */}
            <Link
              href="/analisis"
              className="flex flex-col gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0]"
            >
              <span className="w-fit rounded-full bg-[#FEF3C7] px-2 py-1 text-[10px] font-semibold text-[#B45309]">
                Perlu Siram
              </span>
              <div>
                <p className="text-[14px] font-semibold text-[#162619]">
                  Blok B - Cabai
                </p>
                <p className="text-[11px] text-[#546658]">Rawit Merah, 0.6 Ha</p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#546658]">Indeks Tumbuh</span>
                  <span className="font-semibold text-[#162619]">42%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                  <div className="h-full w-[42%] rounded-full bg-[#D97706]" />
                </div>
              </div>
              <p className="text-[10px] font-medium text-[#859689]">
                Berbunga (H-28)
              </p>
            </Link>
          </div>
        </section>

        {/* Tugas Hari Ini */}
        <section className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-[#162619]">
              Tugas Hari Ini
            </h2>
            <Link
              href="/jadwal"
              className="text-[12px] font-medium text-[#546658] hover:text-[#1E6B38]"
            >
              2 tersisa
            </Link>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/jadwal"
              className="flex items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-white p-3 transition-colors hover:border-[#C8E6D0]"
            >
              <div className="flex size-[38px] shrink-0 items-center justify-center rounded-[12px] bg-[#E0F2FE] text-[#0284C7]">
                <Droplets className="size-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#162619]">
                  Siram Lahan Blok B
                </p>
                <p className="truncate text-[11px] text-[#546658]">
                  10:00 WIB, Agen AI deteksi 3 hari kering
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#FEF3C7] px-2 py-1 text-[10px] font-semibold text-[#B45309]">
                Prioritas
              </span>
            </Link>

            <Link
              href="/jadwal"
              className="flex items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-white p-3 transition-colors hover:border-[#C8E6D0]"
            >
              <div className="flex size-[38px] shrink-0 items-center justify-center rounded-[12px] bg-[#E6F4EA] text-[#1E6B38]">
                <Leaf className="size-[18px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-[#162619]">
                  Pemupukan NPK Susulan
                </p>
                <p className="truncate text-[11px] text-[#546658]">
                  15:30 WIB, Blok A Padi Ciherang
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#E6F4EA] px-2 py-1 text-[10px] font-semibold text-[#1E6B38]">
                Terjadwal
              </span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
