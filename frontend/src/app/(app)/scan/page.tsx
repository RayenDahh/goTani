"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, Zap, ZapOff } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

export default function ScanPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [flashOn, setFlashOn] = useState(false);

  const handleSaveSchedule = () => {
    showToast("Rekomendasi penanganan ditambahkan ke Jadwal Perawatan!");
    router.push("/jadwal");
  };

  return (
    <div className="-mx-4 -mt-5 overflow-hidden bg-[#0E2316] sm:-mx-6 lg:mx-0 lg:mt-0 lg:grid lg:min-h-[calc(100vh-8rem)] lg:grid-cols-12 lg:rounded-[28px] lg:shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)]">
      {/* Camera Viewfinder */}
      <div
        className={`relative flex min-h-[420px] flex-col justify-between overflow-hidden px-5 pb-8 pt-5 transition-all lg:col-span-6 lg:min-h-full lg:p-6 ${
          flashOn
            ? "bg-gradient-to-b from-[#173B24] via-[#27633E] to-[#13331F]"
            : "bg-gradient-to-b from-[#0E2417] via-[#1B432A] to-[#102919]"
        }`}
      >
        {/* Background Leaf Photo (soft blend) */}
        <img
          src="/assets/scan-leaf-sample.jpg"
          alt="Pratinjau kamera daun tanaman"
          className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${
            flashOn ? "opacity-55 brightness-125" : "opacity-35"
          }`}
        />
        {flashOn && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-radial from-[#FEF9C3]/25 via-transparent to-transparent"
          />
        )}

        {/* Top Camera Nav */}
        <div className="relative z-10 flex items-center justify-between">
          <Link
            href="/beranda"
            aria-label="Kembali ke Beranda"
            className="flex size-[38px] items-center justify-center rounded-full bg-white/16 text-white backdrop-blur-md transition-colors hover:bg-white/25"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
          <div className="text-center">
            <h1 className="text-[15px] font-semibold text-white">
              Scan Penyakit
            </h1>
            {flashOn && (
              <span className="inline-block rounded-full bg-[#FEF3C7]/20 px-2 py-0.5 text-[10px] font-semibold text-[#FDE047]">
                Flash Aktif
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setFlashOn((prev) => !prev);
              showToast(
                !flashOn ? "Flash kamera diaktifkan" : "Flash kamera dimatikan",
                "info"
              );
            }}
            aria-label={flashOn ? "Matikan Flash" : "Aktifkan Flash"}
            className={`flex size-[38px] items-center justify-center rounded-full backdrop-blur-md transition-colors ${
              flashOn
                ? "bg-[#FDE047] text-[#143D22]"
                : "bg-white/16 text-white hover:bg-white/25"
            }`}
          >
            {flashOn ? (
              <Zap className="size-[18px] fill-current" />
            ) : (
              <ZapOff className="size-[18px]" />
            )}
          </button>
        </div>

        {/* AI Leaf Scanner Reticle */}
        <div className="relative z-10 my-6 flex flex-col items-center justify-center">
          <div className="relative flex h-[210px] w-[240px] items-center justify-center rounded-3xl">
            {/* Corner Brackets */}
            <span className="absolute left-0 top-0 size-8 rounded-tl-2xl border-l-[3px] border-t-[3px] border-[#4ADE80]" />
            <span className="absolute right-0 top-0 size-8 rounded-tr-2xl border-r-[3px] border-t-[3px] border-[#4ADE80]" />
            <span className="absolute bottom-0 left-0 size-8 rounded-bl-2xl border-b-[3px] border-l-[3px] border-[#4ADE80]" />
            <span className="absolute bottom-0 right-0 size-8 rounded-br-2xl border-b-[3px] border-r-[3px] border-[#4ADE80]" />

            {/* Scanning Laser Line */}
            <div className="absolute inset-x-3 top-1/2 h-[2px] -translate-y-1/2 bg-gradient-to-r from-transparent via-[#4ADE80] to-transparent shadow-[0_0_12px_#4ADE80]" />

            {/* Detection Target Box */}
            <div className="rounded-xl border border-dashed border-[#FBBF24] bg-[#FBBF24]/15 px-3 py-1.5 text-[10px] font-semibold text-[#FEF3C7]">
              Area Bercak Terdeteksi
            </div>
          </div>
        </div>

        {/* Confidence Tag & Capture Action */}
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#4ADE80] bg-[#143D22]/90 px-3.5 py-1.5 backdrop-blur-md">
            <span className="size-2 rounded-full bg-[#4ADE80]" />
            <span className="text-[11px] font-semibold text-white">
              AI Terdeteksi (Akurasi 96%)
            </span>
          </div>
          <button
            type="button"
            onClick={() => showToast("Foto daun berhasil dipindai ulang!", "info")}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-medium text-[#D8F3DF] hover:bg-white/25"
          >
            <Camera className="size-3.5" />
            <span>Ambil Ulang Foto</span>
          </button>
        </div>
      </div>

      {/* AI Diagnosis Sheet */}
      <div className="relative z-20 -mt-5 flex flex-col justify-between gap-4 rounded-t-[28px] bg-white px-5 pb-8 pt-3 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:col-span-6 lg:mt-0 lg:rounded-none lg:p-7">
        <div className="space-y-4">
          {/* Mobile Sheet Handle */}
          <div className="flex justify-center lg:hidden">
            <div className="h-1 w-10 rounded-full bg-[#D4DDD1]" />
          </div>

          {/* Diagnosis Header */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#B45309]">
                Risiko Sedang
              </span>
              <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#1E6B38]">
                Cabai Rawit, Blok B
              </span>
            </div>
            <h2 className="text-[19px] font-bold text-[#162619] lg:text-[22px]">
              Bercak Daun (Cercospora)
            </h2>
            <p className="text-[12px] leading-[18px] text-[#546658]">
              Infeksi jamur pada daun akibat kelembapan tinggi. Segera tangani
              dalam 48 jam agar tidak menyebar ke tanaman sekitar.
            </p>
          </div>

          {/* Rekomendasi Penanganan */}
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-semibold text-[#162619]">
              Rekomendasi Penanganan
            </h3>
            <div className="space-y-2.5">
              <div className="flex items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-[#F6F8F4] p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[12px] font-bold text-white">
                  1
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#162619]">
                    Semprot Fungisida Nabati Mimba
                  </p>
                  <p className="text-[11px] text-[#546658]">
                    Dosis 5 ml/liter air, semprot merata pagi/sore
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-[#F6F8F4] p-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[12px] font-bold text-white">
                  2
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#162619]">
                    Pangkas Daun Terinfeksi
                  </p>
                  <p className="text-[11px] text-[#546658]">
                    Buang daun berbercak &amp; kurangi siraman berlebih
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleSaveSchedule}
            className="flex-1 rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#143D22]"
          >
            Simpan ke Jadwal Perawatan
          </button>
          <Link
            href="/asisten"
            className="shrink-0 rounded-[16px] bg-[#E6F4EA] px-4 py-3.5 text-[13px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
          >
            Tanya AI
          </Link>
        </div>
      </div>
    </div>
  );
}
