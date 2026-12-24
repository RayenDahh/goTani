"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Paperclip, Send, Sparkles } from "lucide-react";
import {
  getLatestAsistenChat,
  isUuid,
  sendAsistenChat,
  type AsistenChatHistoryMessageApi,
} from "@/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { getUiText } from "@/lib/i18n";

interface ToolStep {
  title: string;
  desc: string;
  done: boolean;
}

interface ProposedAction {
  scheduleTitle: string;
  landName: string;
  lahanId?: string;
  tanggal?: string;
  prioritas?: "rendah" | "sedang" | "tinggi";
  jenisAktivitas?: string;
  time: string;
  dayNum: string;
  items: string[];
  approved: boolean;
}

interface ChatTurn {
  id: string;
  userText: string;
  duration: string;
  thinking: boolean;
  steps: ToolStep[];
  replyText?: string;
  action?: ProposedAction;
}

const INITIAL_TURNS: ChatTurn[] = [
  {
    id: "turn-init",
    userText:
      "Daun cabai Blok B mulai kuning, besok juga katanya hujan. Saya harus gimana?",
    duration: "1.8 dtk",
    thinking: false,
    steps: [
      {
        title: "Cek Prakiraan Cuaca Lokal",
        desc: "Hujan ringan 80% besok pukul 13:00 WIB",
        done: true,
      },
      {
        title: "Analisis Riwayat Blok B",
        desc: "Gejala awal Bercak Daun (Cercospora)",
        done: true,
      },
      {
        title: "Susun Rencana & Jadwal Ulang",
        desc: "Majukan semprot fungisida ke pagi ini",
        done: true,
      },
    ],
    action: {
      scheduleTitle: "Semprot Fungisida Nabati (Blok B)",
      landName: "Blok B - Cabai",
      time: "07:30",
      dayNum: "11",
      items: [
        "Jadwalkan semprot fungisida nabati hari ini pukul 07:30 WIB",
        "Tunda penyiraman besok otomatis saat hujan siang",
      ],
      approved: false,
    },
  },
];

const QUICK_PROMPTS = [
  "Besok boleh pupuk NPK di Blok A tidak?",
  "Buatkan jadwal cek hama Blok B besok pagi",
  "Rekomendasi perawatan padi saat musim hujan",
];

function buildAiPlan(prompt: string): {
  steps: ToolStep[];
  replyText: string;
  action: ProposedAction;
} {
  const lower = prompt.toLowerCase();
  if (lower.includes("pupuk")) {
    return {
      steps: [
        {
          title: "Cek Prakiraan Cuaca BMKG",
          desc: "Besok siang berpotensi hujan ringan 80% di Kuningan",
          done: false,
        },
        {
          title: "Ambil Data Fase Tanam Blok A",
          desc: "Padi Ciherang H-42 (Vegetatif Maksimum)",
          done: false,
        },
        {
          title: "Hitung Waktu Pemupukan Optimal",
          desc: "Disarankan tunda ke lusa pagi agar pupuk tidak tercuci hujan",
          done: false,
        },
      ],
      replyText:
        "Besok siang diperkirakan hujan ringan (80%). Sebaiknya pemupukan NPK Susulan Blok A digeser ke Jumat pagi pukul 07:30 WIB agar nutrisi terserap maksimal.",
      action: {
        scheduleTitle: "Pemupukan NPK Susulan Blok A (Digeser)",
        landName: "Blok A - Padi",
        time: "07:30",
        dayNum: "13",
        items: [
          "Geser Pemupukan NPK Blok A ke Jumat 13 Des pukul 07:30 WIB",
          "Aktifkan pengingat cuaca 2 jam sebelum pemupukan",
        ],
        approved: false,
      },
    };
  }

  if (lower.includes("hama") || lower.includes("blok b")) {
    return {
      steps: [
        {
          title: "Cek Riwayat Scan Blok B",
          desc: "Terdeteksi gejala awal Bercak Daun 1 jam lalu",
          done: false,
        },
        {
          title: "Cek Kelembapan Udara BMKG",
          desc: "Kelembapan tinggi (82%) memicu penyebaran spora",
          done: false,
        },
        {
          title: "Susun Jadwal Pemantauan",
          desc: "Jadwalkan inspeksi ulang daun besok pukul 07:00 WIB",
          done: false,
        },
      ],
      replyText:
        "Saya telah memeriksa riwayat Blok B. Karena kelembapan tinggi, sangat disarankan memantau ulang daun cabai besok pagi dan memisahkan daun yang berbercak.",
      action: {
        scheduleTitle: "Inspeksi Ulang Gejala Hama Blok B",
        landName: "Blok B - Cabai",
        time: "07:00",
        dayNum: "12",
        items: [
          "Tambahkan jadwal inspeksi ulang Blok B besok pukul 07:00 WIB",
          "Siapkan fitur Scan AI untuk membandingkan perkembangan daun",
        ],
        approved: false,
      },
    };
  }

  return {
    steps: [
      {
        title: "Cek Prakiraan Cuaca Lokal",
        desc: "Curah hujan menengah diprediksi 2 hari ke depan",
        done: false,
      },
      {
        title: "Cari Pengetahuan PHT (RAG)",
        desc: "Panduan drainase intermitten & pencegahan kresek padi",
        done: false,
      },
      {
        title: "Susun Rekomendasi Tindakan",
        desc: "Pengaturan saluran air & jadwal pemantauan berkala",
        done: false,
      },
    ],
    replyText:
      "Saat musim hujan, pastikan saluran pembuangan air sawah lancar agar lahan tidak tergenang terus-menerus dan tunda pemupukan Nitrogen berlebih.",
    action: {
      scheduleTitle: "Pengecekan Saluran Drainase Sawah",
      landName: "Blok A - Padi",
      time: "08:00",
      dayNum: "12",
      items: [
        "Jadwalkan pengecekan saluran drainase Blok A besok pukul 08:00 WIB",
        "Kirim peringatan otomatis jika curah hujan melebihi 10 mm",
      ],
      approved: false,
    },
  };
}

function mapStoredMessages(
  messages: AsistenChatHistoryMessageApi[],
  activeLand: { id: string; name: string } | undefined,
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
      });
      continue;
    }

    const turn = turns[turns.length - 1];
    if (!turn || turn.replyText) continue;
    turn.replyText = message.teks;

    const suggestions = message.metadata.aksi_disarankan;
    const firstSuggestion = Array.isArray(suggestions)
      ? suggestions.find(isScheduleSuggestion)
      : undefined;

    if (firstSuggestion) {
      const data = firstSuggestion.data;
      if (
        typeof data.tanggal === "string" &&
        typeof data.aktivitas === "string" &&
        typeof data.jenis_aktivitas === "string" &&
        (data.prioritas === "rendah" ||
          data.prioritas === "sedang" ||
          data.prioritas === "tinggi")
      ) {
        turn.action = {
          scheduleTitle: data.aktivitas,
          landName: activeLand?.name ?? "Lahan Aktif",
          lahanId: activeLand?.id,
          tanggal: data.tanggal,
          prioritas: data.prioritas,
          jenisAktivitas: data.jenis_aktivitas,
          time: "07:30",
          dayNum: data.tanggal.slice(8, 10),
          items: [
            `${data.aktivitas} (${data.tanggal})`,
            `Prioritas: ${data.prioritas}`,
          ],
          approved: false,
        };
      }
    }
  }

  return turns;
}

function isScheduleSuggestion(
  value: unknown,
): value is {
  tipe: "buat_jadwal";
  data: Record<string, unknown>;
} {
  if (typeof value !== "object" || value === null || !("data" in value)) {
    return false;
  }

  const data = value.data;
  return (
    "tipe" in value &&
    value.tipe === "buat_jadwal" &&
    typeof data === "object" &&
    data !== null &&
    !Array.isArray(data)
  );
}

export default function AsistenPage() {
  const { showToast } = useToast();
  const { language, lands, activeLandId, apiMode, addSchedule, recordAiAction } =
    useGoTani();
  const t = getUiText(language).asisten;
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [percakapanId, setPercakapanId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeLand = lands.find((l) => l.id === activeLandId) ?? lands[0];
  const activeLandName = activeLand?.name;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  useEffect(() => {
    if (apiMode !== "live") {
      setTurns(INITIAL_TURNS);
      setPercakapanId(null);
      setIsLoadingHistory(false);
      return;
    }

    if (!isUuid(activeLandId)) {
      setTurns([]);
      setPercakapanId(null);
      setIsLoadingHistory(false);
      return;
    }

    let cancelled = false;
    setTurns([]);
    setPercakapanId(null);
    setIsLoadingHistory(true);

    void getLatestAsistenChat(activeLandId)
      .then((history) => {
        if (cancelled) return;
        setPercakapanId(history.percakapan_id);
        setTurns(
          mapStoredMessages(history.pesan, {
            id: activeLandId ?? "",
            name: activeLandName ?? "Lahan Aktif",
          }),
        );
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          showToast(
            error instanceof Error
              ? error.message
              : "Riwayat percakapan gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingHistory(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiMode, activeLandId, activeLandName, showToast]);

  const runSimulatedTurn = (id: string, trimmed: string) => {
    const plan = buildAiPlan(trimmed);

    setTimeout(() => {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                steps: t.steps.map((s, idx) =>
                  idx === 0 ? { ...s, done: true } : s
                ),
              }
            : t
        )
      );
    }, 450);

    setTimeout(() => {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                steps: t.steps.map((s, idx) =>
                  idx <= 1 ? { ...s, done: true } : s
                ),
              }
            : t
        )
      );
    }, 950);

    setTimeout(() => {
      setTurns((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                thinking: false,
                duration: "1.4 dtk",
                steps: t.steps.map((s) => ({ ...s, done: true })),
                replyText: plan.replyText,
                action: plan.action,
              }
            : t
        )
      );
      setIsBusy(false);
    }, 1450);
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isBusy || isLoadingHistory) return;
    if (apiMode === "live" && !isUuid(activeLandId)) {
      showToast("Pilih atau tambahkan lahan sebelum menghubungi Agen AI.");
      return;
    }

    const id = `turn-${Date.now()}`;
    const fallbackPlan = buildAiPlan(trimmed);

    setInput("");
    setIsBusy(true);

    setTurns((prev) => [
      ...prev,
      {
        id,
        userText: trimmed,
        duration: "...",
        thinking: true,
        steps:
          apiMode === "live"
            ? [
                {
                  title: "Menghubungi Agen AI GoTani",
                  desc: "Menganalisis pertanyaan, data lahan, dan cuaca BMKG",
                  done: false,
                },
              ]
            : fallbackPlan.steps,
      },
    ]);

    if (apiMode === "live") {
      const startedAt = Date.now();
      try {
        const res = await sendAsistenChat({
          lahan_id: activeLandId,
          percakapan_id: percakapanId,
          pesan: trimmed,
        });

        setPercakapanId(res.percakapan_id);
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        const firstSchedule = res.balasan.aksi_disarankan?.find(
          (a) => a.tipe === "buat_jadwal"
        );

        const proposedAction: ProposedAction | undefined = firstSchedule
          ? {
              scheduleTitle: firstSchedule.data.aktivitas,
              landName: activeLand?.name ?? "Lahan Aktif",
              lahanId: activeLand?.id,
              tanggal: firstSchedule.data.tanggal,
              prioritas: firstSchedule.data.prioritas,
              jenisAktivitas: firstSchedule.data.jenis_aktivitas,
              time: "07:30",
              dayNum: firstSchedule.data.tanggal.slice(8, 10),
              items: [
                `${firstSchedule.data.aktivitas} (${firstSchedule.data.tanggal})`,
                `Prioritas: ${firstSchedule.data.prioritas}`,
              ],
              approved: false,
            }
          : undefined;

        setTurns((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  thinking: false,
                  duration: `${elapsed} dtk`,
                  steps: [
                    {
                      title: "Agen AI GoTani Selesai Menganalisis",
                      desc: res.disclaimer,
                      done: true,
                    },
                  ],
                  replyText: res.balasan.teks,
                  action: proposedAction,
                }
              : t
          )
        );
        setIsBusy(false);
        return;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Agen AI tidak dapat dihubungi.";
        setTurns((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  thinking: false,
                  duration: "Gagal",
                  steps: [
                    {
                      title: "Agen AI tidak dapat dihubungi",
                      desc: message,
                      done: false,
                    },
                  ],
                }
              : t
          )
        );
        showToast(message);
        setIsBusy(false);
        return;
      }
    }

    runSimulatedTurn(id, trimmed);
  };

  const handleApproveAction = (turnId: string, action: ProposedAction) => {
    addSchedule({
      lahanId: action.lahanId ?? activeLand?.id,
      tanggal: action.tanggal,
      dayNum: action.dayNum,
      time: action.time,
      title: action.scheduleTitle,
      subtitle: `${action.landName} (Disetujui dari Agen AI)`,
      landName: action.landName,
      activityType: action.jenisAktivitas || "Rekomendasi AI",
      status: "Terjadwal",
      accent: "#2E9E53",
      fromAi: true,
      prioritas: action.prioritas ?? "sedang",
      sumber: "asisten_ai",
    });
    recordAiAction(
      action.scheduleTitle,
      "Rencana Agen AI Disetujui",
      `${action.scheduleTitle} telah ditambahkan ke jadwal.`
    );
    setTurns((prev) =>
      prev.map((t) =>
        t.id === turnId && t.action
          ? { ...t, action: { ...t.action, approved: true } }
          : t
      )
    );
    showToast("Disetujui! Jadwal baru otomatis masuk ke halaman Jadwal.");
  };

  return (
    <div className="animate-fade-up mx-auto flex max-w-3xl flex-col gap-4 pb-20 lg:pb-6">
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        backHref="/beranda"
        rightSlot={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1.5 text-[11px] font-semibold text-[#1E6B38]">
            <span className="size-2 animate-pulse rounded-full bg-[#2E9E53]" />
            {t.activeBadge}
          </span>
        }
      />

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isBusy || isLoadingHistory}
            onClick={() => sendMessage(q)}
            className="rounded-full border border-[#C8E6D0] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#1E6B38] shadow-xs transition-all hover:bg-[#E6F4EA] active:scale-95 disabled:opacity-50"
          >
            ✨ {q}
          </button>
        ))}
      </div>

      {/* Chat Turns */}
      <div className="space-y-5">
        {turns.map((turn) => (
          <div key={turn.id} className="animate-fade-up space-y-3">
            {/* User Message */}
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-[18px] rounded-br-[4px] bg-[#1E6B38] px-3.5 py-3 text-[12.5px] leading-[18px] text-white sm:max-w-md">
                {turn.userText}
              </div>
            </div>

            {/* Agentic Reasoning Card */}
            <section className="space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-white p-3.5 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-4 text-[#1E6B38]" />
                  <span className="text-[12px] font-semibold text-[#143D22]">
                    {turn.thinking
                      ? "Agen GoTani sedang menganalisis..."
                      : turn.steps.length > 0
                        ? "Agen GoTani selesai menganalisis"
                        : "Percakapan tersimpan"}
                  </span>
                </div>
                <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                  {turn.duration}
                </span>
              </div>

              <div className="space-y-2">
                {turn.steps.map((step) => (
                  <div
                    key={step.title}
                    className={`flex items-center gap-2.5 rounded-[12px] border px-2.5 py-2 transition-colors ${
                      step.done
                        ? "border-[#E2E8DF] bg-[#F6F8F4]"
                        : "border-[#C8E6D0] bg-[#E6F4EA]/40"
                    }`}
                  >
                    <span
                      className={`flex size-[22px] shrink-0 items-center justify-center rounded-full ${
                        step.done
                          ? "bg-[#1E6B38] text-white"
                          : "bg-[#E6F4EA] text-[#1E6B38]"
                      }`}
                    >
                      {step.done ? (
                        <Check className="size-3" strokeWidth={3} />
                      ) : (
                        <Loader2 className="size-3 animate-spin" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-[#162619]">
                        {step.title}
                      </p>
                      <p className="text-[11px] text-[#546658]">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              {turn.replyText && (
                <p className="pt-1 text-[12px] leading-[18px] text-[#162619]">
                  {turn.replyText}
                </p>
              )}
            </section>

            {/* Action Approval Card (Human-in-the-Loop) */}
            {turn.action && (
              <section className="animate-fade-up space-y-2.5 rounded-[20px] border border-[#C8E6D0] bg-[#E6F4EA] p-3.5 sm:p-4">
                <h2 className="text-[13px] font-bold text-[#143D22]">
                  Rencana Aksi Siap Dijalankan
                </h2>

                <div className="space-y-2">
                  {turn.action.items.map((itemText, idx) => (
                    <div key={itemText} className="flex items-start gap-2">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#1E6B38] text-[10px] font-bold text-white">
                        {idx + 1}
                      </span>
                      <p className="text-[11.5px] leading-4 text-[#24472E]">
                        {itemText}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleApproveAction(turn.id, turn.action!)}
                    disabled={turn.action.approved}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-[14px] px-3.5 py-2.5 text-[12px] font-semibold text-white transition-all active:scale-[0.98] ${
                      turn.action.approved
                        ? "bg-[#2E9E53]"
                        : "bg-[#1E6B38] hover:bg-[#143D22]"
                    }`}
                  >
                    {turn.action.approved && <Check className="size-3.5" />}
                    <span>
                      {turn.action.approved
                        ? "Disetujui & Masuk Jadwal"
                        : "Setujui & Jalankan"}
                    </span>
                  </button>
                  <Link
                    href="/jadwal/tambah"
                    className="rounded-[14px] border border-[#C8E6D0] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#F6F8F4]"
                  >
                    Ubah
                  </Link>
                </div>
              </section>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Floating Chat Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="sticky bottom-24 z-20 mt-2 flex h-14 items-center gap-2.5 rounded-[28px] border border-[#E2E8DF] bg-white py-2 pl-3.5 pr-2 shadow-[0px_8px_24px_0px_rgba(20,61,33,0.14)] lg:bottom-6"
      >
        <Link
          href="/scan"
          aria-label="Lampirkan foto tanaman"
          className="flex size-8 shrink-0 items-center justify-center rounded-full text-[#546658] hover:bg-[#F6F8F4] hover:text-[#1E6B38]"
        >
          <Paperclip className="size-[18px]" />
        </Link>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isBusy || isLoadingHistory}
          placeholder="Beri perintah ke Agen AI..."
          className="flex-1 bg-transparent text-[12.5px] text-[#162619] outline-none placeholder:text-[#859689] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={isBusy || isLoadingHistory || !input.trim()}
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
  );
}
