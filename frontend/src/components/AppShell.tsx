"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { useGoTani } from "@/context/GoTaniContext";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { apiMode } = useGoTani();
  const hideAuthenticatedChrome = pathname === "/bantuan" && apiMode !== "live";

  if (hideAuthenticatedChrome) {
    return (
      <div className="min-h-screen bg-[#F6F8F4] text-[#162619]">
        <main className="min-h-screen pb-12">
          <div className="mx-auto w-full max-w-4xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-10">
            {children}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F4] text-[#162619]">
      <Sidebar />
      <main className="min-h-screen pb-28 lg:pl-[264px] lg:pb-10">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 lg:px-8 lg:pt-8">
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
