"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, RefreshCw } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type Lahan = {
  lahan_id: string;
  nama_lahan: string;
  komoditas: string;
  varietas_padi: string;
  luas_lahan_m2: number;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  tanggal_mulai_tanam: string;
  usia_hst: number | null;
  fase_tanam: string | null;
  estimasi_panen: string | null;
};

type LahanResponse = {
  status?: string;
  data?: {
    lahan?: Lahan[];
  };
  error?: {
    message?: string;
  };
};

const FASE_LABELS: Record<string, string> = {
  persemaian: "Persemaian",
  vegetatif: "Vegetatif",
  primordia: "Primordia",
  bunting: "Bunting",
  berbunga: "Berbunga",
  pengisian_bulir: "Pengisian Bulir",
  pemasakan: "Pemasakan",
  panen: "Panen",
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string | null): string {
  if (!value) return "Belum ditentukan";

  const date = new Date(`${value}T00:00:00+07:00`);

  if (Number.isNaN(date.getTime())) {
    return "Belum ditentukan";
  }

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default function LahanPage() {
  const [lahan, setLahan] = useState<Lahan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadLahan() {
      setLoading(true);
      setError(null);

      try {
        const supabase = getSupabaseBrowserClient();

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session?.access_token) {
          throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
        }

        const apiBase =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

        const response = await fetch(
          `${apiBase.replace(/\/+$/, "")}/api/v1/lahan`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
            cache: "no-store",
          }
        );

        const result = (await response.json()) as LahanResponse;

        if (!response.ok) {
          throw new Error(
            result.error?.message || "Gagal mengambil data lahan."
          );
        }

        if (
          result.status !== "success" ||
          !Array.isArray(result.data?.lahan)
        ) {
          throw new Error("Format respons data lahan tidak valid.");
        }

        if (!cancelled) {
          setLahan(result.data.lahan);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat mengambil data lahan."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadLahan();

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const totalLuasHa = lahan.reduce(
    (total, field) => total + Number(field.luas_lahan_m2 || 0) / 10000,
    0
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between">
        <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
          Lahan Saya
        </h1>

        <Link
          href="/lahan/tambah"
          className="rounded-full bg-[#1E6B38] px-3.5 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-[#143D22]"
        >
          + Tambah
        </Link>
      </header>

      {/* Fields Summary */}
      <section
        className="space-y-3 rounded-[22px] p-4 text-white shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)] sm:p-5"
        style={{
          backgroundImage:
            "linear-gradient(149deg, rgb(20, 61, 34) 0%, rgb(37, 122, 66) 74%)",
        }}
      >
        <div>
          <h2 className="text-[16px] font-bold text-white lg:text-[18px]">
            {loading
              ? "Memuat data lahan..."
              : `${lahan.length} Lahan Aktif (Total ${formatNumber(totalLuasHa)} Ha)`}
          </h2>
          <p className="text-[11px] text-[#C8E6D0] lg:text-[12px]">
            Data lahan tersinkronisasi dengan akun GoTani
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:max-w-lg">
          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Jumlah Lahan</p>
            <p className="text-[12.5px] font-semibold text-white">
              {loading ? "..." : `${lahan.length} Lahan`}
            </p>
          </div>

          <div className="rounded-[12px] bg-white/14 px-3 py-2">
            <p className="text-[10px] text-[#C8E6D0]">Total Luas</p>
            <p className="text-[12.5px] font-semibold text-white">
              {loading ? "..." : `${formatNumber(totalLuasHa)} Hektar`}
            </p>
          </div>
        </div>
      </section>

      {/* Error */}
      {error && (
        <section className="space-y-3 rounded-[18px] border border-red-200 bg-red-50 p-4">
          <p className="text-[13px] font-semibold text-red-700">
            Gagal memuat data lahan
          </p>
          <p className="text-[12px] text-red-600">{error}</p>

          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="inline-flex items-center gap-2 rounded-full bg-red-700 px-3.5 py-2 text-[12px] font-semibold text-white"
          >
            <RefreshCw className="size-3.5" />
            Coba Lagi
          </button>
        </section>
      )}

      {/* Loading */}
      {loading && (
        <div className="rounded-[18px] border border-[#E2E8DF] bg-white p-6 text-center">
          <p className="text-[13px] text-[#546658]">
            Mengambil data lahan dari server...
          </p>
        </div>
      )}

      {/* Field Cards */}
      {!loading && !error && lahan.length > 0 && (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {lahan.map((field) => {
            const faseLabel = field.fase_tanam
              ? FASE_LABELS[field.fase_tanam] || field.fase_tanam
              : "Belum ditentukan";

            const luasHa = Number(field.luas_lahan_m2) / 10000;

            return (
              <Link
                key={field.lahan_id}
                href={`/scan?lahan_id=${encodeURIComponent(field.lahan_id)}`}
                className="flex flex-col gap-3 rounded-[18px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-all hover:border-[#C8E6D0]"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#162619]">
                    {field.nama_lahan}
                  </h3>

                  <span className="shrink-0 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[10px] font-semibold text-[#1E6B38]">
                    Aktif
                  </span>
                </div>

                <p className="text-[11.5px] text-[#546658]">
                  {field.komoditas.toUpperCase()} • {field.varietas_padi}
                </p>

                <div className="space-y-2 rounded-[14px] bg-[#F6F8F4] p-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#859689]">Luas Lahan</span>
                    <span className="font-semibold text-[#162619]">
                      {formatNumber(luasHa)} Ha
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#859689]">Fase Tanam</span>
                    <span className="font-semibold text-[#162619]">
                      {faseLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#859689]">Usia Tanaman</span>
                    <span className="font-semibold text-[#162619]">
                      {field.usia_hst === null
                        ? "Belum tersedia"
                        : `${field.usia_hst} HST`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-[#859689]">Lokasi</span>
                    <span className="text-right font-semibold text-[#162619]">
                      {field.desa}, {field.kabupaten}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <span className="font-medium text-[#859689]">
                    Panen: {formatDate(field.estimasi_panen)}
                  </span>

                  <span className="inline-flex items-center gap-0.5 font-semibold text-[#1E6B38]">
                    Scan Tanaman
                    <ChevronRight className="size-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && lahan.length === 0 && (
        <div className="rounded-[18px] border border-dashed border-[#C8E6D0] bg-white px-5 py-8 text-center">
          <h3 className="text-[14px] font-semibold text-[#162619]">
            Belum ada lahan aktif
          </h3>
          <p className="mt-2 text-[12px] text-[#546658]">
            Tambahkan data lahan untuk mulai menggunakan pemantauan GoTani.
          </p>
          <Link
            href="/lahan/tambah"
            className="mt-4 inline-block rounded-full bg-[#1E6B38] px-4 py-2.5 text-[12px] font-semibold text-white"
          >
            + Tambah Lahan
          </Link>
        </div>
      )}

      {/* Add New Field Card */}
      <Link
        href="/lahan/tambah"
        className="flex flex-col items-center justify-center gap-1 rounded-[18px] border-[1.5px] border-dashed border-[#C8E6D0] bg-[#E6F4EA]/70 px-4 py-6 text-center transition-colors hover:bg-[#E6F4EA] md:col-span-2"
      >
        <span className="text-[13px] font-semibold text-[#1E6B38]">
          + Tambah Blok Lahan Baru
        </span>
        <span className="text-[11px] text-[#546658]">
          Tambahkan lahan untuk pemantauan tanaman
        </span>
      </Link>
    </div>
  );
}
