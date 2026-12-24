"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  ImagePlus,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Mic,
  MicOff,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import {
  getLatestAsistenChat,
  isUuid,
  sendAsistenChat,
  uploadDiagnosisPhoto,
  type AksiDisarankanApi,
  type AsistenChatHistoryMessageApi,
  type JejakToolApi,
} from "@/api";
import { PageHeader } from "@/components/PageHeader";
import { RichAiText } from "@/components/RichAiText";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { formatShortDayMonthId } from "@/lib/date";
import { getUiText } from "@/lib/i18n";

interface ToolStep {
  tool?: string;
  title: string;
  desc: string;
  sumber?: string | null;
  durasiMs?: number;
  status?: "ok" | "fallback" | "error";
  done: boolean;
}

interface ProposedAction {
  id: string;
  tipe: "buat_jadwal" | "ubah_jadwal";
  jadwalId?: string;
  scheduleTitle: string;
  landName: string;
  lahanId?: string;
  tanggalLama?: string | null;
  tanggal: string;
  prioritas: "rendah" | "sedang" | "tinggi";
  jenisAktivitas?: string;
  alasan?: string | null;
  time: string;
  dayNum: string;
  approved: boolean;
}

interface ChatTurn {
  id: string;
  userText: string;
  userImagePreview?: string | null;
  duration: string;
  thinking: boolean;
  steps: ToolStep[];
  replyText?: string;
  rujukPenyuluh?: boolean;
  actions: ProposedAction[];
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const THINKING_PIPELINE = [
  {
    tool: "ambil_jadwal_lahan",
    title: "Membaca Konteks & Jadwal Lahan",
    desc: "Memeriksa fase tanam, riwayat diagnosa, dan agenda mendatang di Supabase",
  },
  {
    tool: "cek_cuaca",
    title: "Memeriksa Prakiraan BMKG Kuningan",
    desc: "Menarik data suhu, kelembapan, dan potensi hujan 3 hari ke depan",
  },
  {
    tool: "cari_pengetahuan",
    title: "Mencari Basis Pengetahuan PHT (Hybrid RAG)",
    desc: "Mencocokkan pedoman Kementan & BB Padi melalui pgvector Supabase",
  },
  {
    tool: "usulkan_jadwal",
    title: "Menyusun Jawaban & Rencana Aksi",
    desc: "Memverifikasi guardrail keamanan PHT dan menyiapkan persetujuan petani",
  },
];

function mapApiActionsToUi(
  rawActions: unknown,
  activeLand: { id: string; name: string } | undefined,
  turnId: string
): ProposedAction[] {
  if (!Array.isArray(rawActions)) return [];
  const mapped: ProposedAction[] = [];

  for (let idx = 0; idx < rawActions.length; idx += 1) {
    const raw = rawActions[idx] as Partial<AksiDisarankanApi> | null;
    if (!raw || typeof raw !== "object" || !raw.data) continue;

    if (raw.tipe === "buat_jadwal") {
      const data = raw.data;
      if (
        typeof data.tanggal === "string" &&
        typeof data.aktivitas === "string" &&
        typeof data.jenis_aktivitas === "string" &&
        (data.prioritas === "rendah" ||
          data.prioritas === "sedang" ||
          data.prioritas === "tinggi")
      ) {
        mapped.push({
          id: `${turnId}-act-${idx}`,
          tipe: "buat_jadwal",
          scheduleTitle: data.aktivitas,
          landName: activeLand?.name ?? "Lahan Aktif",
          lahanId: activeLand?.id,
          tanggal: data.tanggal,
          prioritas: data.prioritas,
          jenisAktivitas: data.jenis_aktivitas,
          alasan: data.alasan ?? null,
          time: "07:30",
          dayNum: data.tanggal.slice(8, 10),
          approved: false,
        });
      }
    } else if (raw.tipe === "ubah_jadwal") {
      const data = raw.data;
      if (
        typeof data.jadwal_id === "string" &&
        typeof data.tanggal_baru === "string" &&
        typeof data.aktivitas === "string"
      ) {
        mapped.push({
          id: `${turnId}-act-${idx}`,
          tipe: "ubah_jadwal",
          jadwalId: data.jadwal_id,
          scheduleTitle: data.aktivitas,
          landName: activeLand?.name ?? "Lahan Aktif",
          lahanId: activeLand?.id,
          tanggalLama: data.tanggal_lama ?? null,
          tanggal: data.tanggal_baru,
          prioritas:
            data.prioritas === "rendah" ||
            data.prioritas === "sedang" ||
            data.prioritas === "tinggi"
              ? data.prioritas
              : "sedang",
          alasan: data.alasan ?? null,
          time: "07:30",
          dayNum: data.tanggal_baru.slice(8, 10),
          approved: false,
        });
      }
    }
  }

  return mapped;
}

function parseStoredToolTrace(value: unknown): ToolStep[] {
  if (!Array.isArray(value)) return [];
  const steps: ToolStep[] = [];
  for (const raw of value) {
    if (typeof raw !== "object" || raw === null) continue;
    const item = raw as Partial<JejakToolApi>;
    if (typeof item.tool !== "string" || !item.tool) continue;
    steps.push({
      tool: item.tool,
      title: item.label || item.tool,
      desc: item.ringkasan || `Tool ${item.tool} selesai dijalankan.`,
      sumber: item.sumber ?? null,
      durasiMs: typeof item.durasi_ms === "number" ? item.durasi_ms : undefined,
      status:
        item.status === "fallback" || item.status === "error"
          ? item.status
          : "ok",
      done: true,
    });
  }
  return steps;
}

function mapStoredMessages(
  messages: AsistenChatHistoryMessageApi[],
  activeLand: { id: string; name: string } | undefined
): ChatTurn[] {
  const turns: ChatTurn[] = [];

  for (const message of messages) {
    if (message.peran === "petani") {
      turns.push({
        id: message.id,
        userText: message.teks,
        duration: "Riwayat",
        thinking: false,
        steps: [],
        actions: [],
      });
      continue;
    }

    const turn = turns[turns.length - 1];
    if (!turn || turn.replyText) continue;
    turn.replyText = message.teks;
    turn.rujukPenyuluh = Boolean(message.metadata.rujuk_penyuluh);

    const storedSteps = parseStoredToolTrace(message.metadata.jejak_tool);
    if (storedSteps.length > 0) {
      turn.steps = storedSteps;
    }

    turn.actions = mapApiActionsToUi(
      message.metadata.aksi_disarankan,
      activeLand,
      turn.id
    );
  }

  return turns;
}

function AsistenPageContent() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const {
    language,
    lands,
    activeLandId,
    apiMode,
    preferences,
    setActiveLandId,
    addSchedule,
    rescheduleSchedule,
    recordAiAction,
  } = useGoTani();
  const t = getUiText(language).asisten;

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [thinkingStage, setThinkingStage] = useState(0);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [percakapanId, setPercakapanId] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [attachedPreview, setAttachedPreview] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [speakingTurnId, setSpeakingTurnId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const prefilledPromptRef = useRef<string | null>(null);

  const realLands = useMemo(() => lands.filter((l) => isUuid(l.id)), [lands]);
  const activeLand =
    realLands.find((l) => l.id === activeLandId) ?? realLands[0] ?? null;
  const activeLandName = activeLand?.name;

  // Prefill prompt jika diarahkan dari halaman Scan Penyakit (/asisten?prompt=...)
  useEffect(() => {
    const promptParam = searchParams.get("prompt");
    if (promptParam && promptParam !== prefilledPromptRef.current) {
      prefilledPromptRef.current = promptParam;
      setInput(promptParam);
    }
  }, [searchParams]);

  // Animasi progres langkah agentic selama Gemini berpikir
  useEffect(() => {
    if (!isBusy) {
      setThinkingStage(0);
      return;
    }
    setThinkingStage(0);
    const interval = window.setInterval(() => {
      setThinkingStage((prev) =>
        prev < THINKING_PIPELINE.length - 1 ? prev + 1 : prev
      );
    }, 950);
    return () => window.clearInterval(interval);
  }, [isBusy]);

  // Cleanup speech & preview URL saat unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const quickPrompts = useMemo(() => {
    const label = activeLandName ?? "lahan padi saya";
    return [
      `Cek jadwal saya di ${label}, apakah ada yang bentrok hujan BMKG?`,
      `Besok boleh pemupukan di ${label} berdasarkan cuaca BMKG?`,
      "Bagaimana pengendalian blas dan keong mas secara PHT di Kuningan?",
    ];
  }, [activeLandName]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  useEffect(() => {
    if (apiMode !== "live" || !activeLand || !isUuid(activeLand.id)) {
      setTurns([]);
      setPercakapanId(null);
      setIsLoadingHistory(false);
      return;
    }

    let cancelled = false;
    setTurns([]);
    setPercakapanId(null);
    setIsLoadingHistory(true);

    void getLatestAsistenChat(activeLand.id)
      .then((history) => {
        if (cancelled) return;
        setPercakapanId(history.percakapan_id);
        setTurns(
          mapStoredMessages(history.pesan, {
            id: activeLand.id,
            name: activeLand.name,
          })
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          showToast(
            error instanceof Error
              ? error.message
              : "Riwayat percakapan gagal dimuat."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiMode, activeLand, showToast]);

  const clearAttachment = () => {
    if (attachedPreview) {
      URL.revokeObjectURL(attachedPreview);
    }
    setAttachedFile(null);
    setAttachedPreview(null);
  };

  const handleAttachPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Mohon pilih file gambar (JPG/PNG/WebP).", "info");
      return;
    }
    if (attachedPreview) {
      URL.revokeObjectURL(attachedPreview);
    }
    setAttachedFile(file);
    setAttachedPreview(URL.createObjectURL(file));
    e.target.value = "";
  };

  const handleToggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (typeof window === "undefined") return;
    const SpeechCtor =
      (
        window as unknown as {
          SpeechRecognition?: new () => BrowserSpeechRecognition;
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).SpeechRecognition ||
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).webkitSpeechRecognition;

    if (!SpeechCtor) {
      showToast(
        "Browser ini belum mendukung input suara (Speech Recognition). Gunakan Chrome/Edge atau ketik langsung.",
        "info"
      );
      return;
    }

    const recognition = new SpeechCtor();
    recognition.lang = language === "en" ? "en-US" : "id-ID";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      showToast("Gagal menangkap suara. Pastikan izin mikrofon aktif.", "info");
    };
    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
    showToast("Mendengarkan suara Anda... Silakan bicara.", "info");
  };

  const handleToggleSpeak = (turnId: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showToast("Browser tidak mendukung fitur baca suara.", "info");
      return;
    }

    if (speakingTurnId === turnId) {
      window.speechSynthesis.cancel();
      setSpeakingTurnId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text.replace(/\*\*/g, "").replace(/[*#`]/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = language === "en" ? "en-US" : "id-ID";
    utterance.rate = 1.0;
    utterance.onend = () => setSpeakingTurnId(null);
    utterance.onerror = () => setSpeakingTurnId(null);
    setSpeakingTurnId(turnId);
    window.speechSynthesis.speak(utterance);
  };

  const handleStartNewChat = () => {
    setPercakapanId(null);
    setTurns([]);
    clearAttachment();
    showToast("Sesi percakapan baru dimulai.", "info");
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && !attachedFile) || isBusy || isLoadingHistory) return;

    if (apiMode !== "live") {
      showToast(
        "Pastikan Anda sudah login dan server backend aktif untuk menghubungi Agen AI.",
        "info"
      );
      return;
    }

    if (!activeLand || !isUuid(activeLand.id)) {
      showToast(
        "Tambahkan minimal 1 lahan sebelum menghubungi Agen AI.",
        "info"
      );
      return;
    }

    const fileToUpload = attachedFile;
    const previewForBubble = attachedPreview;
    const effectiveMessage =
      trimmed || "Tolong analisis foto tanaman padi ini dan beri saran PHT.";

    const id = `turn-${Date.now()}`;
    setInput("");
    setAttachedFile(null);
    setAttachedPreview(null);
    setIsBusy(true);

    setTurns((prev) => [
      ...prev,
      {
        id,
        userText: effectiveMessage,
        userImagePreview: previewForBubble,
        duration: "...",
        thinking: true,
        steps: [],
        actions: [],
      },
    ]);

    const startedAt = Date.now();
    try {
      let signedImageUrl: string | null = null;
      if (fileToUpload) {
        signedImageUrl = await uploadDiagnosisPhoto(fileToUpload);
      }

      const res = await sendAsistenChat({
        lahan_id: activeLand.id,
        percakapan_id: percakapanId,
        pesan: effectiveMessage,
        image_url: signedImageUrl,
      });

      setPercakapanId(res.percakapan_id);
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

      const proposedActions = mapApiActionsToUi(
        res.balasan.aksi_disarankan,
        { id: activeLand.id, name: activeLand.name },
        id
      );

      const traceSteps: ToolStep[] =
        res.jejak_tool && res.jejak_tool.length > 0
          ? res.jejak_tool.map((item) => ({
              tool: item.tool,
              title: item.label || item.tool,
              desc: item.ringkasan,
              sumber: item.sumber,
              durasiMs: item.durasi_ms,
              status: item.status,
              done: true,
            }))
          : [
              {
                title: "Agen AI GoTani Selesai Menganalisis",
                desc: res.disclaimer,
                status: "ok",
                done: true,
              },
            ];

      setTurns((prev) =>
        prev.map((turn) =>
          turn.id === id
            ? {
                ...turn,
                thinking: false,
                duration: `${elapsed} dtk`,
                steps: traceSteps,
                replyText: res.balasan.teks,
                rujukPenyuluh: res.balasan.rujuk_penyuluh,
                actions: proposedActions,
              }
            : turn
        )
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Agen AI tidak dapat dihubungi.";
      setTurns((prev) =>
        prev.map((turn) =>
          turn.id === id
            ? {
                ...turn,
                thinking: false,
                duration: "Gagal",
                steps: [
                  {
                    title: "Agen AI tidak dapat dihubungi",
                    desc: message,
                    status: "error",
                    done: false,
                  },
                ],
              }
            : turn
        )
      );
      showToast(message, "info");
    } finally {
      setIsBusy(false);
    }
  };

  const handleApproveAction = (turnId: string, action: ProposedAction) => {
    if (action.approved) return;

    if (action.tipe === "ubah_jadwal" && action.jadwalId) {
      rescheduleSchedule(action.jadwalId, action.tanggal, action.alasan);
      recordAiAction(
        `Jadwal Digeser AI: ${action.scheduleTitle}`,
        "Jadwal Diubah (HITL)",
        `${action.scheduleTitle} digeser ke ${formatShortDayMonthId(action.tanggal)}.`
      );
    } else {
      addSchedule({
        lahanId: action.lahanId ?? activeLand?.id,
        tanggal: action.tanggal,
        dayNum: action.dayNum,
        time: action.time,
        title: action.scheduleTitle,
        subtitle:
          action.alasan || `${action.landName} (Disetujui dari Agen AI)`,
        landName: action.landName,
        activityType: action.jenisAktivitas || "Pemantauan",
        status: "Terjadwal",
        accent: action.prioritas === "tinggi" ? "#DC2626" : "#2E9E53",
        fromAi: true,
        prioritas: action.prioritas,
        sumber: "asisten_chat",
      });
      recordAiAction(
        action.scheduleTitle,
        "Rencana Agen AI Disetujui",
        `${action.scheduleTitle} telah ditambahkan ke jadwal.`
      );
    }

    setTurns((prev) =>
      prev.map((turn) =>
        turn.id === turnId
          ? {
              ...turn,
              actions: turn.actions.map((a) =>
                a.id === action.id ? { ...a, approved: true } : a
              ),
            }
          : turn
      )
    );
    showToast(
      action.tipe === "ubah_jadwal"
        ? `Disetujui! Jadwal digeser ke ${formatShortDayMonthId(action.tanggal)}.`
        : "Disetujui! Jadwal baru otomatis masuk ke halaman Jadwal.",
      "success"
    );
  };

  const handleApproveAllInTurn = (turn: ChatTurn) => {
    turn.actions.forEach((act) => {
      if (!act.approved) {
        handleApproveAction(turn.id, act);
      }
    });
  };

  return (
    <div className="animate-fade-up mx-auto flex max-w-3xl flex-col gap-4 pb-20 lg:pb-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleAttachPhoto}
        className="hidden"
      />

      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        backHref="/beranda"
        rightSlot={
          <div className="flex items-center gap-2">
            {turns.length > 0 && (
              <button
                type="button"
                disabled={isBusy}
                onClick={handleStartNewChat}
                className="inline-flex items-center gap-1 rounded-full border border-[#C8E6D0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#E6F4EA] disabled:opacity-50"
              >
                <MessageSquarePlus className="size-3.5" />
                <span className="hidden sm:inline">Chat Baru</span>
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E6B38]">
              <span className="size-2 animate-pulse rounded-full bg-[#2E9E53]" />
              {t.activeBadge}
            </span>
          </div>
        }
      />

      {/* Active Agent Context + Safety Guardrail Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#C8E6D0] bg-white px-3.5 py-2.5 text-[11px] shadow-2xs">
        <div className="flex flex-wrap items-center gap-2 text-[#162619]">
          <MapPin className="size-3.5 shrink-0 text-[#1E6B38]" />
          {activeLand ? (
            <span>
              <strong>{activeLand.name}</strong> ({activeLand.variety}) •{" "}
              {activeLand.phase} •{" "}
              <span className="font-mono text-[10px] text-[#1E6B38]">
                BMKG {activeLand.kodeAdm4 ?? "32.08.09.1002"}
              </span>
            </span>
          ) : (
            <span className="text-[#546658]">Belum ada lahan aktif</span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
          <ShieldCheck className="size-3" />
          <span>Guardrail PHT: Tanpa Dosis Pestisida Kimia</span>
        </span>
      </div>

      {/* Active Land Selector */}
      {realLands.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          {realLands.map((land) => {
            const active = land.id === activeLand?.id;
            return (
              <button
                key={land.id}
                type="button"
                onClick={() => setActiveLandId(land.id)}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                  active
                    ? "bg-[#1E6B38] text-white"
                    : "border border-[#E2E8DF] bg-white text-[#546658] hover:border-[#C8E6D0]"
                }`}
              >
                {land.name}
              </button>
            );
          })}
        </div>
      )}

      {!activeLand && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#FCD34D] bg-[#FEF3C7]/60 px-4 py-3 text-[12px] text-[#78350F]">
          <span>
            Tambahkan minimal 1 lahan padi agar Agen AI dapat membaca cuaca
            BMKG, jadwal, dan riwayat sawah Anda.
          </span>
          <Link
            href="/lahan/tambah"
            className="inline-flex items-center gap-1 rounded-full bg-[#1E6B38] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#143D22]"
          >
            <Plus className="size-3" />
            <span>Tambah Lahan</span>
          </Link>
        </div>
      )}

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {quickPrompts.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isBusy || isLoadingHistory || !activeLand}
            onClick={() => sendMessage(q)}
            className="rounded-full border border-[#C8E6D0] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#1E6B38] shadow-xs transition-all hover:bg-[#E6F4EA] active:scale-95 disabled:opacity-50"
          >
            ✨ {q}
          </button>
        ))}
      </div>

      {/* Chat Turns */}
      <div className="space-y-5">
        {isLoadingHistory ? (
          <div className="flex items-center justify-center gap-2 rounded-[20px] border border-[#E2E8DF] bg-white py-8 text-[12.5px] font-medium text-[#546658]">
            <Loader2 className="size-4 animate-spin text-[#1E6B38]" />
            <span>Memuat riwayat percakapan...</span>
          </div>
        ) : turns.length === 0 ? (
          <div className="rounded-[20px] border border-dashed border-[#C8E6D0] bg-white p-8 text-center">
            <Sparkles className="mx-auto size-6 text-[#1E6B38]" />
            <p className="mt-2 text-[14px] font-bold text-[#162619]">
              Mulai Konsultasi Multimodal dengan Agen AI GoTani
            </p>
            <p className="mx-auto mt-1 max-w-md text-[12px] text-[#546658]">
              Ketik pertanyaan, gunakan suara (🎤), atau lampirkan foto daun (🖼️)
              untuk menganalisis cuaca BMKG, cek bentrok jadwal, dan mencari
              panduan PHT Hybrid RAG untuk {activeLand?.name ?? "lahan Anda"}.
            </p>
          </div>
        ) : (
          turns.map((turn) => {
            const allTurnApproved =
              turn.actions.length > 0 &&
              turn.actions.every((a) => a.approved);
            const activeSteps: ToolStep[] = turn.thinking
              ? THINKING_PIPELINE.slice(0, thinkingStage + 1).map(
                  (stage, idx) => ({
                    tool: stage.tool,
                    title: stage.title,
                    desc: stage.desc,
                    done: idx < thinkingStage,
                  })
                )
              : turn.steps;

            return (
              <div key={turn.id} className="animate-fade-up space-y-3">
                {/* User Message */}
                <div className="flex justify-end">
                  <div className="max-w-[85%] space-y-2 rounded-[18px] rounded-br-[4px] bg-[#1E6B38] px-3.5 py-3 text-[12.5px] leading-[18px] text-white sm:max-w-md">
                    {turn.userImagePreview && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={turn.userImagePreview}
                        alt="Lampiran foto daun petani"
                        className="max-h-44 w-full rounded-[12px] object-cover ring-1 ring-white/25"
                      />
                    )}
                    <p>{turn.userText}</p>
                  </div>
                </div>

                {/* Agentic Reasoning Card */}
                <section className="space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="size-4 text-[#1E6B38]" />
                      <span className="text-[12px] font-semibold text-[#143D22]">
                        {turn.thinking
                          ? "Agen GoTani sedang memanggil tools & menganalisis..."
                          : activeSteps.length > 0
                            ? `Jejak Eksekusi Agen AI (${activeSteps.length} langkah)`
                            : "Percakapan tersimpan"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {turn.replyText && preferences.voiceReply && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleSpeak(turn.id, turn.replyText!)
                          }
                          aria-label={
                            speakingTurnId === turn.id
                              ? "Hentikan suara"
                              : "Bacakan jawaban AI"
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                            speakingTurnId === turn.id
                              ? "bg-[#1E6B38] text-white"
                              : "bg-[#F6F8F4] text-[#1E6B38] hover:bg-[#E6F4EA]"
                          }`}
                        >
                          {speakingTurnId === turn.id ? (
                            <VolumeX className="size-3" />
                          ) : (
                            <Volume2 className="size-3" />
                          )}
                          <span>
                            {speakingTurnId === turn.id ? "Berhenti" : "Dengar"}
                          </span>
                        </button>
                      )}
                      <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                        {turn.duration}
                      </span>
                    </div>
                  </div>

                  {activeSteps.length > 0 && (
                    <div className="space-y-2">
                      {activeSteps.map((step, stepIdx) => {
                        const isFallback =
                          step.status === "fallback" || step.status === "error";
                        return (
                          <div
                            key={`${step.tool ?? step.title}-${stepIdx}`}
                            className={`flex items-start gap-2.5 rounded-[12px] border px-2.5 py-2 transition-colors ${
                              !step.done
                                ? "border-[#C8E6D0] bg-[#E6F4EA]/40"
                                : isFallback
                                  ? "border-[#FCD34D] bg-[#FEF3C7]/45"
                                  : "border-[#E2E8DF] bg-[#F6F8F4]"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex size-[22px] shrink-0 items-center justify-center rounded-full ${
                                !step.done
                                  ? "bg-[#E6F4EA] text-[#1E6B38]"
                                  : isFallback
                                    ? "bg-[#D97706] text-white"
                                    : "bg-[#1E6B38] text-white"
                              }`}
                            >
                              {!step.done ? (
                                <Loader2 className="size-3 animate-spin" />
                              ) : isFallback ? (
                                <AlertTriangle className="size-3" />
                              ) : (
                                <Check className="size-3" strokeWidth={3} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-[12px] font-semibold text-[#162619]">
                                    {step.title}
                                  </p>
                                  {step.tool && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-[#1E6B38] ring-1 ring-[#C8E6D0]">
                                      <Wrench className="size-2.5" />
                                      {step.tool}
                                    </span>
                                  )}
                                </div>
                                {step.durasiMs !== undefined && (
                                  <span className="font-mono text-[10px] font-medium text-[#546658]">
                                    {step.durasiMs} ms
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] leading-4 text-[#546658]">
                                {step.desc}
                              </p>
                              {step.sumber && (
                                <p className="text-[10px] font-medium text-[#1E6B38]">
                                  Sumber: {step.sumber}
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {turn.replyText && <RichAiText text={turn.replyText} />}

                  {turn.rujukPenyuluh && (
                    <div className="flex items-start gap-2 rounded-[12px] border border-[#FCD34D] bg-[#FEF3C7]/60 px-3 py-2 text-[11px] font-medium text-[#92400E]">
                      <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        Disarankan konsultasi langsung dengan Penyuluh Pertanian
                        Lapangan (PPL / POPT) kecamatan setempat sebelum
                        tindakan kimiawi.
                      </span>
                    </div>
                  )}
                </section>

                {/* Multi-Action Approval Card (Human-in-the-Loop) */}
                {turn.actions.length > 0 && (
                  <section className="animate-fade-up space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-3.5 sm:p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[13px] font-bold text-[#143D22]">
                        Rencana Aksi Siap Dijalankan ({turn.actions.length})
                      </h2>
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                        Persetujuan Petani
                      </span>
                    </div>

                    <div className="space-y-2">
                      {turn.actions.map((act) => {
                        const isReschedule = act.tipe === "ubah_jadwal";
                        return (
                          <div
                            key={act.id}
                            className="flex flex-wrap items-start justify-between gap-2 rounded-[14px] border border-[#C8E6D0] bg-white p-3"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${
                                  isReschedule
                                    ? "bg-[#FEF3C7] text-[#B45309]"
                                    : "bg-[#E6F4EA] text-[#1E6B38]"
                                }`}
                              >
                                <CalendarClock className="size-2.5" />
                                {isReschedule ? "Geser Jadwal" : "Jadwal Baru"}
                              </span>
                              <p className="text-[12.5px] font-semibold text-[#162619]">
                                {act.scheduleTitle}
                              </p>
                              <p className="flex items-center gap-1 text-[11px] font-medium text-[#1E6B38]">
                                {isReschedule ? (
                                  <>
                                    <span>
                                      {act.tanggalLama
                                        ? formatShortDayMonthId(act.tanggalLama)
                                        : "Tanggal lama"}
                                    </span>
                                    <ArrowRight className="size-3" />
                                    <span>
                                      {formatShortDayMonthId(act.tanggal)}
                                    </span>
                                  </>
                                ) : (
                                  <span>
                                    {formatShortDayMonthId(act.tanggal)} •
                                    Prioritas {act.prioritas}
                                  </span>
                                )}
                              </p>
                              {act.alasan && (
                                <p className="text-[10.5px] leading-4 text-[#546658]">
                                  {act.alasan}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={act.approved}
                              onClick={() => handleApproveAction(turn.id, act)}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-white transition-all active:scale-95 ${
                                act.approved
                                  ? "bg-[#2E9E53]"
                                  : "bg-[#1E6B38] hover:bg-[#143D22]"
                              }`}
                            >
                              {act.approved && <Check className="size-3" />}
                              <span>
                                {act.approved ? "Disetujui" : "Setujui"}
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {turn.actions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleApproveAllInTurn(turn)}
                          disabled={allTurnApproved}
                          className={`flex flex-1 items-center justify-center gap-1.5 rounded-[14px] px-3.5 py-2.5 text-[12px] font-semibold text-white transition-all active:scale-[0.98] ${
                            allTurnApproved
                              ? "bg-[#2E9E53]"
                              : "bg-[#143D22] hover:bg-[#0E2B18]"
                          }`}
                        >
                          {allTurnApproved && <Check className="size-3.5" />}
                          <span>
                            {allTurnApproved
                              ? "Semua Disetujui & Tersimpan"
                              : `Setujui & Jalankan Semua (${turn.actions.length})`}
                          </span>
                        </button>
                      )}
                      <Link
                        href="/jadwal"
                        className="rounded-[14px] border border-[#C8E6D0] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#F6F8F4]"
                      >
                        Lihat Jadwal
                      </Link>
                    </div>
                  </section>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Floating Multimodal + Voice Chat Input Bar */}
      <div className="sticky bottom-24 z-20 mt-2 space-y-2 lg:bottom-6">
        {attachedPreview && (
          <div className="flex items-center gap-2.5 rounded-[18px] border border-[#C8E6D0] bg-white px-3 py-2 shadow-md">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={attachedPreview}
              alt="Pratinjau lampiran foto"
              className="size-12 rounded-[10px] object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-[#162619]">
                {attachedFile?.name ?? "Foto tanaman terlampir"}
              </p>
              <p className="text-[10.5px] text-[#546658]">
                Akan dianalisis oleh Gemini Vision bersama pertanyaan Anda
              </p>
            </div>
            <button
              type="button"
              onClick={clearAttachment}
              aria-label="Hapus lampiran foto"
              className="rounded-full p-1 text-[#859689] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex h-14 items-center gap-1.5 rounded-[28px] border border-[#E2E8DF] bg-white py-2 pl-2.5 pr-2 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)]"
        >
          <button
            type="button"
            disabled={isBusy || isLoadingHistory || !activeLand}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Lampirkan foto tanaman"
            title="Lampirkan foto daun (Multimodal AI)"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
              attachedFile
                ? "bg-[#E6F4EA] text-[#1E6B38]"
                : "text-[#546658] hover:bg-[#F6F8F4] hover:text-[#1E6B38]"
            }`}
          >
            <ImagePlus className="size-[18px]" />
          </button>

          <button
            type="button"
            disabled={isBusy || isLoadingHistory || !activeLand}
            onClick={handleToggleVoiceInput}
            aria-label={isListening ? "Hentikan rekaman suara" : "Input suara"}
            title="Perintah suara (Bahasa Indonesia)"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
              isListening
                ? "animate-pulse bg-[#FEE2E2] text-[#DC2626]"
                : "text-[#546658] hover:bg-[#F6F8F4] hover:text-[#1E6B38]"
            }`}
          >
            {isListening ? (
              <MicOff className="size-[18px]" />
            ) : (
              <Mic className="size-[18px]" />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isBusy || isLoadingHistory || !activeLand}
            placeholder={
              isListening
                ? "Mendengarkan suara Anda..."
                : "Tanya cuaca, jadwal, PHT, atau kirim foto..."
            }
            className="min-w-0 flex-1 bg-transparent px-1 text-[12.5px] text-[#162619] outline-none placeholder:text-[#859689] disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={
              isBusy ||
              isLoadingHistory ||
              (!input.trim() && !attachedFile) ||
              !activeLand
            }
            aria-label="Kirim pesan"
            className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-white transition-all hover:bg-[#143D22] active:scale-95 disabled:opacity-50"
          >
            {isBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Send className="size-4" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AsistenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-12 text-[12.5px] text-[#546658]">
          <Loader2 className="mr-2 size-4 animate-spin text-[#1E6B38]" />
          <span>Memuat Agen AI GoTani...</span>
        </div>
      }
    >
      <AsistenPageContent />
    </Suspense>
  );
}
