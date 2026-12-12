import React from "react";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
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
