"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";

const FAQS = [
  {
    q: "Bagaimana cara scan daun agar akurat?",
    a: "Arahkan kamera ke daun dengan cahaya cukup, aktifkan ikon petir (lampu kilat) saat mendung atau sore hari, atau unggah foto jelas dari galeri HP.",
  },
  {
    q: "Apakah GoTani butuh alat di sawah?",
    a: "Tidak perlu alat sensor tambahan. Cukup gunakan kamera HP untuk memindai daun dan pilih lokasi lahan agar cuaca BMKG terbaca otomatis.",
  },
  {
    q: "Bagaimana cara kerja Agen AI otomatis?",
    a: "Agen AI memantau prakiraan cuaca dan riwayat lahan, lalu menyusun rekomendasi jadwal perawatan yang selalu meminta persetujuanmu (human-in-the-loop) sebelum dijalankan.",
  },
  {
    q: "Bagaimana cara menambah blok lahan baru?",
    a: "Buka menu Lahan Saya lalu tekan tombol '+ Tambah'. Masukkan nama blok, komoditas, luas, dan lokasi untuk mulai dipantau Agen AI.",
  },
];

export default function BantuanPage() {
  const { showToast } = useToast();
  const { apiMode } = useGoTani();
  const isLoggedIn = apiMode === "live";
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [search, setSearch] = useState("");

  const filteredFaqs = FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="Pusat Bantuan"
        backHref={isLoggedIn ? "/profil" : "/login"}
      />

      <section className="space-y-1.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-4 sm:p-5">
        <h2 className="text-[15px] font-bold text-[#143D22]">
          Butuh Bantuan Menggunakan GoTani?
        </h2>
        <p className="text-[12px] leading-[17px] text-[#24472E]">
          Panduan singkat untuk petani Kab. Kuningan tanpa perlu alat tambahan.
        </p>
      </section>

      {/* Live Search */}
      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E2E8DF] bg-white px-3.5 py-2.5 focus-within:border-[#1E6B38]">
        <Search className="size-4 text-[#859689]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari topik bantuan (misal: scan, cuaca, jadwal)..."
          className="w-full bg-transparent text-[13px] text-[#162619] outline-none placeholder:text-[#859689]"
        />
      </div>

      {/* FAQ Accordion */}
      <section className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Pertanyaan Umum ({filteredFaqs.length})
        </h2>

        <div className="space-y-2.5">
          {filteredFaqs.map((item, idx) => {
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
                  <p className="animate-fade-up px-3.5 pb-3.5 text-[11.5px] leading-[17px] text-[#546658]">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Hubungi Bantuan
        </h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Link
            href={isLoggedIn ? "/asisten" : "/login"}
            className="flex items-center justify-center rounded-[16px] bg-[#1E6B38] py-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#143D22]"
          >
            {isLoggedIn ? "Tanya Agen AI GoTani" : "Masuk untuk Tanya Agen AI"}
          </Link>
          <button
            type="button"
            onClick={() =>
              showToast(
                "Menghubungkan ke WhatsApp Pendamping Tani Kuningan...",
                "info"
              )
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
