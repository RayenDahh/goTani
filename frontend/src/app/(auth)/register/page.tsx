"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useGoTani } from "@/context/GoTaniContext";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { mapSupabaseAuthError, signInWithGoogle } from "@/lib/auth";

interface FormErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  general?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { refreshFromApi } = useGoTani();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = "Nama lengkap minimal 2 karakter.";
    }
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      nextErrors.email = "Masukkan alamat email yang valid.";
    }
    if (password.length < 8) {
      nextErrors.password = "Password minimal 8 karakter.";
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Konfirmasi password wajib diisi.";
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = "Password dan konfirmasi password harus sama.";
    }
    return nextErrors;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;

    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setIsLoading(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            nama_lengkap: name.trim(),
          },
        },
      });

      if (error) throw error;

      if (data.session) {
        await refreshFromApi();
        showToast("Akun berhasil dibuat! Selamat datang di GoTani.");
        router.replace("/beranda");
        router.refresh();
      } else {
        showToast(
          "Akun dibuat! Silakan cek email untuk konfirmasi lalu masuk.",
          "info"
        );
        router.replace("/login");
      }
    } catch (error) {
      const friendly = mapSupabaseAuthError(error);
      setErrors({ general: friendly });
      showToast(friendly);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    if (isGoogleLoading || isLoading) return;
    setErrors({});
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      const friendly = mapSupabaseAuthError(error);
      setErrors({ general: friendly });
      showToast(friendly);
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F8F4] px-5 py-6 lg:py-12">
      <div className="w-full max-w-[440px] space-y-4">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Kembali"
            className="flex size-[38px] items-center justify-center rounded-full border border-[#E2E8DF] bg-white text-[#162619] transition-colors hover:border-[#C8E6D0]"
          >
            <ArrowLeft className="size-[18px]" />
          </Link>
          <span className="text-[15px] font-bold text-[#162619]">
            Daftar Akun
          </span>
          <Link
            href="/bantuan"
            className="text-[12px] font-semibold text-[#1E6B38] hover:underline"
          >
            Bantuan
          </Link>
        </div>

        {/* Welcome Block */}
        <div className="space-y-1">
          <h1 className="text-[20px] font-bold text-[#162619]">
            Mulai Bertani Lebih Cerdas
          </h1>
          <p className="text-[12px] leading-[18px] text-[#546658]">
            Buat akun GoTani dengan Google atau email untuk mulai memantau lahan
            dan diagnosa tanaman berbasis AI.
          </p>
        </div>

        {/* Google Primary OAuth Button */}
        <button
          type="button"
          disabled={isGoogleLoading || isLoading}
          onClick={handleGoogleSignup}
          className="flex w-full items-center justify-center gap-2.5 rounded-[16px] border border-[#E2E8DF] bg-white px-4 py-3 text-[13px] font-semibold text-[#162619] shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] transition-colors hover:border-[#C8E6D0] hover:bg-[#FAFBF9] disabled:opacity-60"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-[#E6F4EA] text-[12px] font-extrabold text-[#1E6B38]">
            G
          </span>
          <span>
            {isGoogleLoading
              ? "Mengarahkan ke Google..."
              : "Daftar dengan Google"}
          </span>
        </button>

        {/* Divider */}
        <div className="flex items-center gap-2.5">
          <div className="h-px flex-1 bg-[#DCE4D8]" />
          <span className="text-[11px] text-[#859689]">
            atau daftar dengan email
          </span>
          <div className="h-px flex-1 bg-[#DCE4D8]" />
        </div>

        {/* Signup Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-3 rounded-[22px] border border-[#E2E8DF] bg-white p-4 shadow-[0px_4px_14px_0px_rgba(20,61,33,0.06)] sm:p-5"
        >
          {errors.general && (
            <div className="rounded-[12px] border border-[#FECACA] bg-[#FEE2E2]/70 px-3 py-2 text-[12px] font-medium text-[#B91C1C]">
              {errors.general}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="reg-name"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Nama Lengkap
            </label>
            <div className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <User className="size-4 shrink-0 text-[#859689]" />
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="Contoh: Pak Budi Santoso"
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
              />
            </div>
            {errors.name && (
              <p className="text-[11px] font-medium text-[#DC2626]">
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-email"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Alamat Email
            </label>
            <div className="flex items-center gap-2.5 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <Mail className="size-4 shrink-0 text-[#859689]" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="nama@email.com"
                className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
              />
            </div>
            {errors.email && (
              <p className="text-[11px] font-medium text-[#DC2626]">
                {errors.email}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-password"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Kata Sandi
            </label>
            <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <div className="flex flex-1 items-center gap-2.5">
                <Lock className="size-4 shrink-0 text-[#859689]" />
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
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
            {errors.password && (
              <p className="text-[11px] font-medium text-[#DC2626]">
                {errors.password}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reg-confirm-password"
              className="block text-[12px] font-semibold text-[#162619]"
            >
              Konfirmasi Kata Sandi
            </label>
            <div className="flex items-center justify-between gap-2 rounded-[12px] border border-[#E2E8DF] bg-[#F6F8F4] px-3 py-2.5 focus-within:border-[#1E6B38] focus-within:bg-white">
              <div className="flex flex-1 items-center gap-2.5">
                <Lock className="size-4 shrink-0 text-[#859689]" />
                <input
                  id="reg-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors((prev) => ({
                        ...prev,
                        confirmPassword: undefined,
                      }));
                    }
                  }}
                  placeholder="Ulangi kata sandi"
                  className="w-full bg-transparent text-[13px] font-medium text-[#162619] outline-none placeholder:text-[#859689]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={
                  showConfirmPassword
                    ? "Sembunyikan konfirmasi sandi"
                    : "Lihat konfirmasi sandi"
                }
                className="text-[#859689] hover:text-[#162619]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="text-[11px] font-medium text-[#DC2626]">
                {errors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading || isGoogleLoading}
            className="mt-1 w-full rounded-[16px] bg-[#1E6B38] px-4 py-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#143D22] disabled:opacity-60"
          >
            {isLoading ? "Mendaftarkan Akun..." : "Daftar & Aktifkan GoTani"}
          </button>
        </form>

        <div className="flex items-center justify-center gap-1 pt-1 text-[12px]">
          <span className="text-[#546658]">Sudah punya akun?</span>
          <Link
            href="/login"
            className="font-semibold text-[#1E6B38] hover:underline"
          >
            Masuk
          </Link>
        </div>
      </div>
    </div>
  );
}
