"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  ChevronUp,
  CloudSun,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wrench,
  Zap,
  ZapOff,
} from "lucide-react";
import {
  createDiagnosa,
  isUuid,
  uploadDiagnosisPhoto,
  type DiagnosaResponseApi,
} from "@/api";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { getJakartaTodayIso } from "@/lib/date";
import { getUiText } from "@/lib/i18n";

const SCAN_STAGES = [
  "Mengunggah foto daun ke penyimpanan aman...",
  "Menganalisis gejala penyakit/hama & cuaca BMKG...",
  "Menyusun rekomendasi PHT dari Agen AI...",
];

type CameraStatus = "starting" | "active" | "captured" | "error";

export default function ScanPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const objectUrlRef = useRef<string | null>(null);
  const { showToast } = useToast();
  const {
    language,
    lands,
    activeLandId,
    apiMode,
    setActiveLandId,
    refreshFromApi,
    addSchedule,
    recordAiAction,
    incrementScanCount,
  } = useGoTani();
  const t = getUiText(language).scan;

  const realLands = useMemo(
    () => lands.filter((l) => isUuid(l.id)),
    [lands]
  );

  const [selectedLandId, setSelectedLandId] = useState<string>("");
  const [catatanPetani, setCatatanPetani] = useState("");
  const [flashOn, setFlashOn] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStageIdx, setScanStageIdx] = useState(0);
  const [savedToSchedule, setSavedToSchedule] = useState(false);
  const [apiResult, setApiResult] = useState<DiagnosaResponseApi | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [traceExpanded, setTraceExpanded] = useState(true);

  useEffect(() => {
    if (realLands.length === 0) {
      setSelectedLandId("");
      return;
    }
    if (selectedLandId && realLands.some((l) => l.id === selectedLandId)) {
      return;
    }
    if (isUuid(activeLandId) && realLands.some((l) => l.id === activeLandId)) {
      setSelectedLandId(activeLandId);
    } else {
      setSelectedLandId(realLands[0].id);
    }
  }, [realLands, activeLandId, selectedLandId]);

  const selectedLand =
    realLands.find((l) => l.id === selectedLandId) ?? realLands[0] ?? null;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const applyTorch = useCallback(async (enabled: boolean) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== "function") return;
    const capabilities = track.getCapabilities() as MediaTrackCapabilities & {
      torch?: boolean;
    };
    if (!capabilities.torch) return;
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as MediaTrackConstraintSet],
      });
    } catch {
      // Abaikan jika perangkat tidak mendukung kontrol torch
    }
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCamera();
      setCameraStatus("starting");
      setCameraError(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraStatus("error");
        setCameraError(
          "Browser tidak mendukung kamera langsung. Gunakan tombol Unggah Foto."
        );
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch (err) {
          if (
            err instanceof DOMException &&
            (err.name === "OverconstrainedError" || err.name === "NotFoundError")
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw err;
          }
        }

        if (!mountedRef.current) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        setCameraStatus("active");

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err) {
        if (!mountedRef.current) return;
        setCameraStatus("error");

        if (err instanceof DOMException) {
          if (
            err.name === "NotAllowedError" ||
            err.name === "PermissionDeniedError"
          ) {
            setCameraError(
              "Izin kamera ditolak. Izinkan akses kamera di browser atau gunakan Unggah Foto."
            );
          } else if (
            err.name === "NotFoundError" ||
            err.name === "DevicesNotFoundError"
          ) {
            setCameraError(
              "Kamera tidak ditemukan di perangkat ini. Gunakan Unggah Foto."
            );
          } else if (err.name === "NotReadableError") {
            setCameraError(
              "Kamera sedang digunakan aplikasi lain. Tutup aplikasi tersebut lalu coba lagi."
            );
          } else {
            setCameraError(
              "Gagal mengakses kamera. Pastikan halaman dibuka lewat HTTPS atau localhost."
            );
          }
        } else {
          setCameraError(
            "Gagal mengakses kamera. Gunakan tombol Unggah Foto sebagai alternatif."
          );
        }
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    mountedRef.current = true;
    startCamera("environment");

    return () => {
      mountedRef.current = false;
      stopCamera();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, [startCamera, stopCamera]);

  useEffect(() => {
    if (cameraStatus === "active" && videoRef.current && streamRef.current) {
      if (videoRef.current.srcObject !== streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [cameraStatus]);

  useEffect(() => {
    if (cameraStatus === "active") {
      applyTorch(flashOn);
    }
  }, [flashOn, cameraStatus, applyTorch]);

  const runRealDiagnosis = async (blob: Blob | null) => {
    setScanError(null);

    if (apiMode !== "live") {
      const msg =
        "Anda harus masuk dengan akun GoTani dan memastikan backend berjalan untuk menjalankan diagnosa AI asli.";
      setScanError(msg);
      showToast(msg, "info");
      return;
    }

    if (!selectedLand || !isUuid(selectedLand.id)) {
      const msg =
        "Tambahkan minimal 1 lahan terlebih dahulu agar AI bisa menganalisis sesuai lokasi dan fase tanam lahan Anda.";
      setScanError(msg);
      showToast(msg, "info");
      return;
    }

    if (!blob) {
      const msg =
        "Belum ada foto daun yang diambil. Silakan potret dengan kamera atau unggah foto terlebih dahulu.";
      setScanError(msg);
      showToast(msg, "info");
      return;
    }

    setIsScanning(true);
    setSavedToSchedule(false);
    setScanStageIdx(0);

    try {
      const signedImageUrl = await uploadDiagnosisPhoto(blob);

      setScanStageIdx(1);
      const result = await createDiagnosa({
        lahan_id: selectedLand.id,
        image_url: signedImageUrl,
        catatan_petani: catatanPetani.trim() || null,
      });

      setScanStageIdx(2);
      setApiResult(result);
      incrementScanCount();
      void refreshFromApi();

      if (result.hasil_deteksi.perlu_foto_ulang) {
        showToast(
          result.hasil_deteksi.pesan_foto_ulang ||
            "Foto kurang jelas, silakan foto ulang.",
          "info"
        );
      } else {
        showToast("Diagnosa AI berhasil selesai!", "success");
      }
    } catch (error) {
      setApiResult(null);
      const message =
        error instanceof Error
          ? error.message
          : "Gagal menghubungi layanan diagnosa AI. Pastikan backend dan AI agent berjalan.";
      setScanError(message);
      showToast(message, "info");
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptureAndScan = () => {
    if (cameraStatus === "active" && videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const width = video.videoWidth || 640;
      const height = video.videoHeight || 480;
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = null;
        }
        setPreviewUrl(dataUrl);
        stopCamera();
        setCameraStatus("captured");

        canvas.toBlob(
          (blob) => {
            setCapturedBlob(blob);
            void runRealDiagnosis(blob);
          },
          "image/jpeg",
          0.9
        );
        return;
      }
    }
    void runRealDiagnosis(capturedBlob);
  };

  const handleSwitchCamera = () => {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    startCamera(nextMode);
    showToast(
      nextMode === "environment"
        ? "Beralih ke kamera belakang"
        : "Beralih ke kamera depan",
      "info"
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    stopCamera();
    setPreviewUrl(url);
    setCapturedBlob(file);
    setCameraStatus("captured");
    void runRealDiagnosis(file);
    e.target.value = "";
  };

  const handleSaveSchedule = () => {
    if (!apiResult || !selectedLand) return;

    const saran = apiResult.saran_jadwal_baru;
    const judul =
      saran?.judul_tugas ?? `Penanganan ${apiResult.hasil_deteksi.nama_opt}`;
    const tanggal =
      saran?.tanggal_disarankan ?? getJakartaTodayIso();

    addSchedule({
      lahanId: selectedLand.id,
      tanggal,
      dayNum: tanggal.slice(8, 10),
      time: "08:00",
      title: judul,
      subtitle: `${selectedLand.name} (dari Scan AI)`,
      landName: selectedLand.name,
      activityType: "Semprot Hama",
      status: "Terjadwal",
      accent: saran?.prioritas === "tinggi" ? "#DC2626" : "#2E9E53",
      fromAi: true,
      prioritas: saran?.prioritas ?? "tinggi",
      sumber: "diagnosa_ai",
      diagnosaId: apiResult.diagnosa_id,
    });
    recordAiAction(
      `Jadwal dibuat dari Scan: ${apiResult.hasil_deteksi.nama_opt}`,
      `Tindakan ${apiResult.hasil_deteksi.nama_opt} Dijadwalkan`,
      `${judul} berhasil masuk ke agenda.`
    );
    setSavedToSchedule(true);
    showToast("Berhasil disimpan ke Jadwal Perawatan!", "success");
    setTimeout(() => router.push("/jadwal"), 650);
  };

  return (
    <div className="animate-fade-up -mx-4 -mt-5 overflow-hidden bg-[#0E2316] sm:-mx-6 lg:mx-0 lg:mt-0 lg:grid lg:min-h-[calc(100vh-8rem)] lg:grid-cols-12 lg:rounded-[28px] lg:shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)]">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* Camera Viewfinder */}
      <div
        className={`relative flex min-h-[430px] flex-col justify-between overflow-hidden px-5 pb-8 pt-5 transition-all lg:col-span-6 lg:min-h-full lg:p-6 ${
          flashOn
            ? "bg-gradient-to-b from-[#173B24] via-[#27633E] to-[#13331F]"
            : "bg-gradient-to-b from-[#0E2417] via-[#1B432A] to-[#102919]"
        }`}
      >
        {cameraStatus === "active" ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`absolute inset-0 size-full object-cover transition-all duration-300 ${
              facingMode === "user" ? "scale-x-[-1]" : ""
            } ${flashOn ? "brightness-115" : "brightness-95"}`}
          />
        ) : previewUrl ? (
          <img
            src={previewUrl}
            alt="Pratinjau foto daun tanaman"
            className={`absolute inset-0 size-full object-cover transition-all duration-300 ${
              cameraStatus === "captured"
                ? flashOn
                  ? "opacity-90 brightness-110"
                  : "opacity-85"
                : "opacity-40"
            } ${isScanning ? "scale-105 blur-[1px]" : "scale-100"}`}
          />
        ) : null}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/60"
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
            <h1 className="text-[15px] font-semibold text-white">{t.title}</h1>
            <div className="mt-0.5 flex items-center justify-center gap-1.5">
              {cameraStatus === "active" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#143D22]/80 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                  {t.cameraActive}
                </span>
              )}
              {flashOn && (
                <span className="inline-block rounded-full bg-[#FEF3C7]/20 px-2 py-0.5 text-[10px] font-semibold text-[#FDE047]">
                  {t.flashActive}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {cameraStatus === "active" && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                aria-label="Ganti Kamera Depan atau Belakang"
                className="flex size-[38px] items-center justify-center rounded-full bg-white/16 text-white backdrop-blur-md transition-all hover:bg-white/25 active:scale-95"
              >
                <RefreshCw className="size-[17px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFlashOn((prev) => !prev);
                showToast(
                  !flashOn
                    ? "Flash kamera diaktifkan"
                    : "Flash kamera dimatikan",
                  "info"
                );
              }}
              aria-label={flashOn ? "Matikan Flash" : "Aktifkan Flash"}
              className={`flex size-[38px] items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95 ${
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
        </div>

        {/* AI Leaf Scanner Reticle */}
        <div className="relative z-10 my-6 flex flex-col items-center justify-center">
          <div className="relative flex h-[210px] w-[240px] items-center justify-center rounded-3xl">
            <span className="absolute left-0 top-0 size-8 rounded-tl-2xl border-l-[3px] border-t-[3px] border-[#4ADE80]" />
            <span className="absolute right-0 top-0 size-8 rounded-tr-2xl border-r-[3px] border-t-[3px] border-[#4ADE80]" />
            <span className="absolute bottom-0 left-0 size-8 rounded-bl-2xl border-b-[3px] border-l-[3px] border-[#4ADE80]" />
            <span className="absolute bottom-0 right-0 size-8 rounded-br-2xl border-b-[3px] border-r-[3px] border-[#4ADE80]" />

            {/* Animated Laser Line */}
            <div
              className={`absolute inset-x-3 h-[2px] bg-gradient-to-r from-transparent via-[#4ADE80] to-transparent shadow-[0_0_14px_#4ADE80] ${
                isScanning ? "animate-scan-laser" : "top-1/2 -translate-y-1/2"
              }`}
            />

            {isScanning ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-[#0E2316]/85 px-4 py-3 text-center backdrop-blur-md">
                <Loader2 className="size-5 animate-spin text-[#4ADE80]" />
                <span className="text-[11px] font-semibold text-white">
                  {SCAN_STAGES[scanStageIdx]}
                </span>
              </div>
            ) : cameraStatus === "starting" ? (
              <div className="flex flex-col items-center gap-2 rounded-2xl bg-[#0E2316]/80 px-4 py-3 text-center backdrop-blur-md">
                <Loader2 className="size-5 animate-spin text-[#4ADE80]" />
                <span className="text-[11px] font-semibold text-white">
                  Membuka kamera...
                </span>
              </div>
            ) : cameraStatus === "error" ? (
              <div className="flex max-w-[210px] flex-col items-center gap-1.5 rounded-2xl bg-[#0E2316]/85 px-3.5 py-3 text-center backdrop-blur-md">
                <CameraOff className="size-5 text-[#FBBF24]" />
                <span className="text-[10.5px] leading-4 font-medium text-[#FEF3C7]">
                  {cameraError ?? "Kamera tidak tersedia"}
                </span>
              </div>
            ) : cameraStatus === "active" ? (
              <div className="rounded-xl border border-[#4ADE80]/50 bg-[#0E2316]/65 px-3 py-1.5 text-[10px] font-semibold text-[#D8F3DF] backdrop-blur-sm">
                Arahkan kamera ke daun tanaman
              </div>
            ) : apiResult ? (
              <div className="rounded-xl border border-[#4ADE80]/70 bg-[#143D22]/85 px-3 py-1.5 text-[10px] font-semibold text-[#D8F3DF] backdrop-blur-sm">
                {apiResult.hasil_deteksi.nama_opt}
              </div>
            ) : (
              <div className="rounded-xl border border-white/30 bg-[#0E2316]/75 px-3 py-1.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                Foto siap dianalisis AI
              </div>
            )}
          </div>
        </div>

        {/* Confidence Tag & Interactive Capture Controls */}
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#4ADE80] bg-[#143D22]/90 px-3.5 py-1.5 backdrop-blur-md">
            <span className="size-2 animate-pulse rounded-full bg-[#4ADE80]" />
            <span className="text-[11px] font-semibold text-white">
              {isScanning
                ? "Menganalisis dengan AI..."
                : apiResult
                  ? `Hasil AI (Keyakinan ${Math.round(apiResult.hasil_deteksi.tingkat_keyakinan * 100)}%)`
                  : cameraStatus === "active"
                    ? "Siap memotret & mendiagnosa daun"
                    : capturedBlob
                      ? "Foto siap dikirim ke AI"
                      : "Ambil atau unggah foto daun tanaman"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {cameraStatus === "active" ? (
              <button
                type="button"
                disabled={isScanning}
                onClick={handleCaptureAndScan}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#2E9E53] px-4 py-2 text-[11.5px] font-semibold text-white shadow transition-all hover:bg-[#1E6B38] active:scale-95 disabled:opacity-60"
              >
                <Camera className="size-3.5" />
                <span>{t.captureAndScan}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isScanning || cameraStatus === "starting"}
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#2E9E53] px-4 py-2 text-[11.5px] font-semibold text-white shadow transition-all hover:bg-[#1E6B38] active:scale-95 disabled:opacity-60"
                >
                  <Camera className="size-3.5" />
                  <span>
                    {cameraStatus === "error" ? t.retryCamera : t.openCamera}
                  </span>
                </button>
                {capturedBlob && (
                  <button
                    type="button"
                    disabled={isScanning}
                    onClick={() => void runRealDiagnosis(capturedBlob)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[11.5px] font-medium text-white backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-60"
                  >
                    <Sparkles className="size-3.5" />
                    <span>{t.scanThisPhoto}</span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[11.5px] font-medium text-[#D8F3DF] backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-60"
            >
              <ImagePlus className="size-3.5" />
              <span>{t.uploadPhoto}</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI Diagnosis Sheet */}
      <div className="relative z-20 -mt-5 flex flex-col justify-between gap-4 rounded-t-[28px] bg-white px-5 pb-8 pt-3 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:col-span-6 lg:mt-0 lg:rounded-none lg:p-7">
        <div className="space-y-4">
          <div className="flex justify-center lg:hidden">
            <div className="h-1 w-10 rounded-full bg-[#D4DDD1]" />
          </div>

          {/* Header & Land Context Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1 text-[10.5px] font-semibold text-[#1E6B38] uppercase">
                <Sparkles className="size-3 text-[#1E6B38]" />
                <span>Diagnosa Penyakit &amp; Hama Tanaman (AI Vision)</span>
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  apiMode === "live"
                    ? "bg-[#E6F4EA] text-[#1E6B38]"
                    : "bg-[#FEF3C7] text-[#B45309]"
                }`}
              >
                {apiMode === "live" ? "Terhubung API" : "Belum Login"}
              </span>
            </div>

            {realLands.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="scan-lahan"
                    className="mb-1 block text-[11px] font-semibold text-[#546658]"
                  >
                    Lahan yang Dipindai
                  </label>
                  <select
                    id="scan-lahan"
                    value={selectedLandId}
                    disabled={isScanning}
                    onChange={(e) => {
                      setSelectedLandId(e.target.value);
                      setActiveLandId(e.target.value);
                    }}
                    className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2 text-[12px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
                  >
                    {realLands.map((land) => (
                      <option key={land.id} value={land.id}>
                        {land.name} ({land.variety})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="scan-note"
                    className="mb-1 block text-[11px] font-semibold text-[#546658]"
                  >
                    Catatan Gejala (Opsional)
                  </label>
                  <input
                    id="scan-note"
                    type="text"
                    value={catatanPetani}
                    disabled={isScanning}
                    onChange={(e) => setCatatanPetani(e.target.value)}
                    placeholder="Misal: ujung daun menguning 3 hari"
                    className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2 text-[12px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[#FCD34D] bg-[#FEF3C7]/60 px-3.5 py-2.5 text-[11.5px] text-[#78350F]">
                <span>
                  {apiMode !== "live"
                    ? "Silakan masuk akun terlebih dahulu untuk menggunakan Scan AI asli."
                    : "Belum ada data lahan di akun Anda. Tambahkan 1 lahan untuk mulai scan."}
                </span>
                <Link
                  href={apiMode !== "live" ? "/login" : "/lahan/tambah"}
                  className="inline-flex items-center gap-1 rounded-full bg-[#1E6B38] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#143D22]"
                >
                  <Plus className="size-3" />
                  <span>
                    {apiMode !== "live" ? "Masuk Akun" : "Tambah Lahan"}
                  </span>
                </Link>
              </div>
            )}
          </div>

          {scanError && (
            <div className="flex items-start gap-2.5 rounded-[16px] border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-[12px] text-[#991B1B]">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#DC2626]" />
              <div className="space-y-1">
                <p className="font-semibold text-[#7F1D1D]">
                  Diagnosa AI Belum Berhasil
                </p>
                <p className="leading-[18px]">{scanError}</p>
              </div>
            </div>
          )}

          {apiResult ? (
            <>
              {/* Real Backend Diagnosis Header */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      apiResult.hasil_deteksi.perlu_foto_ulang
                        ? "bg-[#FEF3C7] text-[#B45309]"
                        : apiResult.hasil_deteksi.opt_id === "sehat"
                          ? "bg-[#E6F4EA] text-[#1E6B38]"
                          : apiResult.hasil_deteksi.status_keyakinan === "tinggi"
                            ? "bg-[#FEE2E2] text-[#DC2626]"
                            : "bg-[#FEF3C7] text-[#B45309]"
                    }`}
                  >
                    Keyakinan {apiResult.hasil_deteksi.status_keyakinan} (
                    {Math.round(apiResult.hasil_deteksi.tingkat_keyakinan * 100)}
                    %)
                  </span>
                  <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#1E6B38]">
                    {selectedLand?.name ?? "Lahan Aktif"}
                  </span>
                </div>
                <h2 className="text-[19px] font-bold text-[#162619] lg:text-[22px]">
                  {apiResult.hasil_deteksi.nama_opt}
                </h2>
                {apiResult.analisis_cuaca && (
                  <div className="flex items-start gap-2 rounded-[14px] border border-[#E2E8DF] bg-[#F6F8F4] p-3 text-[11.5px] text-[#546658]">
                    <CloudSun className="mt-0.5 size-4 shrink-0 text-[#1E6B38]" />
                    <div>
                      <p className="font-semibold text-[#162619]">
                        Cuaca {apiResult.analisis_cuaca.lokasi}:{" "}
                        {apiResult.analisis_cuaca.kondisi},{" "}
                        {apiResult.analisis_cuaca.suhu_celcius}°C (Kelembapan{" "}
                        {apiResult.analisis_cuaca.kelembapan_persen}%)
                      </p>
                      <p className="mt-0.5">
                        {apiResult.analisis_cuaca.dampak_ke_tanaman}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {apiResult.hasil_deteksi.perlu_foto_ulang ? (
                <div className="space-y-2 rounded-[16px] border border-[#FCD34D] bg-[#FEF3C7]/60 p-4">
                  <div className="flex items-center gap-2 text-[#B45309]">
                    <AlertTriangle className="size-4 shrink-0" />
                    <p className="text-[13px] font-bold">Perlu Foto Ulang</p>
                  </div>
                  <p className="text-[12px] leading-[18px] text-[#78350F]">
                    {apiResult.hasil_deteksi.pesan_foto_ulang ||
                      "Foto kurang jelas. Mohon foto ulang daun yang bergejala dari jarak dekat dengan cahaya cukup."}
                  </p>
                  {apiResult.hasil_deteksi.rujuk_penyuluh &&
                    apiResult.hasil_deteksi.alasan_rujukan && (
                      <p className="text-[11px] font-medium text-[#92400E]">
                        Rujukan PPL: {apiResult.hasil_deteksi.alasan_rujukan}
                      </p>
                    )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <h3 className="text-[14px] font-semibold text-[#162619]">
                    Rekomendasi Penanganan (PHT)
                  </h3>
                  <div className="space-y-2.5">
                    {apiResult.rekomendasi_pht.map((step, i) => (
                      <div
                        key={`${i}-${step}`}
                        className="flex items-start gap-3 rounded-[16px] border border-[#E2E8DF] bg-[#F6F8F4] p-3"
                      >
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[12px] font-bold text-white">
                          {i + 1}
                        </span>
                        <p className="text-[12.5px] leading-[18px] font-medium text-[#162619]">
                          {step}
                        </p>
                      </div>
                    ))}
                  </div>
                  {apiResult.hasil_deteksi.rujuk_penyuluh &&
                    apiResult.hasil_deteksi.alasan_rujukan && (
                      <div className="rounded-[12px] border border-[#FCD34D] bg-[#FEF3C7]/50 px-3 py-2 text-[11.5px] text-[#92400E]">
                        Rujukan PPL: {apiResult.hasil_deteksi.alasan_rujukan}
                      </div>
                    )}
                </div>
              )}

              {/* Agent Execution Trace (Tool Calling Observability - Collapsible) */}
              {apiResult.jejak_tool && apiResult.jejak_tool.length > 0 && (
                <div className="space-y-2 rounded-[16px] border border-[#C8E6D0] bg-[#F6F8F4]/90 p-3.5">
                  <button
                    type="button"
                    onClick={() => setTraceExpanded((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 text-left"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-[#143D22] uppercase">
                      <Sparkles className="size-3.5 text-[#1E6B38]" />
                      <span>
                        Jejak Eksekusi Agen AI ({apiResult.jejak_tool.length} Tool)
                      </span>
                    </p>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#1E6B38]">
                      <span>
                        Total{" "}
                        {apiResult.jejak_tool.reduce(
                          (sum, item) => sum + item.durasi_ms,
                          0
                        )}{" "}
                        ms
                      </span>
                      {traceExpanded ? (
                        <ChevronUp className="size-3.5" />
                      ) : (
                        <ChevronDown className="size-3.5" />
                      )}
                    </span>
                  </button>
                  {traceExpanded && (
                    <div className="space-y-1.5">
                      {apiResult.jejak_tool.map((trace, idx) => {
                        const isFallback =
                          trace.status === "fallback" || trace.status === "error";
                        return (
                          <div
                            key={`${trace.tool}-${idx}`}
                            className="flex items-start gap-2 rounded-[11px] border border-[#E2E8DF] bg-white px-2.5 py-2"
                          >
                            <span
                              className={`mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full ${
                                isFallback
                                  ? "bg-[#D97706] text-white"
                                  : "bg-[#1E6B38] text-white"
                              }`}
                            >
                              {isFallback ? (
                                <AlertTriangle className="size-2.5" />
                              ) : (
                                <Check className="size-2.5" strokeWidth={3} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11.5px] font-semibold text-[#162619]">
                                    {trace.label}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#F6F8F4] px-1.5 py-0.5 font-mono text-[9.5px] text-[#1E6B38] ring-1 ring-[#C8E6D0]">
                                    <Wrench className="size-2.5" />
                                    {trace.tool}
                                  </span>
                                </div>
                                <span className="font-mono text-[10px] text-[#546658]">
                                  {trace.durasi_ms} ms
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-4 text-[#546658]">
                                {trace.ringkasan}
                              </p>
                              {trace.sumber && (
                                <p className="text-[10px] font-medium text-[#1E6B38]">
                                  Sumber: {trace.sumber}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                  <ShieldCheck className="size-3" />
                  <span>Guardrail PHT Aktif: Tanpa Dosis Pestisida Kimia</span>
                </span>
              </div>
              <p className="text-[10.5px] leading-4 text-[#859689]">
                *{apiResult.disclaimer}
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-dashed border-[#C8E6D0] bg-[#F6F8F4]/70 px-5 py-8 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-[#E6F4EA] text-[#1E6B38]">
                <Camera className="size-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-[15px] font-bold text-[#162619]">
                  Siap Mendiagnosa Tanaman Anda
                </h2>
                <p className="max-w-sm text-[12px] leading-[18px] text-[#546658]">
                  Potret langsung daun tanaman (padi, cabai, kol, bawang, ubi
                  jalar, dll.) yang bergejala atau unggah foto dari galeri. Foto
                  akan dianalisis oleh AI Vision bersama data cuaca BMKG
                  Kabupaten Kuningan.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1 text-[11px] font-medium text-[#1E6B38]">
                <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1">
                  Cahaya cukup
                </span>
                <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1">
                  Fokus ke bercak daun
                </span>
                <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1">
                  Jarak 15–30 cm
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-2">
          {apiResult?.hasil_deteksi.perlu_foto_ulang ? (
            <button
              type="button"
              disabled={isScanning}
              onClick={() => {
                setApiResult(null);
                setScanError(null);
                startCamera(facingMode);
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[16px] bg-[#D97706] px-4 py-3.5 text-[13px] font-semibold text-white transition-all hover:bg-[#B45309] active:scale-[0.98]"
            >
              <Camera className="size-4" />
              <span>{t.retakeNow}</span>
            </button>
          ) : apiResult ? (
            <button
              type="button"
              disabled={isScanning || savedToSchedule}
              onClick={handleSaveSchedule}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-[16px] px-4 py-3.5 text-[13px] font-semibold text-white transition-all active:scale-[0.98] disabled:opacity-70 ${
                savedToSchedule
                  ? "bg-[#2E9E53]"
                  : "bg-[#1E6B38] hover:bg-[#143D22]"
              }`}
            >
              {savedToSchedule && <Check className="size-4" />}
              <span>{savedToSchedule ? t.savedSchedule : t.saveSchedule}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isScanning}
              onClick={() =>
                cameraStatus === "active"
                  ? handleCaptureAndScan()
                  : fileInputRef.current?.click()
              }
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[13px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-[0.98] disabled:opacity-70"
            >
              {cameraStatus === "active" ? (
                <>
                  <Camera className="size-4" />
                  <span>{t.captureAndScan}</span>
                </>
              ) : (
                <>
                  <ImagePlus className="size-4" />
                  <span>{t.uploadPhoto}</span>
                </>
              )}
            </button>
          )}
          <Link
            href={
              apiResult
                ? `/asisten?prompt=${encodeURIComponent(
                    `Barusan hasil scan di ${selectedLand?.name ?? "lahan saya"} terdeteksi ${apiResult.hasil_deteksi.nama_opt} (keyakinan ${Math.round(apiResult.hasil_deteksi.tingkat_keyakinan * 100)}%). Tolong cek cuaca BMKG & jadwal saya, lalu susun rencana penanganan PHT dan jadwal pemantauannya.`
                  )}`
                : "/asisten"
            }
            className="shrink-0 rounded-[16px] bg-[#E6F4EA] px-4 py-3.5 text-[13px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
          >
            {t.askAi}
          </Link>
        </div>
      </div>
    </div>
  );
}
