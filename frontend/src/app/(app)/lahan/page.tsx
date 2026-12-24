"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Archive, ChevronRight, Pencil, Search, X } from "lucide-react";
import { useGoTani, type LandItem } from "@/context/GoTaniContext";
import { useToast } from "@/components/ToastProvider";
import { getUiText } from "@/lib/i18n";

export default function LahanPage() {
  const { lands, language, setActiveLandId, updateLand, archiveLand } =
    useGoTani();
  const t = getUiText(language).lahan;
  const { showToast } = useToast();
  const [query, setQuery] = useState("");
  const [editingLand, setEditingLand] = useState<LandItem | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftVariety, setDraftVariety] = useState("");
  const [draftArea, setDraftArea] = useState("");

  const filteredLands = lands.filter(
    (l) =>
      l.name.toLowerCase().includes(query.toLowerCase()) ||
      l.commodity.toLowerCase().includes(query.toLowerCase()) ||
      l.variety.toLowerCase().includes(query.toLowerCase())
  );

  const avgHealth = Math.round(
    lands.reduce((acc, l) => acc + l.healthScore, 0) / Math.max(1, lands.length)
  );
  const warningCount = lands.filter((l) => l.statusTone !== "healthy").length;

  const openEditModal = (land: LandItem) => {
    setEditingLand(land);
    setDraftName(land.name);
    setDraftVariety(land.variety);
    setDraftArea(land.area);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLand) return;
    updateLand(editingLand.id, {
      name: draftName.trim() || editingLand.name,
      variety: draftVariety.trim() || editingLand.variety,
      area: draftArea.trim() || editingLand.area,
    });
    showToast(`Lahan "${draftName.trim() || editingLand.name}" diperbarui!`);
    setEditingLand(null);
  };

  const handleArchive = (land: LandItem) => {
    if (lands.length <= 1) {
      showToast("Minimal harus ada 1 lahan aktif.", "info");
      return;
    }
    archiveLand(land.id);
    showToast(
      `Lahan "${land.name}" diarsipkan. Riwayat diagnosa tetap aman.`,
      "info"
    );
  };

  return (
    <div className="animate-fade-up space-y-5">
      <header className="flex items-center justify-between">
        <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
          {t.title}
        </h1>
        <Link
          href="/lahan/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-95"
        >
          {t.addBtn}
        </Link>
      </header>

      {/* Fields Summary Hero */}
      <section
        className="space-y-3 rounded-[22px] p-4 text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] sm:p-5"
        style={{
          backgroundImage:
            "linear-gradient(149deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
        }}
      >
        <div>
          <h2 className="text-[16px] font-bold text-white lg:text-[18px]">
            {lands.length} {t.activeFields}
          </h2>
          <p className="text-[11px] text-[#C8E6D0] lg:text-[12px]">
            {t.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:max-w-lg">
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">{t.avgHealth}</p>
            <p className="text-[12.5px] font-semibold text-white">
              {lands.length > 0 ? `${avgHealth}%` : "—"}
            </p>
          </div>
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">{t.attention}</p>
            <p className="text-[12.5px] font-semibold text-white">
              {warningCount > 0
                ? `${warningCount} Blok`
                : t.allSafe}
            </p>
          </div>
        </div>
      </section>

      {/* Search Bar */}
      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E2E8DF] bg-white px-3.5 py-2.5 focus-within:border-[#1E6B38]">
        <Search className="size-4 text-[#859689]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full bg-transparent text-[13px] text-[#162619] outline-none placeholder:text-[#859689]"
        />
      </div>

      {/* Field Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {filteredLands.map((field) => {
          const isDanger = field.statusTone === "danger";
          const isWarning = field.statusTone === "warning";
          return (
            <div
              key={field.id}
              className="flex flex-col justify-between gap-2.5 rounded-[18px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#1E6B38]/50 hover:shadow-md"
            >
              <Link
                href="/analisis"
                onClick={() => setActiveLandId(field.id)}
                className="flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#162619]">
                    {field.name} — {field.variety}
                  </h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      isDanger
                        ? "bg-[#FEE2E2] text-[#DC2626]"
                        : isWarning
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : "bg-[#E6F4EA] text-[#1E6B38]"
                    }`}
                  >
                    {field.statusLabel}
                  </span>
                </div>

                <p className="text-[11.5px] text-[#546658]">
                  {t.area} {field.area} • {field.phase}
                </p>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="text-[#546658]">{t.growthIndex}</span>
                    <span className="font-semibold text-[#162619]">
                      {field.growthIndex}%
                    </span>
                  </div>
                  <div className="h-[7px] w-full overflow-hidden rounded-full bg-[#E8EEE5]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isDanger
                          ? "bg-[#DC2626]"
                          : isWarning
                            ? "bg-[#D97706]"
                            : "bg-[#2E9E53]"
                      }`}
                      style={{ width: `${field.growthIndex}%` }}
                    />
                  </div>
                </div>
              </Link>

              <div className="flex items-center justify-between gap-2 border-t border-[#F0F4EE] pt-2.5 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(field)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2E8DF] bg-[#F6F8F4] px-2.5 py-1 text-[10.5px] font-semibold text-[#546658] transition-colors hover:border-[#1E6B38] hover:text-[#1E6B38]"
                  >
                    <Pencil className="size-3" />
                    <span>{t.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArchive(field)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#FEE2E2] bg-[#FEF2F2] px-2.5 py-1 text-[10.5px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2]"
                  >
                    <Archive className="size-3" />
                    <span>{t.archive}</span>
                  </button>
                </div>

                <Link
                  href="/analisis"
                  onClick={() => setActiveLandId(field.id)}
                  className="inline-flex items-center gap-0.5 font-semibold text-[#1E6B38] hover:underline"
                >
                  {t.viewAnalysis}
                  <ChevronRight className="size-3.5" />
                </Link>
              </div>
            </div>
          );
        })}

        <Link
          href="/lahan/tambah"
          className="flex flex-col items-center justify-center gap-1 rounded-[18px] border-[1.5px] border-dashed border-[#C8E6D0] bg-[#E6F4EA]/70 px-4 py-6 text-center transition-colors hover:bg-[#E6F4EA] md:col-span-2"
        >
          <span className="text-[13px] font-semibold text-[#1E6B38]">
            {t.addNewCard}
          </span>
          <span className="text-[11px] text-[#546658]">
            {t.addNewSub}
          </span>
        </Link>
      </div>

      {/* Edit Land Modal */}
      {editingLand && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEdit}
            className="animate-fade-up w-full max-w-md space-y-4 rounded-[24px] bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#162619]">
                Edit Data Lahan
              </h3>
              <button
                type="button"
                onClick={() => setEditingLand(null)}
                className="rounded-full p-1 text-[#859689] hover:bg-[#F6F8F4]"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[12px] font-semibold text-[#162619]">
                Nama Blok Lahan
              </label>
              <input
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium outline-none focus:border-[#1E6B38] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#162619]">
                  Varietas
                </label>
                <input
                  type="text"
                  required
                  value={draftVariety}
                  onChange={(e) => setDraftVariety(e.target.value)}
                  className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium outline-none focus:border-[#1E6B38] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-[12px] font-semibold text-[#162619]">
                  Luas Lahan
                </label>
                <input
                  type="text"
                  required
                  value={draftArea}
                  onChange={(e) => setDraftArea(e.target.value)}
                  className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium outline-none focus:border-[#1E6B38] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingLand(null)}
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
