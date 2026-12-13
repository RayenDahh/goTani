"use client";

import { useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function UjiApiPage() {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState("Belum diuji.");

    async function testConnection() {
        setLoading(true);
        setResult("Menghubungi backend...");

        try {
            const supabase = getSupabaseBrowserClient();
            const { data, error } = await supabase.auth.getSession();

            if (error) throw error;

            if (!data.session?.access_token) {
                setResult("Sesi login tidak ditemukan. Silakan login ulang.");
                return;
            }

            const response = await fetch(
                "http://localhost:4000/api/v1/diagnosa",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({}),
                }
            );

            const body = await response.json();

            setResult(
                `HTTP ${response.status} — ${
                    body?.error?.code ?? body?.status ?? "Respons tidak dikenal"
                }`
            );
        } catch (error) {
            setResult(
                error instanceof Error
                    ? error.message
                    : "Gagal menghubungi backend."
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="mx-auto max-w-xl space-y-5 p-6">
            <h1 className="text-xl font-bold">Uji Koneksi GoTani API</h1>

            <p className="text-sm text-gray-600">
                Pengujian ini menggunakan sesi login aktif. Tidak menyimpan
                diagnosis dan tidak memanggil AI Agent.
            </p>

            <button
                onClick={testConnection}
                disabled={loading}
                className="rounded-xl bg-green-700 px-5 py-3 font-semibold text-white disabled:opacity-50"
            >
                {loading ? "Menguji..." : "Uji Autentikasi Backend"}
            </button>

            <div className="rounded-xl border p-4">
                <p className="text-sm font-medium">Hasil pengujian:</p>
                <p className="mt-2 font-semibold">{result}</p>
            </div>
        </main>
    );
}
