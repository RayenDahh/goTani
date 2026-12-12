"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

export default function PengaturanPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [rainAlert, setRainAlert] = useState(true);
  const [dataSaver, setDataSaver] = useState(true);
  const [voiceReply, setVoiceReply] = useState(true);

  const handleToggle = (
    name: string,
    current: boolean,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    const next = !current;
    setter(next);
    showToast(`${name} ${next ? "aktif" : "nonaktif"}`, "info");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Pengaturan" backHref="/profil" />

      {/* Akun & Wilayah */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Akun &amp; Wilayah
        </h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          {[
            {
              title: "Edit Profil Petani",
              sub: "Pak Asep, Kab. Kuningan",
              action: () => showToast("Profil Pak Asep siap diperbarui", "info"),
            },
            {
              title: "Bahasa Aplikasi",
              sub: "Indonesia & Sunda",
              action: () =>
                showToast("Bahasa aktif: Indonesia & Sunda (Kuningan)", "info"),
            },
            {
              title: "Lokasi Cuaca Lokal",
              sub: "Kab. Kuningan (BMKG)",
              action: () =>
                showToast("Lokasi cuaca disinkronkan ke Kab. Kuningan", "info"),
            },
          ].map((row) => (
            <button
              key={row.title}
              type="button"
              onClick={row.action}
              className="flex w-full items-center justify-between py-3 text-left transition-colors hover:text-[#1E6B38]"
            >
              <div>
                <p className="text-[12.5px] font-semibold text-[#162619]">
                  {row.title}
                </p>
                <p className="text-[11px] text-[#546658]">{row.sub}</p>
              </div>
              <ChevronRight className="size-4 text-[#859689]" />
            </button>
          ))}
        </div>
      </section>

      {/* Preferensi Agen AI */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          Preferensi Agen AI
        </h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          {[
            {
              title: "Notifikasi Peringatan Hujan",
              sub: "Kirim peringatan sebelum jadwal semprot",
              val: rainAlert,
              setter: setRainAlert,
            },
            {
              title: "Mode Hemat Data Kebun",
              sub: "Kompres foto scan saat sinyal lemah",
              val: dataSaver,
              setter: setDataSaver,
            },
            {
              title: "Suara Balasan Agen AI",
              sub: "Bacakan saran dengan suara Sunda",
              val: voiceReply,
              setter: setVoiceReply,
            },
          ].map((pref) => (
            <div
              key={pref.title}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-[12.5px] font-semibold text-[#162619]">
                  {pref.title}
                </p>
                <p className="text-[11px] text-[#546658]">{pref.sub}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pref.val}
                onClick={() => handleToggle(pref.title, pref.val, pref.setter)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  pref.val ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
                }`}
              >
                <span
                  className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                    pref.val ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Lainnya */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">Lainnya</h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          <Link
            href="/bantuan"
            className="flex items-center justify-between py-3 transition-colors hover:text-[#1E6B38]"
          >
            <span className="text-[12.5px] font-semibold text-[#162619]">
              Pusat Bantuan &amp; Panduan
            </span>
            <ChevronRight className="size-4 text-[#859689]" />
          </Link>
          <div className="flex items-center justify-between py-3">
            <span className="text-[12.5px] font-semibold text-[#162619]">
              Versi Aplikasi
            </span>
            <span className="text-[11.5px] font-medium text-[#546658]">
              GoTani v1.0
            </span>
          </div>
        </div>
      </section>

      {/* Logout Button */}
      <button
        type="button"
        onClick={() => {
          showToast("Kamu telah keluar dari akun.", "info");
          router.push("/login");
        }}
        className="w-full rounded-[16px] bg-[#FEE2E2] py-3.5 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#fecaca]"
      >
        Keluar Akun
      </button>
    </div>
  );
}
