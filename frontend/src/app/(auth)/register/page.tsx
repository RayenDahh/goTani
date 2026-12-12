"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

const COMMODITIES = ["Padi", "Cabai", "Ubi Jalar", "Bawang"];

export default function RegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [name, setName] = useState("Asep Saepullah");
  const [phone, setPhone] = useState("812-3456-7890");
  const [location, setLocation] = useState("Kab. Kuningan, Jawa Barat");
  const [selectedCommodities, setSelectedCommodities] = useState<string[]>([
    "Padi",
    "Cabai",
  ]);
  const [area, setArea] = useState("1.8 Hektar");

  const toggleCommodity = (item: string) => {
    setSelectedCommodities((prev) =>
      prev.includes(item)
        ? prev.length > 1
          ? prev.filter((c) => c !== item)
          : prev
        : [...prev, item]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast("Akun dibuat & Agen AI GoTani aktif!");
    router.push("/beranda");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8F4] px-5 py-6 lg:py-12">
      <div className="w-full max-w-[440px] space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Kembali"
            className="flex size-[38px] items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] transition-colors hover:border-[#C8E6D0]"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
          <span className="text-[15px] font-bold text-[#162619]">
            Daftar Akun
          </span>
          <Link
            href="/bantuan"
            className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
          >
            Bantuan
          </Link>
        </div>

        {/* Welcome Block */}
        <div className="space-y-1">
          <h1 className="text-[20px] font-bold text-[#162619]">
            Mulai Bertani Lebih Cerdas
          </h1>
          <p className="text-[12px] leading-[18px] text-[#546658]">
            Isi data singkat agar Agen AI memahami lokasi dan komoditas lahanmu.
          </p>
        </div>

        {/* Signup Form Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5"
        >
          <div className="space-y-1.5">
            <label
              htmlFor="reg-name"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Nama Lengkap
            </label>
            <input
              id="reg-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-phone"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Nomor HP / WhatsApp
            </label>
            <div className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <span className="rounded-[8px] bg-[#E6F4EA] px-2 py-0.5 text-[12px] font-semibold text-[#1E6B38]">
                +62
              </span>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-location"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Lokasi Lahan (Cuaca BMKG)
            </label>
            <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#C8E6D0] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <div className="flex flex-1 items-center gap-2">
                <MapPin className="size-4 shrink-0 text-[#1E6B38]" />
                <input
                  id="reg-location"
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
            <span className="block text-[12px] font-semibold text-[#162619]">
              Komoditas Utama
            </span>
            <div className="flex flex-wrap gap-1.5">
              {COMMODITIES.map((item) => {
                const active = selectedCommodities.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleCommodity(item)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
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
              htmlFor="reg-area"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Estimasi Luas Lahan
            </label>
            <input
              id="reg-area"
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            className="mt-1 w-full rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#143D22]"
          >
            Buat Akun &amp; Aktifkan Agen AI
          </button>
        </form>

        {/* Login Link */}
        <div className="flex items-center justify-center gap-1 text-[12px]">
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
  );
}
