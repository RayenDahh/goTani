"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Loader2, LocateFixed, MapPin } from "lucide-react";
import { getNearestWilayah, getWilayah, type WilayahItemApi } from "@/api";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { getJakartaTodayIso } from "@/lib/date";
import { requestBrowserLocation } from "@/lib/geolocation";

const COMMODITIES = ["Padi", "Cabai", "Ubi Jalar", "Bawang"];
const DEFAULT_VARIETY_BY_COMMODITY: Record<string, string> = {
  Padi: "Ciherang",
  Cabai: "Rawit Merah",
  "Ubi Jalar": "Cilembu",
  Bawang: "Bima Brebes",
};

const FALLBACK_KECAMATAN: WilayahItemApi[] = [
  { kode: "32.08.09", nama: "Kuningan", lat: -6.9788, lon: 108.4771 },
  { kode: "32.08.18", nama: "Cigugur", lat: -6.9667, lon: 108.45 },
  { kode: "32.08.13", nama: "Cilimus", lat: -6.8794, lon: 108.4978 },
  { kode: "32.08.10", nama: "Ciawigebang", lat: -6.9686, lon: 108.5672 },
  { kode: "32.08.01", nama: "Kadugede", lat: -7.0114, lon: 108.4586 },
];

const FALLBACK_DESA: Record<string, WilayahItemApi[]> = {
  "32.08.09": [
    { kode: "32.08.09.1002", nama: "Kuningan", lat: -6.9788, lon: 108.4771 },
    { kode: "32.08.09.1005", nama: "Cijoho", lat: -6.9694, lon: 108.4819 },
    { kode: "32.08.09.2014", nama: "Ancaran", lat: -6.9765, lon: 108.5015 },
  ],
  "32.08.18": [
    { kode: "32.08.18.1001", nama: "Cigugur", lat: -6.9667, lon: 108.45 },
    { kode: "32.08.18.1004", nama: "Sukamulya", lat: -6.957, lon: 108.442 },
  ],
  "32.08.13": [
    { kode: "32.08.13.2015", nama: "Cilimus", lat: -6.8794, lon: 108.4978 },
    { kode: "32.08.13.2010", nama: "Bojong", lat: -6.867, lon: 108.492 },
  ],
  "32.08.10": [
    { kode: "32.08.10.2003", nama: "Ciawigebang", lat: -6.9686, lon: 108.5672 },
  ],
  "32.08.01": [
    { kode: "32.08.01.2005", nama: "Kadugede", lat: -7.0114, lon: 108.4586 },
  ],
};

export default function TambahLahanPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { addLand } = useGoTani();

  const [name, setName] = useState("Blok C - Padi Inpari");
  const [commodity, setCommodity] = useState("Padi");
  const [variety, setVariety] = useState("Ciherang");
  const [area, setArea] = useState("0.5 Ha");
  const [startDate, setStartDate] = useState(() => getJakartaTodayIso());
  const [aiMonitoring, setAiMonitoring] = useState(true);

  const [kecamatanList, setKecamatanList] =
    useState<WilayahItemApi[]>(FALLBACK_KECAMATAN);
  const [selectedKecKode, setSelectedKecKode] = useState("32.08.09");
  const [desaList, setDesaList] = useState<WilayahItemApi[]>(
    FALLBACK_DESA["32.08.09"]
  );
  const [selectedDesaKode, setSelectedDesaKode] = useState("32.08.09.1002");
  const [loadingDesa, setLoadingDesa] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lon: number } | null>(null);
  const pendingDesaKodeRef = useRef<string | null>(null);

  // Ambil daftar kecamatan Kab. Kuningan (32.08) dari backend jika tersedia
  useEffect(() => {
    let active = true;
    getWilayah("32.08")
      .then((res) => {
        if (!active || !res.wilayah?.length) return;
        setKecamatanList(res.wilayah);
        setSelectedKecKode(res.wilayah[0].kode);
      })
      .catch(() => {
        // Pakai fallback statis Kuningan jika backend offline
      });
    return () => {
      active = false;
    };
  }, []);

  // Ambil daftar desa/kelurahan berdasarkan kecamatan terpilih
  useEffect(() => {
    let active = true;
    setLoadingDesa(true);

    getWilayah(selectedKecKode)
      .then((res) => {
        if (!active) return;
        if (res.wilayah?.length) {
          setDesaList(res.wilayah);
          const pending = pendingDesaKodeRef.current;
          if (pending && res.wilayah.some((d) => d.kode === pending)) {
            setSelectedDesaKode(pending);
            pendingDesaKodeRef.current = null;
          } else {
            setSelectedDesaKode(res.wilayah[0].kode);
          }
        } else {
          const fallback =
            FALLBACK_DESA[selectedKecKode] ?? FALLBACK_DESA["32.08.09"];
          setDesaList(fallback);
          setSelectedDesaKode(fallback[0].kode);
        }
      })
      .catch(() => {
        if (!active) return;
        const fallback =
          FALLBACK_DESA[selectedKecKode] ?? FALLBACK_DESA["32.08.09"];
        setDesaList(fallback);
        setSelectedDesaKode(fallback[0].kode);
      })
      .finally(() => {
        if (active) setLoadingDesa(false);
      });

    return () => {
      active = false;
    };
  }, [selectedKecKode]);

  const selectedKec = kecamatanList.find((k) => k.kode === selectedKecKode);
  const selectedDesa = desaList.find((d) => d.kode === selectedDesaKode);

  const handleDetectGps = async () => {
    setDetectingGps(true);
    try {
      const coords = await requestBrowserLocation();
      setGpsCoords(coords);
      const nearest = await getNearestWilayah(coords.lat, coords.lon);
      pendingDesaKodeRef.current = nearest.kode_adm4;

      if (!kecamatanList.some((k) => k.kode === nearest.kecamatan_kode)) {
        setKecamatanList((prev) => [
          ...prev,
          {
            kode: nearest.kecamatan_kode,
            nama: nearest.kecamatan,
            lat: nearest.lat,
            lon: nearest.lon,
          },
        ]);
      }

      if (selectedKecKode === nearest.kecamatan_kode) {
        if (desaList.some((d) => d.kode === nearest.kode_adm4)) {
          setSelectedDesaKode(nearest.kode_adm4);
          pendingDesaKodeRef.current = null;
        }
      } else {
        setSelectedKecKode(nearest.kecamatan_kode);
      }

      showToast(
        `GPS terdeteksi: ${nearest.desa}, Kec. ${nearest.kecamatan} (${coords.lat}, ${coords.lon})`,
        "success"
      );
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "Gagal mendeteksi lokasi GPS.",
        "info"
      );
    } finally {
      setDetectingGps(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const desaNama = selectedDesa?.nama ?? "Kuningan";
    const kecNama = selectedKec?.nama ?? "Kuningan";
    const fullLocation = `${desaNama}, Kec. ${kecNama}, Kab. Kuningan`;

    addLand({
      name: name.trim() || `Blok Baru - ${commodity}`,
      commodity,
      variety: variety.trim() || (commodity === "Padi" ? "Ciherang" : commodity),
      area,
      location: fullLocation,
      kodeAdm4: selectedDesa?.kode || "32.08.09.1002",
      kecamatan: kecNama,
      desa: desaNama,
      lat: gpsCoords?.lat ?? selectedDesa?.lat ?? null,
      lon: gpsCoords?.lon ?? selectedDesa?.lon ?? null,
      startDate,
      aiMonitoring,
    });
    showToast(`Lahan "${name}" berhasil ditambahkan & dipantau Agen AI!`);
    router.push("/lahan");
  };

  return (
    <div className="animate-fade-up mx-auto max-w-xl">
      <PageHeader title="Tambah Lahan Baru" backHref="/lahan" />

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-6"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="field-name"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Nama Blok Lahan
          </label>
          <input
            id="field-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-[12px] font-semibold text-[#162619]">
            Komoditas Utama
          </span>
          <div className="flex flex-wrap gap-1.5">
            {COMMODITIES.map((item) => {
              const active = commodity === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setCommodity(item);
                    const defaultVars = Object.values(DEFAULT_VARIETY_BY_COMMODITY);
                    if (!variety.trim() || defaultVars.includes(variety.trim())) {
                      setVariety(DEFAULT_VARIETY_BY_COMMODITY[item] ?? "");
                    }
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all active:scale-95 ${
                    active
                      ? "bg-[#1E6B38] text-white"
                      : "border border-[#E2E8DF] bg-[#F6F8F4] text-[#546658] hover:border-[#C8E6D0]"
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="field-variety"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Varietas
            </label>
            <input
              id="field-variety"
              type="text"
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              placeholder="Contoh: Ciherang / Inpari 32"
              className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="field-area"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Estimasi Luas Lahan
            </label>
            <input
              id="field-area"
              type="text"
              required
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Contoh: 0.5 Ha atau 5000 m2"
              className="w-full rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
            />
          </div>
        </div>

        {/* Wilayah Kuningan (kode_adm4 untuk Cuaca BMKG) */}
        <div className="space-y-2.5 rounded-[16px] border border-[#C8E6D0] bg-[#F6F8F4]/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[12px] font-semibold text-[#162619]">
              <MapPin className="size-4 text-[#1E6B38]" />
              <span>Wilayah Lahan (Kab. Kuningan, Jawa Barat)</span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={detectingGps}
                onClick={handleDetectGps}
                className="inline-flex items-center gap-1 rounded-full bg-[#1E6B38] px-2.5 py-1 text-[10.5px] font-semibold text-white transition-colors hover:bg-[#143D22] disabled:opacity-60"
              >
                {detectingGps ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <LocateFixed className="size-3" />
                )}
                <span>{detectingGps ? "Mendeteksi..." : "Deteksi GPS"}</span>
              </button>
              <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-semibold text-[#1E6B38]">
                BMKG {selectedDesa?.kode ?? "32.08.09.1002"}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="field-kec"
                className="block text-[11px] font-semibold text-[#546658]"
              >
                Kecamatan
              </label>
              <select
                id="field-kec"
                value={selectedKecKode}
                onChange={(e) => setSelectedKecKode(e.target.value)}
                className="w-full rounded-[10px] border border-[#E2E8DF] bg-white px-3 py-2 text-[12.5px] font-medium text-[#162619] outline-none focus:border-[#1E6B38]"
              >
                {kecamatanList.map((k) => (
                  <option key={k.kode} value={k.kode}>
                    {k.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="field-desa"
                className="flex items-center justify-between text-[11px] font-semibold text-[#546658]"
              >
                <span>Desa / Kelurahan</span>
                {loadingDesa && (
                  <Loader2 className="size-3 animate-spin text-[#1E6B38]" />
                )}
              </label>
              <select
                id="field-desa"
                value={selectedDesaKode}
                disabled={loadingDesa}
                onChange={(e) => setSelectedDesaKode(e.target.value)}
                className="w-full rounded-[10px] border border-[#E2E8DF] bg-white px-3 py-2 text-[12.5px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] disabled:opacity-60"
              >
                {desaList.map((d) => (
                  <option key={d.kode} value={d.kode}>
                    {d.nama}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="field-date"
            className="block text-[12px] font-semibold text-[#162619]"
          >
            Tanggal Mulai Tanam
          </label>
          <div className="flex items-center gap-2 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
            <Calendar className="size-4 shrink-0 text-[#1E6B38]" />
            <input
              id="field-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-between py-1">
          <span className="text-[12.5px] font-semibold text-[#162619]">
            Aktifkan Pemantauan Agen AI
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={aiMonitoring}
            onClick={() => setAiMonitoring((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              aiMonitoring ? "bg-[#1E6B38]" : "bg-[#D4DDD1]"
            }`}
          >
            <span
              className={`inline-block size-4 transform rounded-full bg-white shadow transition-transform ${
                aiMonitoring ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <button
          type="submit"
          className="w-full rounded-[16px] bg-[#1E6B38] py-3.5 text-[13px] font-semibold text-white transition-all hover:bg-[#143D22] active:scale-[0.98]"
        >
          Simpan Lahan Baru
        </button>
      </form>
    </div>
  );
}
