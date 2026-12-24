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

export function requestBrowserLocation(): Promise<BrowserCoords> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      reject(
        new GeolocationError(
          "UNSUPPORTED",
          "Browser Anda tidak mendukung deteksi lokasi GPS."
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Number(position.coords.latitude.toFixed(6)),
          lon: Number(position.coords.longitude.toFixed(6)),
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(
            new GeolocationError(
              "DENIED",
              "Izin lokasi ditolak. Aktifkan izin lokasi di browser untuk mendeteksi cuaca sekitar Anda."
            )
          );
          return;
        }
        if (error.code === error.TIMEOUT) {
          reject(
            new GeolocationError(
              "TIMEOUT",
              "Waktu deteksi lokasi habis. Silakan coba lagi."
            )
          );
          return;
        }
        reject(
          new GeolocationError(
            "UNAVAILABLE",
            "Lokasi GPS sedang tidak tersedia. Pastikan layanan lokasi perangkat aktif."
          )
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  });
}
