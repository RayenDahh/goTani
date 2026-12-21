"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, MapPin } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";

const COMMODITIES = ["Padi", "Cabai", "Ubi Jalar", "Bawang"];

export default function TambahLahanPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { addLand } = useGoTani();

  const [name, setName] = useState("Blok C - Ubi Jalar");
  const [commodity, setCommodity] = useState("Ubi Jalar");
  const [area, setArea] = useState("0.5 Ha");
  const [location, setLocation] = useState("Cigugur, Kab. Kuningan");
  const [startDate, setStartDate] = useState("12 Desember 2026");
  const [aiMonitoring, setAiMonitoring] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addLand({
      name: name.trim() || `Blok Baru - ${commodity}`,
      commodity,
      variety: commodity === "Padi" ? "Inpari 32" : commodity,
      area,
      location,
      aiMonitoring,
    });
    showToast(`Lahan "${name}" berhasil ditambahkan & dipantau Agen AI!`);
    router.push("/lahan");
  };

  return (
    <div className="animate-fade-up mx-auto max-w-xl">
      <PageHeader title="Tambah Lahan Baru" backHref="/lahan" />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-6"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="field-name"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Nama Blok Lahan
          </label>
          <input
            id="field-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-[12px] font-semibold text-[#162619]">
            Komoditas Utama
          </span>
          <div className="flex flex-wrap gap-1.5">
            {COMMODITIES.map((item) => {
              const active = commodity === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCommodity(item)}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all active:scale-95 ${
                    active
                      ? "bg-[#1E6B38] text-white"
                      : "border border-[#E2E8DF] bg-[#F6F8F4] text-[#546658] hover:border-[#C8E6D0]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="field-area"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Estimasi Luas Lahan
          </label>
          <input
            id="field-area"
            type="text"
            required
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="field-loc"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Kecamatan / Desa
          </label>
          <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#C8E6D0] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
            <div className="flex flex-1 items-center gap-2">
              <MapPin className="size-4 shrink-0 text-[#1E6B38]" />
              <input
                id="field-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
              />
            </div>
            <span className="shrink-0 rounded-full bg-[#E6F4EA] px-2 py-1 text-[10px] font-semibold text-[#1E6B38]">
              GPS Aktif
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="field-date"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Tanggal Mulai Tanam
          </label>
          <div className="flex items-center gap-2 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
            <Calendar className="size-4 shrink-0 text-[#1E6B38]" />
            <input
              id="field-date"
              type="text"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between py-1">
          <span className="text-[12.5px] font-semibold text-[#162619]">
            Aktifkan Pemantauan Agen AI
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={aiMonitoring}
            onClick={() => setAiMonitoring((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              aiMonitoring ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
            }`}
          >
            <span
              className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                aiMonitoring ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <button
          type="submit"
          className="w-full rounded-[16px] bg-[#1E6B38] py-3.5 text-[13px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-[0.98]"
        >
          Simpan Lahan Baru
        </button>
      </form>
    </div>
  );
}
