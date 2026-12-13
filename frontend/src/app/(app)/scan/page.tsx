"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  UploadCloud,
} from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type Lahan = {
  lahan_id: string;
  nama_lahan: string;
  komoditas: string;
  varietas_padi: string;
  fase_tanam: string | null;
  usia_hst: number | null;
};

type LahanResponse = {
  status?: string;
  data?: { lahan?: Lahan[] };
  error?: { message?: string };
};

type DiagnosisData = {
  diagnosa_id: string;
  tanggal: string;
  hasil_deteksi: {
    nama_opt: string;
    opt_id: string;
    kategori: string;
    tingkat_keyakinan: number;
    status_keyakinan: string;
    perlu_foto_ulang: boolean;
    pesan_foto_ulang: string | null;
    rujuk_penyuluh: boolean;
    alasan_rujukan: string | null;
  };
  analisis_cuaca: {
    lokasi?: string;
    kondisi?: string;
    suhu_celcius?: number;
    kelembapan_persen?: number;
    dampak_ke_tanaman?: string;
  } | null;
  rekomendasi_pht: string[];
  saran_jadwal_baru: {
    judul_tugas: string;
    tanggal_disarankan: string;
    prioritas: string;
  } | null;
  disclaimer: string;
};

type ApiResponse = {
  status?: string;
  data?: DiagnosisData;
  error?: {
    code?: string;
    message?: string;
  };
};

const FASE_TANAM = [
  { value: "persemaian", label: "Persemaian" },
  { value: "vegetatif", label: "Vegetatif" },
  { value: "primordia", label: "Primordia" },
  { value: "bunting", label: "Bunting" },
  { value: "berbunga", label: "Berbunga" },
  { value: "pengisian_bulir", label: "Pengisian Bulir" },
  { value: "pemasakan", label: "Pemasakan" },
  { value: "panen", label: "Panen" },
] as const;

const MAX_FILE_SIZE = 8 * 1024 * 1024;

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00+07:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function getFileExtension(file: File): string | null {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

  return extensions[file.type] ?? null;
}

export default function ScanPage() {
  const [lahan, setLahan] = useState<Lahan[]>([]);
  const [selectedLahanId, setSelectedLahanId] = useState("");
  const [faseTanam, setFaseTanam] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [catatan, setCatatan] = useState("");

  const [loadingLahan, setLoadingLahan] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisData | null>(null);

  const selectedLahan = lahan.find(
    (item) => item.lahan_id === selectedLahanId
  );

  // Ambil lahan milik pengguna yang sedang login.
  useEffect(() => {
    let cancelled = false;

    async function loadLahan() {
      setLoadingLahan(true);
      setError(null);

      try {
        const supabase = getSupabaseBrowserClient();

        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!session?.access_token) {
          throw new Error("Sesi tidak ditemukan. Silakan login kembali.");
        }

        const apiBase =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

        const response = await fetch(
          `${apiBase.replace(/\/+$/, "")}/api/v1/lahan`,
          {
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

        const list = result.data?.lahan;

        if (result.status !== "success" || !Array.isArray(list)) {
          throw new Error("Format data lahan tidak valid.");
        }

        if (cancelled) return;

        setLahan(list);

        const requestedId = new URLSearchParams(
          window.location.search
        ).get("lahan_id");

        const preferred =
          list.find((item) => item.lahan_id === requestedId) ?? list[0];

        if (preferred) {
          setSelectedLahanId(preferred.lahan_id);
          setFaseTanam(preferred.fase_tanam ?? "");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat data lahan."
          );
        }
      } finally {
        if (!cancelled) setLoadingLahan(false);
      }
    }

    void loadLahan();

    return () => {
      cancelled = true;
    };
  }, []);

  // Buat dan bersihkan URL pratinjau foto.
  useEffect(() => {
    if (!photo) {
      setPreviewUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(photo);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [photo]);

  function handlePhotoChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError(null);
    setNotice(null);
    setDiagnosis(null);
    setUploadedPath(null);

    if (!getFileExtension(file)) {
      setPhoto(null);
      event.target.value = "";
      setError("Format foto harus JPG, PNG, atau WebP.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setPhoto(null);
      event.target.value = "";
      setError("Ukuran foto maksimal 8 MB.");
      return;
    }

    setPhoto(file);
  }

  async function handleDiagnosis(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) return;

    setError(null);
    setNotice(null);
    setDiagnosis(null);

    if (!selectedLahan) {
      setError("Pilih lahan yang akan diperiksa.");
      return;
    }

    if (selectedLahan.komoditas.toLowerCase() !== "padi") {
      setError("Fitur diagnosis saat ini hanya mendukung komoditas padi.");
      return;
    }

    if (!faseTanam) {
      setError("Pilih fase tanam terlebih dahulu.");
      return;
    }

    if (!photo && !uploadedPath) {
      setError("Pilih foto daun tanaman terlebih dahulu.");
      return;
    }

    setSubmitting(true);

    try {
      const supabase = getSupabaseBrowserClient();

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!session?.access_token || !session.user.id) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
      }

      let imagePath = uploadedPath;

      // Upload hanya dilakukan sekali. Jika AI belum tersedia,
      // foto yang sudah tersimpan dapat digunakan kembali saat mencoba ulang.
      if (!imagePath) {
        if (!photo) {
          throw new Error("Foto belum dipilih.");
        }

        const extension = getFileExtension(photo);

        if (!extension) {
          throw new Error("Format foto tidak didukung.");
        }

        imagePath =
          `${session.user.id}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await supabase.storage
          .from("padi")
          .upload(imagePath, photo, {
            cacheControl: "3600",
            contentType: photo.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(
            `Gagal mengunggah foto: ${uploadError.message}`
          );
        }

        setUploadedPath(imagePath);
      }

      // Signed URL privat hanya berlaku 15 menit.
      const { data: signedImage, error: signedError } =
        await supabase.storage
          .from("padi")
          .createSignedUrl(imagePath, 900);

      if (signedError || !signedImage?.signedUrl) {
        throw new Error(
          "Foto tersimpan, tetapi gagal membuat URL akses sementara."
        );
      }

      const apiBase =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

      const response = await fetch(
        `${apiBase.replace(/\/+$/, "")}/api/v1/diagnosa`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            lahan_id: selectedLahan.lahan_id,
            image_url: signedImage.signedUrl,
            fase_tanam: faseTanam,
            catatan_petani: catatan.trim() || null,
          }),
        }
      );

      const result = (await response.json()) as ApiResponse;

      if (!response.ok) {
        if (result.error?.code === "AI_UNAVAILABLE") {
          setNotice(
            "Foto berhasil diunggah dan tersimpan. Layanan AI Agent belum tersedia, sehingga diagnosis belum dapat dijalankan. Foto dapat digunakan kembali saat layanan aktif."
          );

          setError(
            result.error.message || "Layanan diagnosis belum tersedia."
          );
          return;
        }

        throw new Error(
          result.error?.message || "Permintaan diagnosis gagal."
        );
      }

      if (result.status !== "success" || !result.data) {
        throw new Error("Respons diagnosis dari server tidak valid.");
      }

      setDiagnosis(result.data);
      setNotice("Diagnosis berhasil diterima dan disimpan.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses diagnosis."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleNewPhoto() {
    setPhoto(null);
    setUploadedPath(null);
    setDiagnosis(null);
    setError(null);
    setNotice(null);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Header */}
      <header className="flex items-center gap-3">
        <Link
          href="/lahan"
          aria-label="Kembali ke daftar lahan"
          className="flex size-10 items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] hover:bg-[#F6F8F4]"
        >
          <ArrowLeft className="size-[18px]" />
        </Link>

        <div>
          <h1 className="text-[20px] font-bold text-[#162619] lg:text-[24px]">
            Scan Penyakit Tanaman
          </h1>
          <p className="text-[12px] text-[#546658]">
            Unggah foto daun padi untuk memulai pemeriksaan.
          </p>
        </div>
      </header>

      {/* Main Form */}
      <form onSubmit={handleDiagnosis} className="space-y-5">
        <section className="space-y-4 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5">
          <div>
            <h2 className="text-[15px] font-bold text-[#162619]">
              1. Pilih Lahan
            </h2>
            <p className="mt-1 text-[11px] text-[#859689]">
              Diagnosis akan disimpan pada lahan yang dipilih.
            </p>
          </div>

          {loadingLahan ? (
            <p className="text-[13px] text-[#546658]">
              Memuat daftar lahan...
            </p>
          ) : lahan.length === 0 ? (
            <div className="rounded-[14px] bg-[#F6F8F4] p-4">
              <p className="text-[13px] text-[#546658]">
                Belum ada lahan aktif untuk diperiksa.
              </p>
              <Link
                href="/lahan/tambah"
                className="mt-3 inline-flex rounded-full bg-[#1E6B38] px-4 py-2 text-[12px] font-semibold text-white"
              >
                Tambah Lahan
              </Link>
            </div>
          ) : (
            <>
              <select
                value={selectedLahanId}
                onChange={(event) => {
                  const nextId = event.target.value;
                  const nextLahan = lahan.find(
                    (item) => item.lahan_id === nextId
                  );

                  setSelectedLahanId(nextId);
                  setFaseTanam(nextLahan?.fase_tanam ?? "");
                  setDiagnosis(null);
                  setError(null);
                  setNotice(null);
                }}
                className="w-full rounded-[13px] border border-[#C8E6D0] bg-[#F6F8F4] px-3.5 py-3 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38]"
              >
                {lahan.map((item) => (
                  <option key={item.lahan_id} value={item.lahan_id}>
                    {item.nama_lahan} — {item.varietas_padi}
                  </option>
                ))}
              </select>

              {selectedLahan && (
                <div className="rounded-[14px] bg-[#F6F8F4] p-3">
                  <p className="text-[13px] font-semibold text-[#162619]">
                    {selectedLahan.nama_lahan}
                  </p>
                  <p className="mt-1 text-[11px] text-[#546658]">
                    {selectedLahan.komoditas.toUpperCase()} •{" "}
                    {selectedLahan.varietas_padi}
                    {selectedLahan.usia_hst !== null
                      ? ` • ${selectedLahan.usia_hst} HST`
                      : ""}
                  </p>
                </div>
              )}
            </>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="fase-tanam"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Fase Tanam
            </label>

            <select
              id="fase-tanam"
              value={faseTanam}
              onChange={(event) => setFaseTanam(event.target.value)}
              disabled={!selectedLahan}
              className="w-full rounded-[13px] border border-[#E2E8DF] bg-white px-3.5 py-3 text-[13px] text-[#162619] outline-none focus:border-[#1E6B38] disabled:bg-gray-100"
            >
              <option value="">Pilih fase tanam</option>
              {FASE_TANAM.map((fase) => (
                <option key={fase.value} value={fase.value}>
                  {fase.label}
                </option>
              ))}
            </select>

            {!selectedLahan?.fase_tanam && selectedLahan && (
              <p className="text-[11px] text-amber-700">
                Fase tanam belum tercatat pada data lahan. Pilih kondisi tanaman saat ini.
              </p>
            )}
          </div>
        </section>

        {/* Photo */}
        <section className="space-y-4 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5">
          <div>
            <h2 className="text-[15px] font-bold text-[#162619]">
              2. Foto Daun Tanaman
            </h2>
            <p className="mt-1 text-[11px] text-[#859689]">
              Gunakan foto yang jelas, dekat, dan memiliki pencahayaan cukup.
            </p>
          </div>

          {previewUrl ? (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-[16px] bg-[#102919]">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto tanaman yang dipilih"
                  className="max-h-[420px] w-full object-contain"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#546658]">
                  {photo?.name}{" "}
                  {photo
                    ? `• ${(photo.size / (1024 * 1024)).toFixed(2)} MB`
                    : ""}
                </p>

                <button
                  type="button"
                  onClick={handleNewPhoto}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] px-3 py-2 text-[11px] font-semibold text-[#546658]"
                >
                  <RefreshCw className="size-3.5" />
                  Ganti Foto
                </button>
              </div>
            </div>
          ) : (
            <label className="flex min-h-[210px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[18px] border-2 border-dashed border-[#C8E6D0] bg-[#F6F8F4] px-4 py-7 text-center transition-colors hover:bg-[#E6F4EA]">
              <span className="flex size-14 items-center justify-center rounded-full bg-[#E6F4EA] text-[#1E6B38]">
                <ImagePlus className="size-7" />
              </span>

              <span>
                <span className="block text-[13px] font-semibold text-[#162619]">
                  Pilih Foto atau Buka Kamera
                </span>
                <span className="mt-1 block text-[11px] text-[#859689]">
                  JPG, PNG, atau WebP • Maksimal 8 MB
                </span>
              </span>

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="catatan-petani"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Catatan Gejala (Opsional)
            </label>

            <textarea
              id="catatan-petani"
              value={catatan}
              onChange={(event) => setCatatan(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Contoh: Ujung daun menguning dan muncul bercak kecokelatan..."
              className="w-full resize-y rounded-[13px] border border-[#E2E8DF] bg-[#F6F8F4] px-3.5 py-3 text-[12px] text-[#162619] outline-none placeholder:text-[#859689] focus:border-[#1E6B38]"
            />

            <p className="text-right text-[10px] text-[#859689]">
              {catatan.length}/2000
            </p>
          </div>
        </section>

        {/* Error and Notice */}
        {error && (
          <div className="rounded-[14px] border border-red-200 bg-red-50 p-3.5">
            <p className="text-[12px] font-semibold text-red-700">
              {error}
            </p>
          </div>
        )}

        {notice && (
          <div className="rounded-[14px] border border-[#C8E6D0] bg-[#E6F4EA] p-3.5">
            <p className="text-[12px] font-medium text-[#1E6B38]">
              {notice}
            </p>
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={
            loadingLahan ||
            submitting ||
            lahan.length === 0 ||
            !selectedLahan
          }
          className="flex w-full items-center justify-center gap-2 rounded-[16px] bg-[#1E6B38] px-4 py-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#143D22] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <>
              <LoaderCircle className="size-4 animate-spin" />
              Mengunggah dan memproses...
            </>
          ) : uploadedPath ? (
            <>
              <RefreshCw className="size-4" />
              Coba Diagnosis Lagi
            </>
          ) : (
            <>
              <UploadCloud className="size-4" />
              Unggah Foto & Mulai Diagnosis
            </>
          )}
        </button>
      </form>

      {/* Diagnosis Result */}
      {diagnosis && (
        <section className="space-y-4 rounded-[22px] border border-[#C8E6D0] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-5 text-[#1E6B38]" />
            <h2 className="text-[16px] font-bold text-[#162619]">
              Hasil Diagnosis
            </h2>
          </div>

          <div className="rounded-[15px] bg-[#F6F8F4] p-4">
            <p className="text-[11px] text-[#859689]">
              Hasil deteksi
            </p>
            <h3 className="mt-1 text-[18px] font-bold text-[#162619]">
              {diagnosis.hasil_deteksi.nama_opt}
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-[11px] font-semibold text-[#1E6B38]">
                Keyakinan{" "}
                {Math.round(
                  diagnosis.hasil_deteksi.tingkat_keyakinan * 100
                )}
                %
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-[#546658]">
                {diagnosis.hasil_deteksi.status_keyakinan}
              </span>
            </div>
          </div>

          {diagnosis.hasil_deteksi.perlu_foto_ulang && (
            <div className="rounded-[14px] bg-amber-50 p-3">
              <p className="text-[12px] font-semibold text-amber-800">
                Foto perlu diulang
              </p>
              <p className="mt-1 text-[11px] text-amber-700">
                {diagnosis.hasil_deteksi.pesan_foto_ulang}
              </p>
            </div>
          )}

          {diagnosis.hasil_deteksi.rujuk_penyuluh && (
            <div className="rounded-[14px] bg-amber-50 p-3">
              <p className="text-[12px] font-semibold text-amber-800">
                Disarankan berkonsultasi dengan penyuluh
              </p>
              <p className="mt-1 text-[11px] text-amber-700">
                {diagnosis.hasil_deteksi.alasan_rujukan}
              </p>
            </div>
          )}

          {diagnosis.analisis_cuaca && (
            <div className="space-y-1 rounded-[14px] border border-[#E2E8DF] p-3">
              <h3 className="text-[12px] font-semibold text-[#162619]">
                Analisis Cuaca
              </h3>
              <p className="text-[12px] text-[#546658]">
                {diagnosis.analisis_cuaca.lokasi || "Lokasi lahan"}
                {" • "}
                {diagnosis.analisis_cuaca.kondisi || "Kondisi tidak tersedia"}
              </p>
              {diagnosis.analisis_cuaca.dampak_ke_tanaman && (
                <p className="text-[11px] leading-5 text-[#546658]">
                  {diagnosis.analisis_cuaca.dampak_ke_tanaman}
                </p>
              )}
            </div>
          )}

          {diagnosis.rekomendasi_pht.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-[13px] font-semibold text-[#162619]">
                Rekomendasi Pengendalian Hama Terpadu
              </h3>
              <ol className="space-y-2">
                {diagnosis.rekomendasi_pht.map((item, index) => (
                  <li
                    key={`${index}-${item}`}
                    className="flex gap-2.5 rounded-[12px] bg-[#F6F8F4] p-3"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[11px] font-bold text-white">
                      {index + 1}
                    </span>
                    <p className="text-[12px] leading-5 text-[#35483A]">
                      {item}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {diagnosis.saran_jadwal_baru && (
            <div className="rounded-[14px] border border-[#C8E6D0] p-3">
              <p className="text-[12px] font-semibold text-[#1E6B38]">
                Saran Jadwal Perawatan
              </p>
              <p className="mt-1 text-[12px] font-semibold text-[#162619]">
                {diagnosis.saran_jadwal_baru.judul_tugas}
              </p>
              <p className="mt-1 text-[11px] text-[#546658]">
                {formatDate(
                  diagnosis.saran_jadwal_baru.tanggal_disarankan
                )}
                {" • Prioritas "}
                {diagnosis.saran_jadwal_baru.prioritas}
              </p>
              <p className="mt-2 text-[10px] text-[#859689]">
                Usulan ini belum disimpan sebagai jadwal.
              </p>
            </div>
          )}

          <p className="text-[10px] leading-5 text-[#859689]">
            {diagnosis.disclaimer}
          </p>

          <p className="text-[10px] text-[#859689]">
            ID Diagnosis: {diagnosis.diagnosa_id}
          </p>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-[12px]">
        <Link
          href="/lahan"
          className="font-semibold text-[#1E6B38] hover:underline"
        >
          Kembali ke Daftar Lahan
        </Link>

        <Link
          href="/asisten"
          className="font-semibold text-[#1E6B38] hover:underline"
        >
          Tanya Agen AI
        </Link>
      </div>
    </div>
  );
}
