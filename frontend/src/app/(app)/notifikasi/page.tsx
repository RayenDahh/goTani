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
import { NotifItem, useGoTani } from "@/context/GoTaniContext";

type FilterType = "semua" | "peringatan" | "agen";

export default function NotifikasiPage() {
  const { showToast } = useToast();
  const { notifications, markNotifRead, markAllNotifsRead } = useGoTani();
  const [filter, setFilter] = useState<FilterType>("semua");

  const filtered = notifications.filter((item) =>
    filter === "semua" ? true : item.category === filter
  );

  const renderIcon = (type: NotifItem["iconType"]) => {
    if (type === "rain") return <CloudRain className="size-5" />;
    if (type === "alert") return <AlertTriangle className="size-5" />;
    if (type === "leaf") return <Leaf className="size-[18px]" />;
    return <Droplets className="size-[18px]" />;
  };

  const groups: ("Hari Ini" | "Kemarin")[] = ["Hari Ini", "Kemarin"];

  return (
    <div className="animate-fade-up mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="Notifikasi"
        backHref="/beranda"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              markAllNotifsRead();
              showToast("Semua notifikasi ditandai sudah dibaca", "info");
            }}
            className="text-[11.5px] font-semibold text-[#1E6B38] hover:underline"
          >
            Tandai Dibaca
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {[
          { key: "semua" as const, label: `Semua (${notifications.length})` },
          { key: "peringatan" as const, label: "Peringatan" },
          { key: "agen" as const, label: "Agen AI" },
        ].map((chip) => {
          const active = filter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilter(chip.key)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all active:scale-95 ${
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

      {filtered.length === 0 ? (
        <div className="rounded-[20px] border border-dashed border-[#C8E6D0] bg-white p-8 text-center">
          <p className="text-[13.5px] font-semibold text-[#162619]">
            Belum ada notifikasi pada kategori ini
          </p>
          <p className="mt-1 text-[11.5px] text-[#546658]">
            Peringatan cuaca BMKG, hasil scan penyakit, dan pengingat jadwal
            akan muncul otomatis di sini.
          </p>
        </div>
      ) : (
        groups.map((group) => {
          const groupItems = filtered.filter((i) => i.group === group);
          if (groupItems.length === 0) return null;

          return (
            <section key={group} className="space-y-2.5 pt-1">
              <h2 className="text-[13px] font-semibold text-[#546658]">{group}</h2>
              <div className="space-y-2.5">
                {groupItems.map((item) => {
                  const content = (
                    <div
                      onClick={() => markNotifRead(item.id)}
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
        })
      )}
    </div>
  );
}
