"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

const FAQS = [
  {
    q: "Bagaimana cara scan daun agar akurat?",
    a: "Arahkan kamera ke daun dengan cahaya cukup, aktifkan ikon petir (lampu kilat) saat mendung atau sore hari.",
  },
  {
    q: "Apakah GoTani butuh alat di sawah?",
    a: "Tidak perlu alat sensor tambahan. Cukup gunakan kamera HP untuk memindai daun dan pilih lokasi lahan agar cuaca BMKG terbaca otomatis.",
  },
  {
    q: "Bagaimana cara kerja Agen AI otomatis?",
    a: "Agen AI memantau prakiraan cuaca dan riwayat lahan, lalu menyusun rekomendasi jadwal perawatan yang selalu meminta persetujuanmu sebelum dijalankan.",
  },
];

export default function BantuanPage() {
  const { showToast } = useToast();
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Pusat Bantuan" backHref="/profil" />

      {/* Help Hero Banner */}
      <section className="space-y-1.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-4 sm:p-5">
        <h2 className="text-[15px] font-bold text-[#143D22]">
          Butuh Bantuan Menggunakan GoTani?
        </h2>
        <p className="text-[12px] leading-[17px] text-[#24472E]">
          Panduan singkat untuk petani Kab. Kuningan tanpa perlu alat tambahan.
        </p>
      </section>

      {/* FAQ Accordion */}
      <section className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Pertanyaan Umum
        </h2>

        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className={`rounded-[16px] border bg-white transition-all ${
                  isOpen
                    ? "border-[#C8E6D0] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]"
                    : "border-[#E2E8DF]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 p-3.5 text-left"
                >
                  <span className="text-[12.5px] font-semibold text-[#162619]">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="size-4 shrink-0 text-[#1E6B38]" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0 text-[#859689]" />
                  )}
                </button>
                {isOpen && (
                  <p className="px-3.5 pb-3.5 text-[11.5px] leading-[17px] text-[#546658]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Hubungi Bantuan */}
      <section className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Hubungi Bantuan
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Link
            href="/asisten"
            className="flex items-center justify-center rounded-[16px] bg-[#1E6B38] py-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#143D22]"
          >
            Tanya Agen AI GoTani
          </Link>
          <button
            type="button"
            onClick={() =>
              showToast("Menghubungkan ke WhatsApp Pendamping Tani Kuningan...", "info")
            }
            className="flex items-center justify-center rounded-[16px] border border-[#C8E6D0] bg-[#E6F4EA] py-3.5 text-[12.5px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
          >
            WhatsApp Pendamping Tani Kuningan
          </button>
        </div>
      </section>
    </div>
  );
}
