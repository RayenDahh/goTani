"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  Bot,
  Calendar,
  HelpCircle,
  Home,
  ScanLine,
  Settings,
  Sprout,
  User,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useGoTani } from "@/context/GoTaniContext";
import { getUiText } from "@/lib/i18n";

export function Sidebar() {
  const pathname = usePathname();
  const { farmer, language, unreadCount } = useGoTani();
  const t = getUiText(language).nav;

  const MAIN_NAV = [
    { href: "/beranda", label: t.home, icon: Home },
    { href: "/scan", label: t.scan, icon: ScanLine },
    { href: "/analisis", label: t.analysis, icon: Activity },
    { href: "/jadwal", label: t.schedule, icon: Calendar },
    { href: "/asisten", label: t.assistant, icon: Bot },
    { href: "/lahan", label: t.lands, icon: Sprout },
  ];

  const SECONDARY_NAV = [
    {
      href: "/notifikasi",
      label: t.notifications,
      icon: Bell,
      badge: unreadCount > 0 ? String(unreadCount) : undefined,
    },
    { href: "/profil", label: t.profile, icon: User },
    { href: "/pengaturan", label: t.settings, icon: Settings },
    { href: "/bantuan", label: t.help, icon: HelpCircle },
  ];

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-[#E2E8DF] bg-white lg:flex">
      <div className="flex h-[76px] items-center border-b border-[#E2E8DF] px-6">
        <Link href="/beranda" className="focus:outline-none">
          <BrandLogo variant="dark" size="md" showSubtitle />
        </Link>
      </div>

      <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 py-5">
        <div className="space-y-6">
          <div>
            <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-[#859689] uppercase">
              {t.mainMenu}
            </p>
            <nav className="space-y-1">
              {MAIN_NAV.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
                      active
                        ? "bg-[#E6F4EA] text-[#1E6B38]"
                        : "text-[#546658] hover:bg-[#F6F8F4] hover:text-[#162619]"
                    }`}
                  >
                    <Icon
                      className={`size-[18px] ${
                        active ? "text-[#1E6B38]" : "text-[#859689]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="mb-2 px-3 text-[10px] font-semibold tracking-wider text-[#859689] uppercase">
              {t.accountMore}
            </p>
            <nav className="space-y-1">
              {SECONDARY_NAV.map((item) => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between rounded-[14px] px-3 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
                      active
                        ? "bg-[#E6F4EA] text-[#1E6B38]"
                        : "text-[#546658] hover:bg-[#F6F8F4] hover:text-[#162619]"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`size-[18px] ${
                          active ? "text-[#1E6B38]" : "text-[#859689]"
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <Link
          href="/profil"
          className="mt-6 flex items-center gap-3 rounded-2xl border border-[#E2E8DF] bg-[#F6F8F4] p-3 transition-all hover:border-[#C8E6D0] hover:shadow-sm"
        >
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[13px] font-bold text-white">
            {farmer.initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-bold text-[#162619]">
              {farmer.name}
            </p>
            <p className="truncate text-[11px] text-[#546658]">
              {farmer.location}
            </p>
          </div>
        </Link>
      </div>
    </aside>
  );
}
