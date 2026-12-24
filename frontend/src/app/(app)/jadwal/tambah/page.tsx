"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, ChevronDown } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";

const ACTIVITIES = ["Penyiraman", "Pemupukan", "Semprot Hama", "Panen"];
const DAY_OPTIONS = [
  { num: "11", label: "Hari Ini (Rab, 11 Des)" },
  { num: "12", label: "Besok (Kam, 12 Des)" },
  { num: "13", label: "Jumat, 13 Des" },
  { num: "14", label: "Sabtu, 14 Des" },
];

export default function TambahJadwalPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { lands, addSchedule } = useGoTani();

  const [activity, setActivity] = useState("Pemupukan");
  const [land, setLand] = useState(lands[0]?.name ?? "Blok A - Padi");
  const [dayNum, setDayNum] = useState("11");
  const [time, setTime] = useState("07:30");
  const [notes, setNotes] = useState("Pupuk NPK susulan fase vegetatif");
  const [autoReschedule, setAutoReschedule] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addSchedule({
      dayNum,
      time,
      title: `${activity} — ${notes.slice(0, 32)}`,
      subtitle: `${land}${autoReschedule ? " • Auto-Cuaca AI Aktif" : ""}`,
      landName: land,
      activityType: activity,
      status: "Terjadwal",
      accent: activity === "Penyiraman" ? "#0284C7" : "#D97706",
    });
    showToast(`Jadwal ${activity} untuk ${land} berhasil disimpan!`);
    router.push("/jadwal");
  };

  return (
    <div className="animate-fade-up mx-auto max-w-xl">
      <PageHeader title="Tambah Jadwal" backHref="/jadwal" />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-6"
      >
        <div className="space-y-1.5">
          <span className="block text-[12px] font-semibold text-[#162619]">
            Jenis Aktivitas
          </span>
          <div className="flex flex-wrap gap-1.5">
            {ACTIVITIES.map((item) => {
              const active = activity === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActivity(item)}
                  className={`rounded-full px-3.5 py-1.5 text-[11.5px] font-semibold transition-all active:scale-95 ${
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
            htmlFor="sched-land"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Pilih Lahan
          </label>
          <div className="relative">
            <select
              id="sched-land"
              value={land}
              onChange={(e) => setLand(e.target.value)}
              className="w-full appearance-none rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 pr-9 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
            >
              {lands.map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name} ({l.variety})
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#546658]" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="sched-day"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Tanggal
            </label>
            <div className="relative">
              <select
                id="sched-day"
                value={dayNum}
                onChange={(e) => setDayNum(e.target.value)}
                className="w-full appearance-none rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 pr-9 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
              >
                {DAY_OPTIONS.map((d) => (
                  <option key={d.num} value={d.num}>
                    {d.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#546658]" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sched-time"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Jam (WIB)
            </label>
            <div className="flex items-center gap-2 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <Calendar className="size-4 shrink-0 text-[#1E6B38]" />
              <input
                id="sched-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sched-notes"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Catatan Perawatan
          </label>
          <input
            id="sched-notes"
            type="text"
            required
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
          />
        </div>

        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <p className="text-[12.5px] font-semibold text-[#162619]">
              Sesuaikan Otomatis jika Hujan
            </p>
            <p className="text-[11px] text-[#546658]">
              Agen AI atur ulang jadwal secara proaktif
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoReschedule}
            onClick={() => setAutoReschedule((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              autoReschedule ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
            }`}
          >
            <span
              className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                autoReschedule ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <button
          type="submit"
          className="w-full rounded-[16px] bg-[#1E6B38] py-3.5 text-[13px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-[0.98]"
        >
          Simpan ke Jadwal
        </button>
      </form>
    </div>
  );
}
