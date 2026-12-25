export interface ApiSuccessResponse<T> {
  status: "success";
  message?: string;
  data: T;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  detail: unknown;
}

export interface ApiErrorResponse {
  status: "error";
  error: ApiErrorPayload;
}

// 08-profil.json
export interface ProfilApi {
  user_id: string;
  email: string | null;
  nama_lengkap: string;
  nomor_telepon: string | null;
  bahasa: "id" | "en";
  foto_url: string | null;
  metode_masuk: "email" | "google";
  dibuat_pada: string;
}

export interface UpdateProfilPayload {
  nama_lengkap?: string;
  nomor_telepon?: string | null;
  bahasa?: "id" | "en";
  foto_url?: string | null;
}

// 03-profil-lahan-awal.json
export interface WilayahItemApi {
  kode: string;
  nama: string;
  lat: number | null;
  lon: number | null;
}

export interface WilayahResponseApi {
  induk_kode: string | null;
  tingkat: "provinsi" | "kabupaten" | "kecamatan" | "desa";
  wilayah: WilayahItemApi[];
}

export interface NearestWilayahApi {
  kode_adm4: string;
  desa: string;
  kecamatan_kode: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  lat: number;
  lon: number;
  jarak_km: number;
  di_dalam_kuningan: boolean;
}

export interface KecamatanKuninganItemApi {
  kode: string;
  nama: string;
  kode_adm4: string;
  desa_utama: string;
  lat: number | null;
  lon: number | null;
}

export interface LahanApi {
  lahan_id: string;
  nama_lahan: string;
  komoditas: string;
  varietas_padi: string | null;
  luas_lahan_m2: number;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  kode_adm4: string;
  lat: number | null;
  lon: number | null;
  tanggal_mulai_tanam: string;
  usia_hst: number;
  fase_tanam: string;
  estimasi_panen: string;
}

export interface CreateLahanPayload {
  nama_lahan: string;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  kode_adm4: string;
  lat?: number | null;
  lon?: number | null;
  luas_lahan_m2: number;
  komoditas?: string;
  varietas_padi: string;
  tanggal_mulai_tanam: string;
}

export interface CreateLahanResponseApi {
  lahan_id: string;
  estimasi_panen: string | null;
  jumlah_jadwal_awal: number;
}

export interface UpdateLahanPayload {
  nama_lahan?: string;
  luas_lahan_m2?: number;
  komoditas?: string;
  varietas_padi?: string;
  tanggal_mulai_tanam?: string | null;
  kode_adm4?: string | null;
  provinsi?: string;
  kabupaten?: string;
  kecamatan?: string;
  desa?: string;
  lat?: number | null;
  lon?: number | null;
  buat_ulang_jadwal_otomatis?: boolean;
}

// 05-jadwal.json
export type JenisAktivitasApi =
  | "pemupukan"
  | "pengairan"
  | "pengendalian_opt"
  | "pemantauan"
  | "panen"
  | "lainnya";

export type SumberJadwalApi =
  | "fase_tanam"
  | "diagnosa_ai"
  | "asisten_chat"
  | "asisten_ai"
  | "manual";
export type PrioritasApi = "rendah" | "sedang" | "tinggi";

export interface JadwalApi {
  jadwal_id: string;
  lahan_id: string;
  tanggal: string;
  aktivitas: string;
  jenis_aktivitas: JenisAktivitasApi | string;
  sumber: SumberJadwalApi | string;
  prioritas: PrioritasApi;
  status_selesai: boolean;
  catatan: string | null;
  diagnosa_id: string | null;
}

export interface CreateJadwalPayload {
  lahan_id: string;
  tanggal: string;
  aktivitas: string;
  jenis_aktivitas: JenisAktivitasApi | string;
  sumber: SumberJadwalApi;
  prioritas: PrioritasApi;
  catatan?: string | null;
  diagnosa_id?: string | null;
}

export interface UpdateJadwalPayload {
  tanggal?: string | null;
  aktivitas?: string | null;
  jenis_aktivitas?: string | null;
  prioritas?: PrioritasApi | null;
  status_selesai?: boolean;
  catatan?: string | null;
}

// 02-dashboard-cuaca-jadwal.json
export interface CuacaHariIniApi {
  lokasi?: string;
  kondisi: string;
  suhu_celcius: number;
  kelembapan_persen: number;
  curah_hujan_mm: number | null;
  peringatan_ai: string | null;
  sumber: string;
  diperbarui_pada: string;
}

export interface PrakiraanMendatangApi {
  tanggal: string;
  kondisi: string;
  suhu_min_celcius: number;
  suhu_max_celcius: number;
  curah_hujan_mm: number | null;
}

export interface CuacaKuninganApi {
  kode_adm4: string;
  lokasi: string;
  cuaca_hari_ini: CuacaHariIniApi;
  prakiraan_mendatang: PrakiraanMendatangApi[];
}

export interface DashboardApi {
  info_lahan: {
    lahan_id: string;
    nama_lahan: string;
    komoditas: string;
    varietas: string | null;
    luas_hektar: number;
    tanggal_tanam: string;
    usia_hst: number;
    fase_saat_ini: string;
    fase_label: string;
    estimasi_panen: string;
  };
  cuaca_hari_ini: CuacaHariIniApi | null;
  prakiraan_mendatang: PrakiraanMendatangApi[] | null;
  jadwal_mendatang: Array<{
    jadwal_id: string;
    tanggal: string;
    aktivitas: string;
    jenis_aktivitas: string;
    sumber: string;
    prioritas: PrioritasApi;
    status_selesai: boolean;
  }>;
}

// 01-diagnosa-tanaman.json
export interface DiagnosaRequestApi {
  lahan_id: string;
  image_url: string;
  fase_tanam?: string | null;
  usia_hst?: number | null;
  catatan_petani?: string | null;
}

export interface JejakToolApi {
  tool: string;
  label: string;
  status: "ok" | "fallback" | "error";
  durasi_ms: number;
  ringkasan: string;
  sumber: string | null;
}

export interface DiagnosaResponseApi {
  diagnosa_id: string;
  tanggal: string;
  hasil_deteksi: {
    nama_opt: string;
    opt_id: string;
    kategori: string;
    tingkat_keyakinan: number;
    status_keyakinan: "tinggi" | "sedang" | "rendah";
    perlu_foto_ulang: boolean;
    pesan_foto_ulang: string | null;
    rujuk_penyuluh: boolean;
    alasan_rujukan: string | null;
  };
  analisis_cuaca: {
    lokasi: string;
    kondisi: string;
    suhu_celcius: number;
    kelembapan_persen: number;
    curah_hujan_mm: number | null;
    sumber: string;
    diperbarui_pada: string;
    dampak_ke_tanaman: string;
  } | null;
  rekomendasi_pht: string[];
  saran_jadwal_baru: {
    judul_tugas: string;
    tanggal_disarankan: string;
    prioritas: PrioritasApi;
  } | null;
  jejak_tool?: JejakToolApi[];
  disclaimer: string;
}

// 04-riwayat-dan-log.json
export interface RiwayatDiagnosaItemApi {
  diagnosa_id: string;
  tanggal: string;
  nama_opt: string;
  opt_id: string;
  tingkat_keyakinan: number;
  thumbnail_url: string | null;
  status_penanganan: string;
}

export interface CatatanAktivitasItemApi {
  log_id: string;
  tanggal: string;
  jenis_aktivitas: string;
  judul: string;
  detail: string | null;
  catatan: string | null;
}

export interface RiwayatResponseApi {
  riwayat_diagnosa: RiwayatDiagnosaItemApi[];
  catatan_pupuk_aktivitas: CatatanAktivitasItemApi[];
}

export interface CreateLogPayload {
  lahan_id: string;
  tanggal: string;
  jenis_aktivitas: string;
  judul: string;
  detail?: string | null;
  catatan?: string | null;
  jadwal_id?: string | null;
}

// 06-asisten-chat.json
export interface AsistenChatRequestApi {
  lahan_id: string;
  percakapan_id?: string | null;
  pesan: string;
  image_url?: string | null;
}

export type AksiDisarankanApi =
  | {
      tipe: "buat_jadwal";
      data: {
        tanggal: string;
        aktivitas: string;
        jenis_aktivitas: string;
        prioritas: PrioritasApi;
        alasan?: string | null;
      };
    }
  | {
      tipe: "ubah_jadwal";
      data: {
        jadwal_id: string;
        tanggal_lama: string | null;
        tanggal_baru: string;
        aktivitas: string;
        prioritas: PrioritasApi;
        alasan: string | null;
      };
    };

export interface OptimasiJadwalResponseApi {
  ringkasan: string;
  konflik_terdeteksi: string[];
  aksi_disarankan: AksiDisarankanApi[];
  jejak_tool: JejakToolApi[];
  disclaimer: string;
}

export interface AsistenChatResponseApi {
  percakapan_id: string;
  balasan: {
    teks: string;
    tingkat_keyakinan: number | null;
    rujuk_penyuluh: boolean;
    aksi_disarankan: AksiDisarankanApi[];
  };
  jejak_tool?: JejakToolApi[];
  disclaimer: string;
}

export interface AsistenChatHistoryMessageApi {
  id: string;
  peran: "petani" | "asisten";
  teks: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AsistenChatHistoryResponseApi {
  percakapan_id: string | null;
  pesan: AsistenChatHistoryMessageApi[];
}
