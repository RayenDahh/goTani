"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { useGoTani } from "@/context/GoTaniContext";
import { useToast } from "@/components/ToastProvider";
import { isSupabaseConfigured, mapSupabaseAuthError } from "@/lib/auth";

export default function AuthCallbackPage() {
  const router = useRouter();
  const { refreshFromApi } = useGoTani();
  const { showToast } = useToast();
  const [statusText, setStatusText] = useState(
    "Menyelesaikan proses masuk dengan Google..."
  );

  useEffect(() => {
    let active = true;

    async function completeOAuth() {
      if (!isSupabaseConfigured()) {
        router.replace("/beranda");
        return;
      }

      try {
        const supabase = getSupabaseBrowserClient();
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code");
        const oauthError = params.get("error_description") || params.get("error");

        if (oauthError) {
          throw new Error(oauthError);
        }

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;

        if (!data.session) {
          throw new Error("Sesi Google tidak ditemukan. Silakan coba masuk lagi.");
        }

        if (!active) return;
        setStatusText("Menyinkronkan data lahan kamu...");
        await refreshFromApi();

        if (!active) return;
        showToast("Berhasil masuk dengan Google!");
        router.replace("/beranda");
        router.refresh();
      } catch (error) {
        if (!active) return;
        showToast(mapSupabaseAuthError(error));
        router.replace("/login");
      }
    }

    void completeOAuth();
    return () => {
      active = false;
    };
  }, [router, refreshFromApi, showToast]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8F4] px-5 text-center">
      <div className="flex flex-col items-center gap-3 rounded-[24px] border border-[#E2E8DF] bg-white px-8 py-7 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.08)]">
        <Loader2 className="size-7 animate-spin text-[#1E6B38]" />
        <p className="text-[14px] font-semibold text-[#162619]">{statusText}</p>
        <p className="text-[12px] text-[#546658]">Mohon tunggu sebentar...</p>
      </div>
    </div>
  );
}
