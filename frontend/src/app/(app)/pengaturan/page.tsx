"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, RotateCcw, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { signOutUser } from "@/lib/auth";

export default function PengaturanPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { farmer, language, setLanguage, updateFarmer, resetDemo } =
    useGoTani();
  const isEn = language === "en";

  const [rainAlert, setRainAlert] = useState(true);
  const [dataSaver, setDataSaver] = useState(true);
  const [voiceReply, setVoiceReply] = useState(true);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [draftName, setDraftName] = useState(farmer.name);
  const [draftLoc, setDraftLoc] = useState(farmer.location);

  const handleToggle = (
    name: string,
    current: boolean,
    setter: React.Dispatch<React.SetStateAction<boolean>>
  ) => {
    const next = !current;
    setter(next);
    showToast(`${name} ${next ? "aktif" : "nonaktif"}`, "info");
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateFarmer({
      name: draftName.trim() || "Pak Asep",
      location: draftLoc.trim() || "Kab. Kuningan, Jawa Barat",
    });
    setEditModalOpen(false);
    showToast("Profil petani berhasil diperbarui di seluruh aplikasi!");
  };

  return (
    <div className="animate-fade-up mx-auto max-w-2xl space-y-5">
      <PageHeader
        title={isEn ? "Settings" : "Pengaturan"}
        backHref="/profil"
      />

      {/* Akun & Wilayah */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          {isEn ? "Account & Region" : "Akun & Wilayah"}
        </h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          <button
            type="button"
            onClick={() => {
              setDraftName(farmer.name);
              setDraftLoc(farmer.location);
              setEditModalOpen(true);
            }}
            className="flex w-full items-center justify-between py-3 text-left transition-colors hover:text-[#1E6B38]"
          >
            <div>
              <p className="text-[12.5px] font-semibold text-[#162619]">
                {isEn ? "Edit Farmer Profile" : "Edit Profil Petani"}
              </p>
              <p className="text-[11px] text-[#546658]">
                {farmer.name}, {farmer.location}
              </p>
            </div>
            <ChevronRight className="size-4 text-[#859689]" />
          </button>

          <div className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-[12.5px] font-semibold text-[#162619]">
                {isEn ? "App & AI Language" : "Bahasa Aplikasi & AI"}
              </p>
              <p className="text-[11px] text-[#546658]">
                {isEn
                  ? "Choose Indonesian or English"
                  : "Pilih Bahasa Indonesia atau Inggris"}
              </p>
            </div>
            <div className="inline-flex rounded-full border border-[#E2E8DF] bg-[#F6F8F4] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setLanguage("id");
                  showToast("Bahasa diubah ke Bahasa Indonesia.", "info");
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  language === "id"
                    ? "bg-[#1E6B38] text-white"
                    : "text-[#546658] hover:text-[#162619]"
                }`}
              >
                Indonesia
              </button>
              <button
                type="button"
                onClick={() => {
                  setLanguage("en");
                  showToast("Language switched to English.", "info");
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  language === "en"
                    ? "bg-[#1E6B38] text-white"
                    : "text-[#546658] hover:text-[#162619]"
                }`}
              >
                English
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              showToast(
                isEn
                  ? `Weather location synced: ${farmer.location}`
                  : `Lokasi cuaca disinkronkan: ${farmer.location}`,
                "info"
              )
            }
            className="flex w-full items-center justify-between py-3 text-left transition-colors hover:text-[#1E6B38]"
          >
            <div>
              <p className="text-[12.5px] font-semibold text-[#162619]">
                {isEn ? "Local Weather Location" : "Lokasi Cuaca Lokal"}
              </p>
              <p className="text-[11px] text-[#546658]">
                {farmer.location} (BMKG)
              </p>
            </div>
            <ChevronRight className="size-4 text-[#859689]" />
          </button>
        </div>
      </section>

      {/* Preferensi Agen AI */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">
          {isEn ? "AI Agent Preferences" : "Preferensi Agen AI"}
        </h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          {[
            {
              title: isEn
                ? "Rain Warning Notifications"
                : "Notifikasi Peringatan Hujan",
              sub: isEn
                ? "Send alerts before spraying schedules"
                : "Kirim peringatan sebelum jadwal semprot",
              val: rainAlert,
              setter: setRainAlert,
            },
            {
              title: isEn ? "Field Data Saver Mode" : "Mode Hemat Data Kebun",
              sub: isEn
                ? "Compress scan photos on weak signal"
                : "Kompres foto scan saat sinyal lemah",
              val: dataSaver,
              setter: setDataSaver,
            },
            {
              title: isEn ? "AI Voice Reply" : "Suara Balasan Agen AI",
              sub: isEn
                ? "Read recommendations aloud in active language"
                : "Bacakan saran sesuai bahasa aplikasi aktif",
              val: voiceReply,
              setter: setVoiceReply,
            },
          ].map((pref) => (
            <div
              key={pref.title}
              className="flex items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-[12.5px] font-semibold text-[#162619]">
                  {pref.title}
                </p>
                <p className="text-[11px] text-[#546658]">{pref.sub}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pref.val}
                onClick={() => handleToggle(pref.title, pref.val, pref.setter)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  pref.val ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
                }`}
              >
                <span
                  className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                    pref.val ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Lainnya */}
      <section className="space-y-2">
        <h2 className="text-[13px] font-semibold text-[#546658]">Lainnya</h2>
        <div className="divide-y divide-[#F0F4EE] rounded-[20px] border border-[#E2E8DF] bg-white px-4 py-1 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]">
          <Link
            href="/bantuan"
            className="flex items-center justify-between py-3 transition-colors hover:text-[#1E6B38]"
          >
            <span className="text-[12.5px] font-semibold text-[#162619]">
              Pusat Bantuan &amp; Panduan
            </span>
            <ChevronRight className="size-4 text-[#859689]" />
          </Link>
          <button
            type="button"
            onClick={() => {
              resetDemo();
              showToast("Data demo dikembalikan ke kondisi awal!", "info");
            }}
            className="flex w-full items-center justify-between py-3 text-left transition-colors hover:text-[#1E6B38]"
          >
            <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[#162619]">
              <RotateCcw className="size-4 text-[#1E6B38]" />
              <span>Reset Data Demo Interaktif</span>
            </span>
            <span className="text-[11px] font-medium text-[#546658]">Reset</span>
          </button>
          <div className="flex items-center justify-between py-3">
            <span className="text-[12.5px] font-semibold text-[#162619]">
              Versi Aplikasi
            </span>
            <span className="text-[11.5px] font-medium text-[#546658]">
              GoTani v1.0
            </span>
          </div>
        </div>
      </section>

      {/* Logout Button */}
      <button
        type="button"
        onClick={async () => {
          await signOutUser();
          showToast("Kamu telah keluar dari akun.", "info");
          router.replace("/login");
          router.refresh();
        }}
        className="w-full rounded-[16px] bg-[#FEE2E2] py-3.5 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#fecaca]"
      >
        Keluar Akun
      </button>

      {/* Edit Profile Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveProfile}
            className="animate-fade-up w-full max-w-md space-y-4 rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#162619]">
                Edit Profil Petani
              </h3>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="rounded-full p-1 text-[#859689] hover:bg-[#F6F8F4]"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#162619]">
                Nama Petani
              </label>
              <input
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium outline-none focus:border-[#1E6B38] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#162619]">
                Lokasi Wilayah
              </label>
              <input
                type="text"
                required
                value={draftLoc}
                onChange={(e) => setDraftLoc(e.target.value)}
                className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium outline-none focus:border-[#1E6B38] focus:bg-white"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="flex-1 rounded-[14px] border border-[#E2E8DF] py-2.5 text-[13px] font-semibold text-[#546658]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="flex-1 rounded-[14px] bg-[#1E6B38] py-2.5 text-[13px] font-semibold text-white hover:bg-[#143D22]"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
