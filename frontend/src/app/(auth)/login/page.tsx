"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { mapSupabaseAuthError, signInWithGoogle } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { refreshFromApi } = useGoTani();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage("Masukkan alamat email yang valid.");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("Password minimal 8 karakter.");
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) throw error;
      if (!data.session) {
        throw new Error("Sesi login tidak berhasil dibuat.");
      }

      await refreshFromApi();
      showToast("Berhasil masuk ke GoTani!");
      router.replace("/beranda");
      router.refresh();
    } catch (error) {
      const friendly = mapSupabaseAuthError(error);
      setErrorMessage(friendly);
      showToast(friendly);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (isGoogleLoading || isLoading) return;
    setErrorMessage(null);
    setIsGoogleLoading(true);

    try {
      await signInWithGoogle();
    } catch (error) {
      const friendly = mapSupabaseAuthError(error);
      setErrorMessage(friendly);
      showToast(friendly);
      setIsGoogleLoading(false);
    }
  };

  const handleResetPassword = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showToast("Masukkan email kamu terlebih dahulu untuk reset sandi.", "info");
      return;
    }

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/login`,
      });
      if (error) throw error;
      showToast("Tautan reset sandi sudah dikirim ke email kamu.", "info");
    } catch (error) {
      showToast(mapSupabaseAuthError(error));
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
            Masuk dengan akun Google atau email untuk memantau lahan dan jadwal
            perawatanmu.
          </p>
        </div>

        {/* Google Primary OAuth Button */}
        <button
          type="button"
          disabled={isGoogleLoading || isLoading}
          onClick={handleGoogleLogin}
          className="flex w-full items-center justify-center gap-2.5 rounded-[16px] border border-[#E2E8DF] bg-white px-4 py-3.5 text-[13.5px] font-semibold text-[#162619] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-colors hover:border-[#C8E6D0] hover:bg-[#FAFBF9] disabled:opacity-60"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-[#E6F4EA] text-[12px] font-extrabold text-[#1E6B38]">
            G
          </span>
          <span>
            {isGoogleLoading ? "Mengarahkan ke Google..." : "Masuk dengan Google"}
          </span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-2.5">
          <div className="h-px flex-1 bg-[#DCE4D8]" />
          <span className="text-[11px] text-[#859689]">
            atau masuk dengan email
          </span>
          <div className="h-px flex-1 bg-[#DCE4D8]" />
        </div>

        {/* Login Form Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5"
        >
          {errorMessage && (
            <div className="rounded-[12px] border border-[#FECACA] bg-[#FEE2E2]/70 px-3 py-2 text-[12px] font-medium text-[#B91C1C]">
              {errorMessage}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Alamat Email
            </label>
            <div className="flex items-center gap-2.5 rounded-[14px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-3 focus-within:border-[#1E6B38] focus-within:bg-white">
              <Mail className="size-4 shrink-0 text-[#859689]" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Kata Sandi
            </label>
            <div className="flex items-center justify-between gap-2 rounded-[14px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-3 focus-within:border-[#1E6B38] focus-within:bg-white">
              <div className="flex flex-1 items-center gap-2.5">
                <Lock className="size-4 shrink-0 text-[#859689]" />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
                />
              </div>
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
              onClick={handleResetPassword}
              className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
            >
              Lupa sandi?
            </button>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            className="w-full rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#143D22] disabled:opacity-60"
          >
            {isLoading ? "Memproses..." : "Masuk ke GoTani"}
          </button>
        </form>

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
