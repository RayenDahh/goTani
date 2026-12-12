"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CalendarCheck2, Leaf, Settings } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export default function ProfilPage() {
  const { showToast } = useToast();
  const [autoWeather, setAutoWeather] = useState(true);
  const [earlyPestAlert, setEarlyPestAlert] = useState(true);
  const [sundaVoice, setSundaVoice] = useState(true);

  const toggleSetting = (
    label: string,
    current: boolean,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    const next = !current;
    setter(next);
    showToast(`${label} ${next ? "diaktifkan" : "dinonaktifkan"}`, "info");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between">
        <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
          Profil &amp; Agen AI
        </h1>
        <Link
          href="/pengaturan"
          aria-label="Pengaturan Aplikasi"
          className="flex size-[38px] items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] transition-colors hover:border-[#C8E6D0]"
        >
          <Settings className="size-[18px]" />
        </Link>
      </header>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Hero Profile Card + Autonomy */}
        <div className="space-y-5 lg:col-span-7">
          {/* Farmer Profile Hero Card */}
          <section
            className="space-y-3.5 rounded-[22px] p-4 text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] sm:p-5"
            style={{
              backgroundImage:
                "linear-gradient(146deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
            }}
          >
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#E6F4EA] text-[16px] font-bold text-[#143D22]">
                PA
              </div>
              <div className="min-w-0">
                <h2 className="text-[16px] font-bold text-white">Pak Asep</h2>
                <p className="text-[11px] text-[#C8E6D0]">
                  Kab. Kuningan, Jawa Barat • 2 Lahan Aktif
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Total Luas</p>
                <p className="text-[12.5px] font-semibold text-white">1.8 Ha</p>
              </div>
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Scan Bulan Ini</p>
                <p className="text-[12.5px] font-semibold text-white">
                  12 Foto
                </p>
              </div>
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Aksi Agen AI</p>
                <p className="text-[12.5px] font-semibold text-white">
                  14 Selesai
                </p>
              </div>
            </div>
          </section>

          {/* Izin Otonomi Agen AI */}
          <section className="space-y-2.5">
            <h2 className="text-[14px] font-semibold text-[#162619]">
              Izin Otonomi Agen AI
            </h2>

            <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
              {[
                {
                  title: "Penyesuaian Jadwal Cuaca",
                  desc: "Ubah jadwal semprot saat prediksi hujan",
                  value: autoWeather,
                  setter: setAutoWeather,
                },
                {
                  title: "Peringatan Dini Hama AI",
                  desc: "Notifikasi risiko wabah dari data lokal",
                  value: earlyPestAlert,
                  setter: setEarlyPestAlert,
                },
                {
                  title: "Perintah Suara Daerah",
                  desc: "Dukung suara bahasa Sunda (Kuningan)",
                  value: sundaVoice,
                  setter: setSundaVoice,
                },
              ].map((row) => (
                <div
                  key={row.title}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-semibold text-[#162619]">
                      {row.title}
                    </p>
                    <p className="text-[11px] text-[#546658]">{row.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.value}
                    onClick={() =>
                      toggleSetting(row.title, row.value, row.setter)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      row.value ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
                    }`}
                  >
                    <span
                      className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                        row.value ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column: Aksi Agen Terbaru + Quick Account Links */}
        <div className="space-y-5 lg:col-span-5">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#162619]">
                Aksi Agen Terbaru
              </h2>
              <Link
                href="/notifikasi"
                className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
              >
                Semua
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 rounded-[16px] border border-[#E2E8DF] bg-white px-3 py-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#E6F4EA] text-[#1E6B38]">
                  <CalendarCheck2 className="size-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[#162619]">
                    Jadwal Semprot Blok B Dimajukan
                  </p>
                  <p className="text-[11px] text-[#546658]">
                    Hari ini, 07:10 WIB
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#E6F4EA] px-2 py-1 text-[10px] font-semibold text-[#1E6B38]">
                  Selesai
                </span>
              </div>

              <div className="flex items-center gap-2.5 rounded-[16px] border border-[#E2E8DF] bg-white px-3 py-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#E6F4EA] text-[#1E6B38]">
                  <Leaf className="size-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12.5px] font-semibold text-[#162619]">
                    Rekomendasi Dosis Pupuk NPK
                  </p>
                  <p className="text-[11px] text-[#546658]">
                    Kemarin, 16:20 WIB
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#E6F4EA] px-2 py-1 text-[10px] font-semibold text-[#1E6B38]">
                  Disetujui
                </span>
              </div>
            </div>
          </section>

          {/* Quick Links */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href="/bantuan"
              className="flex items-center justify-center rounded-[14px] border border-[#E2E8DF] bg-white py-3 text-[12.5px] font-semibold text-[#162619] transition-colors hover:border-[#C8E6D0]"
            >
              Pusat Bantuan
            </Link>
            <Link
              href="/pengaturan"
              className="flex items-center justify-center rounded-[14px] border border-[#C8E6D0] bg-[#E6F4EA] py-3 text-[12.5px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
            >
              Pengaturan
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
