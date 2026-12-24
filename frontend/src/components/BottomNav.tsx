"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calendar, Home, ScanLine, ShieldCheck, User } from "lucide-react";
import { useGoTani } from "@/context/GoTaniContext";
import { getUiText } from "@/lib/i18n";

export function BottomNav() {
  const pathname = usePathname();
  const { language } = useGoTani();
  const t = getUiText(language).nav;

  const LEFT_ITEMS = [
    { href: "/beranda", label: t.shortHome, icon: Home },
    { href: "/lahan", label: t.shortLands, icon: ShieldCheck, matchPrefixes: ["/lahan", "/analisis"] },
  ];

  const RIGHT_ITEMS = [
    { href: "/jadwal", label: t.shortSchedule, icon: Calendar, matchPrefixes: ["/jadwal", "/asisten"] },
    { href: "/profil", label: t.shortProfile, icon: User, matchPrefixes: ["/profil", "/pengaturan", "/bantuan"] },
  ];

  const isActive = (href: string, matchPrefixes?: string[]) => {
    if (pathname === href) return true;
    if (matchPrefixes) {
      return matchPrefixes.some((p) => pathname.startsWith(p));
    }
    return pathname.startsWith(href + "/");
  };

  const scanActive = pathname.startsWith("/scan");

  return (
    <nav
      aria-label="Navigasi Utama"
      className="fixed inset-x-4 bottom-4 z-40 mx-auto flex h-16 max-w-[380px] items-center justify-between rounded-[28px] border border-[#E2E8DF] bg-white px-5 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:hidden"
    >
      {LEFT_ITEMS.map((item) => {
        const active = isActive(item.href, item.matchPrefixes);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-w-[48px] flex-col items-center gap-[3px] transition-colors"
          >
            <Icon
              className={`size-5 ${active ? "text-[#1E6B38]" : "text-[#859689]"}`}
              strokeWidth={active ? 2.2 : 1.8}
            />
            <span
              className={`text-[10px] leading-none ${
                active ? "font-semibold text-[#1E6B38]" : "font-medium text-[#859689]"
              }`}
            >
              {item.label}
            </span>
          </Link>
        );
      })}

      {/* Center FAB Scan AI */}
      <Link
        href="/scan"
        aria-label="Scan Penyakit AI"
        className={`flex size-[46px] items-center justify-center rounded-full shadow-[0px_4px_14px_0px_rgba(30,107,56,0.35)] transition-transform active:scale-95 ${
          scanActive
            ? "bg-[#143D22] ring-4 ring-[#E6F4EA]"
            : "bg-[#1E6B38] hover:bg-[#143D22]"
        }`}
      >
        <ScanLine className="size-[22px] text-white" strokeWidth={2.2} />
      </Link>

      {RIGHT_ITEMS.map((item) => {
        const active = isActive(item.href, item.matchPrefixes);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="flex min-w-[48px] flex-col items-center gap-[3px] transition-colors"
          >
            <Icon
              className={`size-5 ${active ? "text-[#1E6B38]" : "text-[#859689]"}`}
              strokeWidth={active ? 2.2 : 1.8}
            />
            <span
              className={`text-[10px] leading-none ${
                active ? "font-semibold text-[#1E6B38]" : "font-medium text-[#859689]"
              }`}
            >
              {item.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
