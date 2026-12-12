"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  CloudRain,
  Droplets,
  Leaf,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";

type FilterType = "semua" | "peringatan" | "agen";

interface NotifItem {
  id: string;
  group: "Hari Ini" | "Kemarin";
  category: "peringatan" | "agen";
  title: string;
  desc: string;
  time: string;
  unread: boolean;
  ctaLabel?: string;
  ctaHref?: string;
  iconBg: string;
  iconColor: string;
  iconType: "rain" | "alert" | "leaf" | "water";
}

const INITIAL_NOTIFS: NotifItem[] = [
  {
    id: "n1",
    group: "Hari Ini",
    category: "peringatan",
    title: "Peringatan Hujan Besok Siang",
    desc: "BMKG memprediksi hujan 80% besok pukul 13:00 WIB. Agen AI menyarankan semprot maju pagi ini.",
    time: "10 menit lalu",
    unread: true,
    ctaLabel: "Lihat Rencana Agen AI",
    ctaHref: "/asisten",
    iconBg: "bg-[#FEF3C7]",
    iconColor: "text-[#D97706]",
    iconType: "rain",
  },
  {
    id: "n2",
    group: "Hari Ini",
    category: "peringatan",
    title: "Risiko Bercak Daun Blok B",
    desc: "Hasil scan terakhir mendeteksi infeksi awal Cercospora pada Cabai Rawit Merah.",
    time: "1 jam lalu",
    unread: true,
    ctaLabel: "Buka Hasil Scan",
    ctaHref: "/scan",
    iconBg: "bg-[#FEE2E2]",
    iconColor: "text-[#DC2626]",
    iconType: "alert",
  },
  {
    id: "n3",
    group: "Kemarin",
    category: "agen",
    title: "Jadwal Pemupukan NPK Diperbarui",
    desc: "Agen AI GoTani menyesuaikan jadwal susulan Blok A.",
    time: "Kemarin, 16:20 WIB",
    unread: false,
    ctaHref: "/jadwal",
    iconBg: "bg-[#E6F4EA]",
    iconColor: "text-[#1E6B38]",
    iconType: "leaf",
  },
  {
    id: "n4",
    group: "Kemarin",
    category: "agen",
    title: "Prediksi 3 Hari Tanpa Hujan",
    desc: "Disarankan penyiraman pagi di Blok B agar kelembapan terjaga.",
    time: "Kemarin, 08:00 WIB",
    unread: false,
    ctaHref: "/jadwal",
    iconBg: "bg-[#E0F2FE]",
    iconColor: "text-[#0284C7]",
    iconType: "water",
  },
];

export default function NotifikasiPage() {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<FilterType>("semua");
  const [items, setItems] = useState<NotifItem[]>(INITIAL_NOTIFS);

  const filtered = items.filter((item) =>
    filter === "semua" ? true : item.category === filter
  );

  const markAllRead = () => {
    setItems((prev) => prev.map((n) => ({ ...n, unread: false })));
    showToast("Semua notifikasi ditandai sudah dibaca", "info");
  };

  const renderIcon = (type: NotifItem["iconType"]) => {
    if (type === "rain") return <CloudRain className="size-5" />;
    if (type === "alert") return <AlertTriangle className="size-5" />;
    if (type === "leaf") return <Leaf className="size-[18px]" />;
    return <Droplets className="size-[18px]" />;
  };

  const groups: ("Hari Ini" | "Kemarin")[] = ["Hari Ini", "Kemarin"];

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="Notifikasi"
        backHref="/beranda"
        rightSlot={
          <button
            type="button"
            onClick={markAllRead}
            className="text-[11.5px] font-semibold text-[#1E6B38] hover:underline"
          >
            Tandai Dibaca
          </button>
        }
      />

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "semua" as const, label: `Semua (${items.length})` },
          { key: "peringatan" as const, label: "Peringatan" },
          { key: "agen" as const, label: "Agen AI" },
        ].map((chip) => {
          const active = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                active
                  ? "bg-[#1E6B38] text-white"
                  : "border border-[#E2E8DF] bg-white text-[#546658] hover:border-[#C8E6D0]"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Grouped Notifications */}
      {groups.map((group) => {
        const groupItems = filtered.filter((i) => i.group === group);
        if (groupItems.length === 0) return null;

        return (
          <section key={group} className="space-y-2.5 pt-1">
            <h2 className="text-[13px] font-semibold text-[#546658]">{group}</h2>
            <div className="space-y-2.5">
              {groupItems.map((item) => {
                const content = (
                  <div
                    className={`flex flex-col gap-2.5 rounded-[18px] border bg-white p-3.5 transition-all hover:border-[#1E6B38]/40 ${
                      item.unread
                        ? "border-[#C8E6D0] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]"
                        : "border-[#E2E8DF]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex size-[38px] shrink-0 items-center justify-center rounded-[12px] ${item.iconBg} ${item.iconColor}`}
                      >
                        {renderIcon(item.iconType)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[13px] font-bold text-[#162619]">
                            {item.title}
                          </h3>
                          {item.unread && (
                            <span className="size-2 shrink-0 rounded-full bg-[#2E9E53]" />
                          )}
                        </div>
                        <p className="text-[11.5px] leading-4 text-[#546658]">
                          {item.desc}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="text-[#859689]">{item.time}</span>
                      {item.ctaLabel && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#1E6B38]">
                          {item.ctaLabel}
                          <ChevronRight className="size-3.5" />
                        </span>
                      )}
                    </div>
                  </div>
                );

                return item.ctaHref ? (
                  <Link key={item.id} href={item.ctaHref} className="block">
                    {content}
                  </Link>
                ) : (
                  <div key={item.id}>{content}</div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
