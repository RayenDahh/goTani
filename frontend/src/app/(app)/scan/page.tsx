"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Check,
  ImagePlus,
  Loader2,
  RefreshCw,
  Sparkles,
  Zap,
  ZapOff,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";

interface ScanScenario {
  id: string;
  label: string;
  accuracy: string;
  severity: string;
  severityClass: string;
  cropBadge: string;
  disease: string;
  description: string;
  scheduleTitle: string;
  landName: string;
  steps: { title: string; detail: string }[];
}

const SCENARIOS: ScanScenario[] = [
  {
    id: "bercak",
    label: "Bercak Daun",
    accuracy: "96%",
    severity: "Risiko Sedang",
    severityClass: "bg-[#FEF3C7] text-[#B45309]",
    cropBadge: "Cabai Rawit, Blok B",
    disease: "Bercak Daun (Cercospora)",
    description:
      "Infeksi jamur pada daun akibat kelembapan tinggi. Segera tangani dalam 48 jam agar tidak menyebar ke tanaman sekitar.",
    scheduleTitle: "Semprot Fungisida Nabati Mimba (Blok B)",
    landName: "Blok B - Cabai",
    steps: [
      {
        title: "Semprot Fungisida Nabati Mimba",
        detail: "Lakukan penyemprotan merata pagi atau sore saat tidak hujan",
      },
      {
        title: "Pangkas Daun Terinfeksi",
        detail: "Buang daun berbercak & kurangi siraman berlebih",
      },
    ],
  },
  {
    id: "kresek",
    label: "Kresek Padi",
    accuracy: "89%",
    severity: "Risiko Tinggi",
    severityClass: "bg-[#FEE2E2] text-[#DC2626]",
    cropBadge: "Padi Ciherang, Blok A",
    disease: "Hawar Daun Bakteri (Kresek)",
    description:
      "Kelembapan tinggi mempercepat penyebaran bakteri melalui percikan air hujan. Disarankan pengeringan berkala.",
    scheduleTitle: "Keringkan Irigasi & Pantau Bercak Kresek",
    landName: "Blok A - Padi",
    steps: [
      {
        title: "Keringkan Lahan Secara Berkala",
        detail: "Gunakan sistem pengairan intermitten selama 3–4 hari",
      },
      {
        title: "Tunda Pemupukan Urea & Konsultasi PPL",
        detail: "Hindari Nitrogen berlebih; konsultasikan tindakan lanjutan ke penyuluh",
      },
    ],
  },
  {
    id: "sehat",
    label: "Daun Sehat",
    accuracy: "98%",
    severity: "Kondisi Sehat",
    severityClass: "bg-[#E6F4EA] text-[#1E6B38]",
    cropBadge: "Padi Ciherang, Blok A",
    disease: "Tanaman Padi Sehat",
    description:
      "Tidak ditemukan gejala serangan jamur, bakteri, maupun hama utama. Pertahankan pola pengairan dan pemupukan rutin.",
    scheduleTitle: "Pemantauan Rutin Mingguan Blok A",
    landName: "Blok A - Padi",
    steps: [
      {
        title: "Lanjutkan Jadwal Pemupukan Berimbang",
        detail: "Pertahankan jadwal NPK sesuai fase vegetatif",
      },
      {
        title: "Pantau Cuaca & Kelembapan Berkala",
        detail: "Scan ulang dalam 7 hari atau setelah hujan lebat",
      },
    ],
  },
];

const SCAN_STAGES = [
  "Mendeteksi pola bercak & warna daun...",
  "Menyinkronkan data cuaca lokal BMKG...",
  "Menyusun rekomendasi PHT berbasis AI...",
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
  const { addSchedule, recordAiAction, incrementScanCount } = useGoTani();

  const [flashOn, setFlashOn] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [previewUrl, setPreviewUrl] = useState("/assets/scan-leaf-sample.jpg");
  const [isScanning, setIsScanning] = useState(false);
  const [scanStageIdx, setScanStageIdx] = useState(0);
  const [savedToSchedule, setSavedToSchedule] = useState(false);

  const current = SCENARIOS[scenarioIdx];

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

  const triggerScan = (nextScenarioIdx?: number) => {
    setIsScanning(true);
    setSavedToSchedule(false);
    setScanStageIdx(0);

    setTimeout(() => setScanStageIdx(1), 500);
    setTimeout(() => setScanStageIdx(2), 1000);
    setTimeout(() => {
      if (typeof nextScenarioIdx === "number") {
        setScenarioIdx(nextScenarioIdx);
      }
      setIsScanning(false);
      incrementScanCount();
      showToast("Analisis AI selesai dengan akurasi tinggi!");
    }, 1500);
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
      }
    }
    triggerScan();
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
    setCameraStatus("captured");
    triggerScan();
    e.target.value = "";
  };

  const handleSaveSchedule = () => {
    addSchedule({
      dayNum: "11",
      time: "08:00",
      title: current.scheduleTitle,
      subtitle: `${current.cropBadge} (dari Scan AI)`,
      landName: current.landName,
      activityType: "Semprot Hama",
      status: "Terjadwal",
      accent: "#2E9E53",
      fromAi: true,
    });
    recordAiAction(
      `Jadwal dibuat dari Scan: ${current.disease}`,
      `Tindakan ${current.disease} Dijadwalkan`,
      `${current.scheduleTitle} berhasil masuk ke agenda hari ini.`
    );
    setSavedToSchedule(true);
    showToast("Berhasil disimpan ke Jadwal Perawatan!");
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
        ) : (
          <img
            src={previewUrl}
            alt="Pratinjau kamera daun tanaman"
            className={`absolute inset-0 size-full object-cover transition-all duration-300 ${
              cameraStatus === "captured"
                ? flashOn
                  ? "opacity-90 brightness-110"
                  : "opacity-85"
                : flashOn
                  ? "opacity-55 brightness-125"
                  : "opacity-35"
            } ${isScanning ? "scale-105 blur-[1px]" : "scale-100"}`}
          />
        )}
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
            <h1 className="text-[15px] font-semibold text-white">
              Scan Penyakit AI
            </h1>
            <div className="mt-0.5 flex items-center justify-center gap-1.5">
              {cameraStatus === "active" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#143D22]/80 px-2 py-0.5 text-[10px] font-semibold text-[#4ADE80]">
                  <span className="size-1.5 animate-pulse rounded-full bg-[#4ADE80]" />
                  Kamera Aktif
                </span>
              )}
              {flashOn && (
                <span className="inline-block rounded-full bg-[#FEF3C7]/20 px-2 py-0.5 text-[10px] font-semibold text-[#FDE047]">
                  Flash Aktif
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
            ) : (
              <div className="rounded-xl border border-dashed border-[#FBBF24] bg-[#FBBF24]/15 px-3 py-1.5 text-[10px] font-semibold text-[#FEF3C7]">
                {current.id === "sehat"
                  ? "Daun Tampak Sehat"
                  : "Area Gejala Terdeteksi"}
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
                ? "Memindai daun..."
                : cameraStatus === "active"
                  ? "Siap memotret & menganalisis daun"
                  : `AI Terdeteksi (Akurasi ${current.accuracy})`}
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
                <span>Foto & Pindai</span>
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
                    {cameraStatus === "error"
                      ? "Coba Kamera Lagi"
                      : "Buka Kamera"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => triggerScan()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[11.5px] font-medium text-white backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-60"
                >
                  <Sparkles className="size-3.5" />
                  <span>Pindai Foto Ini</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-[11.5px] font-medium text-[#D8F3DF] backdrop-blur-md transition-colors hover:bg-white/25 disabled:opacity-60"
            >
              <ImagePlus className="size-3.5" />
              <span>Unggah Foto</span>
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

          {/* Interactive Sample Scenario Switcher */}
          <div className="space-y-1.5">
            <p className="flex items-center gap-1 text-[10.5px] font-semibold text-[#859689] uppercase">
              <Sparkles className="size-3 text-[#1E6B38]" />
              <span>Simulasi Hasil Deteksi AI</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SCENARIOS.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  disabled={isScanning}
                  onClick={() => triggerScan(idx)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
                    idx === scenarioIdx
                      ? "bg-[#143D22] text-white"
                      : "border border-[#E2E8DF] bg-[#F6F8F4] text-[#546658] hover:border-[#C8E6D0]"
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Diagnosis Header */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${current.severityClass}`}
              >
                {current.severity}
              </span>
              <span className="rounded-full bg-[#E6F4EA] px-2.5 py-1 text-[11px] font-semibold text-[#1E6B38]">
                {current.cropBadge}
              </span>
            </div>
            <h2 className="text-[19px] font-bold text-[#162619] lg:text-[22px]">
              {current.disease}
            </h2>
            <p className="text-[12px] leading-[18px] text-[#546658]">
              {current.description}
            </p>
          </div>

          {/* Rekomendasi Penanganan */}
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-semibold text-[#162619]">
              Rekomendasi Penanganan (PHT)
            </h3>
            <div className="space-y-2.5">
              {current.steps.map((step, i) => (
                <div
                  key={step.title}
                  className="flex items-center gap-3 rounded-[16px] border border-[#E2E8DF] bg-[#F6F8F4] p-3"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[12px] font-bold text-white">
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#162619]">
                      {step.title}
                    </p>
                    <p className="text-[11px] text-[#546658]">{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[10.5px] leading-4 text-[#859689]">
              *Hasil ini merupakan bantuan AI dan bukan pengganti penyuluh
              lapangan (PPL). Untuk dosis pestisida, konsultasikan dengan PPL
              setempat.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-2">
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
            <span>
              {savedToSchedule
                ? "Tersimpan di Jadwal!"
                : "Simpan ke Jadwal Perawatan"}
            </span>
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
