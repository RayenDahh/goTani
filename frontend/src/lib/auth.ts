"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

export function mapSupabaseAuthError(error: unknown): string {
  const errObj = error as { code?: string; message?: string } | null;
  const code = (errObj?.code ?? "").toLowerCase();
  const message = (errObj?.message ?? "").toLowerCase();

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials")
  ) {
    return "Email atau password salah.";
  }

  if (
    code === "user_already_exists" ||
    message.includes("user already registered") ||
    message.includes("already exists")
  ) {
    return "Email sudah terdaftar.";
  }

  if (
    code === "weak_password" ||
    message.includes("password should be at least")
  ) {
    return "Password terlalu lemah. Gunakan minimal 8 karakter.";
  }

  if (
    code === "email_not_confirmed" ||
    message.includes("email not confirmed")
  ) {
    return "Email belum dikonfirmasi. Silakan cek kotak masuk email kamu.";
  }

  if (errObj?.message) {
    return errObj.message;
  }

  return "Terjadi kesalahan autentikasi. Silakan coba lagi.";
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const redirectTo = `${window.location.origin}/auth/callback`;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo,
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  });

  if (error) {
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
  } catch {
    // Abaikan jika sesi sudah berakhir
  }
}
