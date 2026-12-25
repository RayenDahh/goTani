"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { isSupabaseConfigured } from "@/lib/auth";

const PUBLIC_APP_ROUTES = new Set(["/bantuan"]);

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isPublicRoute = PUBLIC_APP_ROUTES.has(pathname);
  const [status, setStatus] = useState<"checking" | "authorized">(
    isPublicRoute ? "authorized" : "checking"
  );

  useEffect(() => {
    // Izinkan halaman bantuan publik atau mode demo lokal tanpa Supabase
    if (isPublicRoute || !isSupabaseConfigured()) {
      setStatus("authorized");
      return;
    }

    let active = true;
    const supabase = getSupabaseBrowserClient();

    const checkSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;

        if (!data.session) {
          router.replace("/login");
          return;
        }
        setStatus("authorized");
      } catch {
        if (active) {
          router.replace("/login");
        }
      }
    };

    void checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (!session) {
        router.replace("/login");
      } else {
        setStatus("authorized");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router, pathname, isPublicRoute]);

  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F8F4]">
        <div className="flex flex-col items-center gap-2.5 text-[#1E6B38]">
          <Loader2 className="size-7 animate-spin" />
          <p className="text-[12.5px] font-semibold text-[#546658]">
            Memeriksa sesi akun...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
