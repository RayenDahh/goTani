"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, EyeOff, Lock, MessageCircle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useToast } from "@/components/ToastProvider";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [method, setMethod] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isLoading) return;

    setIsLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();

      const credentials =
        method === "email"
          ? { email: email.trim(), password }
          : {
              phone: `+62${phone.replace(/\D/g, "").replace(/^0/, "")}`,
              password,
            };

      if (method === "phone" && phone.replace(/\D/g, "").length < 8) {
        showToast("Nomor HP tidak valid.");
        return;
      }

      const { data, error } =
        await supabase.auth.signInWithPassword(credentials);

      if (error) throw error;

      if (!data.session) {
        throw new Error("Sesi login tidak berhasil dibuat.");
      }

      showToast("Berhasil masuk ke GoTani!");
      router.replace("/beranda");
      router.refresh();
    } catch (error) {
      console.error("Login gagal:", error);

      showToast(
        error instanceof Error
          ? error.message
          : "Gagal masuk. Silakan coba lagi."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8F4] px-5 py-6 lg:py-12">
      <div className="w-full max-w-[420px] space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Kembali ke Onboarding"
            className="flex size-[38px] items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] transition-colors hover:border-[#C8E6D0]"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
          <Link
            href="/bantuan"
            className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
          >
            Bantuan
          </Link>
        </div>

        {/* Brand Welcome Block */}
        <div className="space-y-2 pt-1">
          <div
            className="inline-flex size-12 items-center justify-center rounded-[14px] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.12)]"
            style={{
              backgroundImage:
                "linear-gradient(127deg, #143D22 0%, #2E9E53 72%)",
            }}
          >
            <BrandLogo variant="icon" size="md" />
          </div>
          <h1 className="text-[22px] font-bold text-[#162619]">
            Selamat Datang Kembali
          </h1>
          <p className="text-[12.5px] leading-[18px] text-[#546658]">
            Masuk ke akun GoTani agar Agen AI dapat membantu memantau lahan dan
            jadwal perawatanmu.
          </p>
        </div>

        {/* Auth Method Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-[14px] border border-[#E2E8DF] bg-white p-1">
          <button
            type="button"
            onClick={() => setMethod("phone")}
            className={`rounded-[10px] py-2.5 text-[12px] transition-colors ${
              method === "phone"
                ? "bg-[#E6F4EA] font-semibold text-[#1E6B38]"
                : "font-medium text-[#546658] hover:bg-[#F6F8F4]"
            }`}
          >
            Nomor HP
          </button>
          <button
            type="button"
            onClick={() => setMethod("email")}
            className={`rounded-[10px] py-2.5 text-[12px] transition-colors ${
              method === "email"
                ? "bg-[#E6F4EA] font-semibold text-[#1E6B38]"
                : "font-medium text-[#546658] hover:bg-[#F6F8F4]"
            }`}
          >
            Email
          </button>
        </div>

        {/* Login Form Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-[22px] border border-[#E2E8DF] bg-white p-[18px] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)]"
        >
          {method === "phone" ? (
            <div className="space-y-1.5">
              <label
                htmlFor="login-phone"
                className="block text-[12px] font-semibold text-[#162619]"
              >
                Nomor HP / WhatsApp
              </label>
              <div className="flex items-center gap-2.5 rounded-[14px] border border-[#C8E6D0] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
                <span className="rounded-[8px] bg-[#E6F4EA] px-2 py-1 text-[12px] font-semibold text-[#1E6B38]">
                  +62
                </span>
                <input
                  id="login-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="812-3456-7890"
                  className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-[12px] font-semibold text-[#162619]"
              >
                Alamat Email
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full rounded-[14px] border border-[#C8E6D0] bg-[#F6F8F4] px-3.5 py-2.5 text-[13px] font-medium text-[#162619] outline-none focus:border-[#1E6B38] focus:bg-white"
              />
            </div>
          )}

          {/* Password Field */}
          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Kata Sandi
            </label>
            <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <Lock className="size-4 shrink-0 text-[#859689]" />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan sandi" : "Lihat sandi"}
                className="text-[#859689] hover:text-[#162619]"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          {/* Options Row */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setRemember((prev) => !prev)}
              className="flex items-center gap-2 text-[12px] text-[#546658]"
            >
              <span
                className={`flex size-[18px] items-center justify-center rounded-[5px] border transition-colors ${
                  remember
                    ? "border-[#1E6B38] bg-[#1E6B38] text-white"
                    : "border-[#C8D4C5] bg-white"
                }`}
              >
                {remember && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span>Ingat saya</span>
            </button>
            <button
              type="button"
              onClick={() =>
                showToast("Tautan reset sandi dikirim ke WhatsApp kamu.", "info")
              }
              className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
            >
              Lupa sandi?
            </button>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="w-full rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#143D22]"
          >
            {isLoading ? "Memproses..." : "Masuk ke GoTani"}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-2.5">
          <div className="h-px flex-1 bg-[#DCE4D8]" />
          <span className="text-[11px] text-[#859689]">atau masuk cepat</span>
          <div className="h-px flex-1 bg-[#DCE4D8]" />
        </div>

        {/* Quick Login Row */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => showToast("Login Google belum diaktifkan.", "info")}
            className="flex items-center justify-center gap-2 rounded-[14px] border border-[#E2E8DF] bg-white py-3 text-[13px] font-semibold text-[#162619] transition-colors hover:border-[#C8E6D0]"
          >
            <span className="flex size-[18px] items-center justify-center rounded-full bg-[#F6F8F4] text-[11px] font-extrabold text-[#1E6B38]">
              G
            </span>
            <span>Google</span>
          </button>
          <button
            type="button"
            onClick={() => showToast("Login WhatsApp belum diaktifkan.", "info")}
            className="flex items-center justify-center gap-2 rounded-[14px] border border-[#C8E6D0] bg-[#E6F4EA] py-3 text-[13px] font-semibold text-[#1E6B38] transition-colors hover:bg-[#d7eedc]"
          >
            <MessageCircle className="size-[18px]" />
            <span>WhatsApp</span>
          </button>
        </div>

        {/* Signup Prompt */}
        <div className="flex items-center justify-center gap-1 pt-1 text-[12px]">
          <span className="text-[#546658]">Belum punya akun?</span>
          <Link
            href="/register"
            className="font-semibold text-[#1E6B38] hover:underline"
          >
            Daftar Sekarang
          </Link>
        </div>
      </div>
    </div>
  );
}
