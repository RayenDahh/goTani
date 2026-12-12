"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, Paperclip, Send, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

interface ExtraMessage {
  id: number;
  sender: "user" | "ai";
  text: string;
}

export default function AsistenPage() {
  const { showToast } = useToast();
  const [approved, setApproved] = useState(false);
  const [input, setInput] = useState("");
  const [extraMessages, setExtraMessages] = useState<ExtraMessage[]>([]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    setExtraMessages((prev) => [
      ...prev,
      { id: Date.now(), sender: "user", text: trimmed },
      {
        id: Date.now() + 1,
        sender: "ai",
        text: "Baik! Saya sudah mencatat perintahmu dan akan memeriksa prakiraan cuaca BMKG serta kondisi lahan terkait sebelum menyusun rekomendasi jadwal.",
      },
    ]);
    setInput("");
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 pb-16 lg:pb-6">
      <PageHeader
        title="Agen AI GoTani"
        subtitle="Agen Otonom Aktif"
        backHref="/beranda"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E6B38]">
            <span className="size-2 rounded-full bg-[#2E9E53]" />
            Aktif
          </span>
        }
      />

      {/* Chat Thread */}
      <div className="space-y-3.5">
        {/* User Message */}
        <div className="flex justify-end">
          <div className="max-w-[85%] rounded-[18px] rounded-br-[4px] bg-[#1E6B38] px-3.5 py-3 text-[12.5px] leading-[18px] text-white sm:max-w-md">
            Daun cabai Blok B mulai kuning, besok juga katanya hujan. Saya harus
            gimana?
          </div>
        </div>

        {/* Agentic Reasoning Card */}
        <section className="space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-4 text-[#1E6B38]" />
              <span className="text-[12px] font-semibold text-[#143D22]">
                Agen GoTani menjalankan 3 langkah
              </span>
            </div>
            <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
              1.8 dtk
            </span>
          </div>

          <div className="space-y-2">
            {[
              {
                title: "Cek Prakiraan Cuaca Lokal",
                desc: "Hujan ringan 80% besok pukul 13:00 WIB",
              },
              {
                title: "Analisis Riwayat Blok B",
                desc: "Gejala awal Bercak Daun (Cercospora)",
              },
              {
                title: "Susun Rencana & Jadwal Ulang",
                desc: "Majukan semprot fungisida ke pagi ini",
              },
            ].map((step) => (
              <div
                key={step.title}
                className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-2.5 py-2"
              >
                <span className="flex size-[22px] shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-white">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#162619]">
                    {step.title}
                  </p>
                  <p className="text-[11px] text-[#546658]">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Action Approval Card (Human-in-the-Loop) */}
        <section className="space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-3.5 sm:p-4">
          <h2 className="text-[13px] font-bold text-[#143D22]">
            Rencana Aksi Siap Dijalankan
          </h2>

          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[10px] font-bold text-white">
                1
              </span>
              <p className="text-[11.5px] leading-4 text-[#24472E]">
                Jadwalkan semprot fungisida mimba (5 ml/L) hari ini 07:30 WIB
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[10px] font-bold text-white">
                2
              </span>
              <p className="text-[11.5px] leading-4 text-[#24472E]">
                Tunda penyiraman besok otomatis saat hujan siang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setApproved(true);
                showToast("Rencana aksi disetujui & ditambahkan ke Jadwal!");
              }}
              disabled={approved}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-[14px] px-3.5 py-2.5 text-[12px] font-semibold text-white transition-colors ${
                approved
                  ? "bg-[#2E9E53]"
                  : "bg-[#1E6B38] hover:bg-[#143D22]"
              }`}
            >
              {approved && <Check className="size-3.5" />}
              <span>
                {approved ? "Disetujui & Dijadwalkan" : "Setujui & Jalankan"}
              </span>
            </button>
            <Link
              href="/jadwal/tambah"
              className="rounded-[14px] border border-[#C8E6D0] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#F6F8F4]"
            >
              Ubah
            </Link>
          </div>
        </section>

        {/* Additional Local Conversation Messages */}
        {extraMessages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.sender === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-[18px] px-3.5 py-2.5 text-[12.5px] leading-[18px] sm:max-w-md ${
                msg.sender === "user"
                  ? "rounded-br-[4px] bg-[#1E6B38] text-white"
                  : "rounded-bl-[4px] border border-[#E2E8DF] bg-white text-[#162619]"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}
      </div>

      {/* Floating Chat Input Bar */}
      <form
        onSubmit={handleSend}
        className="sticky bottom-24 z-20 mt-2 flex h-14 items-center gap-2.5 rounded-[28px] border border-[#E2E8DF] bg-white py-2 pl-3.5 pr-2 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:bottom-6"
      >
        <Link
          href="/scan"
          aria-label="Lampirkan foto tanaman"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#546658] hover:bg-[#F6F8F4] hover:text-[#1E6B38]"
        >
          <Paperclip className="size-[18px]" />
        </Link>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Beri perintah ke Agen AI..."
          className="flex-1 bg-transparent text-[12.5px] text-[#162619] outline-none placeholder:text-[#859689]"
        />
        <button
          type="submit"
          aria-label="Kirim pesan"
          className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-white transition-colors hover:bg-[#143D22]"
        >
          <Send className="size-4" />
        </button>
      </form>
    </div>
  );
}
