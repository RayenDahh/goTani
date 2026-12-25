"use client";

import React from "react";
import Link from "next/link";
import { CalendarCheck2, Leaf, Settings } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useGoTani, type UserPreferences } from "@/context/GoTaniContext";

export default function ProfilPage() {
  const { showToast } = useToast();
  const { farmer, lands, agentLogs, preferences, updatePreferences } =
    useGoTani();

  const toggleSetting = (
    label: string,
    key: keyof Pick<
      UserPreferences,
      "autoWeather" | "earlyPestAlert" | "sundaVoice"
    >
  ) => {
    const next = !preferences[key];
    updatePreferences({ [key]: next });
    showToast(`${label} ${next ? "diaktifkan" : "dinonaktifkan"}`, "info");
  };

  return (
    <div className="animate-fade-up space-y-5">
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

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <section
            className="space-y-3.5 rounded-[22px] p-4 text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] sm:p-5"
            style={{
              backgroundImage:
                "linear-gradient(146deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
            }}
          >
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#E6F4EA] text-[16px] font-bold text-[#143D22]">
                {farmer.initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-[16px] font-bold text-white">
                  {farmer.name}
                </h2>
                <p className="text-[11px] text-[#C8E6D0]">
                  {farmer.location} • {lands.length} Lahan Aktif
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Lahan Aktif</p>
                <p className="text-[12.5px] font-semibold text-white">
                  {lands.length} Blok
                </p>
              </div>
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Riwayat Scan</p>
                <p className="text-[12.5px] font-semibold text-white">
                  {farmer.scanCount} Foto
                </p>
              </div>
              <div className="rounded-[12px] bg-white/14 px-2.5 py-2">
                <p className="text-[10px] text-[#C8E6D0]">Aktivitas Tercatat</p>
                <p className="text-[12.5px] font-semibold text-white">
                  {agentLogs.length} Catatan
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2.5">
            <h2 className="text-[14px] font-semibold text-[#162619]">
              Izin Otonomi Agen AI
            </h2>

            <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
              {[
                {
                  key: "autoWeather" as const,
                  title: "Penyesuaian Jadwal Cuaca",
                  desc: "Ubah jadwal semprot saat prediksi hujan",
                  value: preferences.autoWeather,
                },
                {
                  key: "earlyPestAlert" as const,
                  title: "Peringatan Dini Hama AI",
                  desc: "Notifikasi risiko wabah dari data lokal",
                  value: preferences.earlyPestAlert,
                },
                {
                  key: "sundaVoice" as const,
                  title: "Perintah Suara Daerah",
                  desc: "Dukung suara bahasa Sunda (Kuningan)",
                  value: preferences.sundaVoice,
                },
              ].map((row) => (
                <div
                  key={row.key}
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
                    onClick={() => toggleSetting(row.title, row.key)}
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

        <div className="space-y-5 lg:col-span-5">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#162619]">
                Aktivitas &amp; Aksi Terbaru ({agentLogs.length})
              </h2>
              <Link
                href="/notifikasi"
                className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
              >
                Notifikasi
              </Link>
            </div>

            {agentLogs.length === 0 ? (
              <div className="rounded-[16px] border border-dashed border-[#C8E6D0] bg-white p-5 text-center">
                <p className="text-[12.5px] font-semibold text-[#162619]">
                  Belum ada catatan aktivitas
                </p>
                <p className="mt-1 text-[11px] text-[#546658]">
                  Riwayat aksi dari Scan AI, jadwal perawatan, dan Agen AI akan
                  tercatat otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {agentLogs.slice(0, 5).map((log, idx) => (
                  <div
                    key={log.id}
                    className="flex items-center gap-2.5 rounded-[16px] border border-[#E2E8DF] bg-white px-3 py-3"
                  >
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#E6F4EA] text-[#1E6B38]">
                      {idx % 2 === 0 ? (
                        <CalendarCheck2 className="size-[18px]" />
                      ) : (
                        <Leaf className="size-[18px]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-[#162619]">
                        {log.title}
                      </p>
                      <p className="text-[11px] text-[#546658]">{log.time}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${
                        log.status === "Ditolak"
                          ? "bg-[#FEF2F2] text-[#DC2626]"
                          : "bg-[#E6F4EA] text-[#1E6B38]"
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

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
