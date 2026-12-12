"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

const SLIDES = [
  {
    title: "Kelola Lahan & Deteksi Penyakit Lebih Cerdas",
    desc: "Analisis foto daun, prediksi cuaca lokal, dan biarkan Agen AI menyusun jadwal perawatan lahan secara otomatis.",
    pills: ["Scan AI 96%", "AI Agentic", "Jadwal Pintar"],
  },
  {
    title: "Pantau Cuaca BMKG & Kondisi Lahan Harian",
    desc: "Dapatkan peringatan dini hujan, kelembapan tinggi, dan waktu ideal penyemprotan langsung untuk wilayah lahanmu.",
    pills: ["Cuaca BMKG", "Multi-Lahan", "Peringatan Dini"],
  },
  {
    title: "Kendali Penuh di Tangan Petani",
    desc: "Agen AI membantu merencanakan tindakan dan jadwal, namun setiap keputusan penting tetap menunggu persetujuanmu.",
    pills: ["Human-in-the-Loop", "Tanpa Ribet", "Gratis"],
  },
];

export default function OnboardingPage() {
  const [slideIndex, setSlideIndex] = useState(0);
  const current = SLIDES[slideIndex];

  return (
    <div className="flex min-h-screen flex-col bg-[#143D22] lg:flex-row">
      {/* Hero Botanical Panel */}
      <div className="relative flex min-h-[48vh] flex-1 flex-col justify-between overflow-hidden bg-[#143D22] lg:min-h-screen">
        {/* Background Photo */}
        <img
          src="/assets/onboarding-hero.jpg"
          alt="Sawah terasering Kabupaten Kuningan, Jawa Barat"
          className="absolute inset-0 size-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(180deg, rgba(10,36,20,0.62) 0%, rgba(10,36,20,0.08) 32%, rgba(10,36,20,0.12) 72%, rgba(10,36,20,0.72) 100%)",
          }}
        />

        {/* Top Bar Overlay */}
        <div className="relative z-10 flex items-center justify-between px-5 pt-6 lg:px-10 lg:pt-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1.5 pl-2.5 pr-3.5 backdrop-blur-md">
            <BrandLogo variant="light" size="sm" />
          </div>
          <Link
            href="/beranda"
            className="rounded-full px-3 py-1.5 text-[13px] font-medium text-[#D8F3DF] transition-colors hover:bg-white/10 hover:text-white"
          >
            Lewati
          </Link>
        </div>

        {/* Hero Status Pill */}
        <div className="relative z-10 flex justify-center px-5 pb-10 lg:justify-start lg:px-10 lg:pb-12">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#6EE79A]/45 bg-[#0E2918]/75 px-3.5 py-2 backdrop-blur-md">
            <span className="size-2 rounded-full bg-[#2E9E53] ring-4 ring-[#2E9E53]/30" />
            <span className="text-[11px] font-semibold text-white">
              Agen AI, Cuaca Lokal &amp; Diagnosis Foto
            </span>
          </div>
        </div>
      </div>

      {/* Onboarding Sheet / Desktop Right Panel */}
      <div className="relative z-20 -mt-7 flex flex-col justify-between rounded-t-[32px] bg-white px-6 pb-9 pt-6 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:mt-0 lg:w-[480px] lg:justify-center lg:rounded-none lg:px-12 lg:py-14 xl:w-[540px]">
        <div className="mx-auto w-full max-w-md space-y-4">
          {/* Pagination Dots */}
          <div className="flex items-center gap-1.5">
            {SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === slideIndex
                    ? "w-7 bg-[#1E6B38]"
                    : "w-1.5 bg-[#D4DFD5] hover:bg-[#A7C4AE]"
                }`}
              />
            ))}
          </div>

          <h1 className="text-[23px] font-bold leading-[30px] text-[#162619] lg:text-[28px] lg:leading-[36px]">
            {current.title}
          </h1>

          <p className="text-[13px] leading-[20px] text-[#546658] lg:text-[14px]">
            {current.desc}
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap gap-2 pt-1">
            {current.pills.map((pill) => (
              <span
                key={pill}
                className="rounded-full bg-[#E6F4EA] px-3 py-1.5 text-[11px] font-semibold text-[#1E6B38]"
              >
                {pill}
              </span>
            ))}
          </div>

          {/* Action Group */}
          <div className="flex flex-col gap-3 pt-4">
            <Link
              href="/register"
              className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-[#1E6B38] px-5 py-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#143D22]"
            >
              <span>Mulai Sekarang</span>
              <ArrowRight className="size-[18px]" />
            </Link>

            <Link
              href="/beranda"
              className="flex w-full items-center justify-center rounded-[16px] border border-[#C8E6D0] bg-[#E6F4EA]/60 px-5 py-3 text-[13px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#E6F4EA]"
            >
              Masuk Langsung ke Beranda Demo
            </Link>

            <div className="flex items-center justify-center gap-1 pt-1 text-[12px]">
              <span className="text-[#546658]">Sudah punya akun?</span>
              <Link
                href="/login"
                className="font-semibold text-[#1E6B38] hover:underline"
              >
                Masuk
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
