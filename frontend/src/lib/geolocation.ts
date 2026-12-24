"use client";

export interface BrowserCoords {
  lat: number;
  lon: number;
}

export class GeolocationError extends Error {
  code: "UNSUPPORTED" | "DENIED" | "UNAVAILABLE" | "TIMEOUT";

  constructor(
    code: "UNSUPPORTED" | "DENIED" | "UNAVAILABLE" | "TIMEOUT",
    message: string
  ) {
    super(message);
    this.name = "GeolocationError";
    this.code = code;
  }
}

function getPositionOnce(
  options: PositionOptions
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function mapPositionError(error: GeolocationPositionError): GeolocationError {
  if (error.code === error.PERMISSION_DENIED) {
    return new GeolocationError(
      "DENIED",
      "Izin lokasi ditolak. Aktifkan izin lokasi di browser atau pilih kecamatan secara manual."
    );
  }
  if (error.code === error.TIMEOUT) {
    return new GeolocationError(
      "TIMEOUT",
      "Waktu deteksi lokasi habis. Anda bisa memilih kecamatan Kuningan secara manual."
    );
  }
  return new GeolocationError(
    "UNAVAILABLE",
    "Browser tidak dapat membaca lokasi perangkat (umum di Brave/desktop). Silakan pilih kecamatan Kuningan secara manual."
  );
}

export async function requestBrowserLocation(): Promise<BrowserCoords> {
  if (typeof window === "undefined" || !("geolocation" in navigator)) {
    throw new GeolocationError(
      "UNSUPPORTED",
      "Browser Anda tidak mendukung deteksi lokasi GPS."
    );
  }

  // Mulai dengan akurasi standar (Wi-Fi/CoreLocation) agar cepat & stabil di laptop/macOS,
  // lalu fallback ke high accuracy jika diperlukan (mis. perangkat mobile dengan GPS).
  try {
    const pos = await getPositionOnce({
      enableHighAccuracy: false,
      timeout: 8000,
      maximumAge: 600000,
    });
    return {
      lat: Number(pos.coords.latitude.toFixed(6)),
      lon: Number(pos.coords.longitude.toFixed(6)),
    };
  } catch (firstErr) {
    const geoErr = firstErr as GeolocationPositionError;
    if (geoErr?.code === geoErr?.PERMISSION_DENIED) {
      throw mapPositionError(geoErr);
    }

    try {
      const pos = await getPositionOnce({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 300000,
      });
      return {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lon: Number(pos.coords.longitude.toFixed(6)),
      };
    } catch (secondErr) {
      throw mapPositionError(secondErr as GeolocationPositionError);
    }
  }
}
