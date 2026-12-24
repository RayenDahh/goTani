import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";
import { GoTaniProvider } from "@/context/GoTaniContext";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GoTani — Asisten Digital Smart Farming AI",
  description:
    "Asisten digital berbasis AI Agentic untuk petani: deteksi penyakit daun, pemantauan cuaca lokal, dan jadwal perawatan lahan otomatis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="font-sans bg-[#F6F8F4] text-[#162619] antialiased selection:bg-[#E6F4EA] selection:text-[#143D22]">
        <GoTaniProvider>
          <ToastProvider>{children}</ToastProvider>
        </GoTaniProvider>
      </body>
    </html>
  );
}
