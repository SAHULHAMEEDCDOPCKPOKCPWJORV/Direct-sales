"use server";

import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

export type ResetState = {
  step?: "request" | "verify" | "done";
  email?: string;
  info?: string;
  error?: string;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function requestReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { step: "request", email, error: "Enter a valid email address." };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return { step: "request", email, error: "Supabase authentication is not configured." };
  }

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const client = createClient(url, key, { auth: { persistSession: false } });

  const { error } = await client.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/forgot-password`,
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("rate limit") || msg.includes("too many")) {
      return {
        step: "request",
        email,
        error: "Too many verification requests. Please wait a minute and try again.",
      };
    }
  }

  return {
    step: "verify",
    email,
    info: "If that email belongs to an active employee account, a verification code (OTP) and reset link have been sent.",
  };
}

export async function verifyCodeAndReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const code = String(form.get("code") ?? "").trim();
  const newPassword = String(form.get("password") ?? "");
  const confirmPassword = String(form.get("confirmPassword") ?? "");
  const accessToken = String(form.get("accessToken") ?? "").trim();
  const refreshToken = String(form.get("refreshToken") ?? "").trim();

  if (!EMAIL_RE.test(email) && !accessToken) {
    return { step: "verify", email, error: "Enter a valid email address." };
  }
  if (!accessToken && !/^\d{6,8}$/.test(code)) {
    return {
      step: "verify",
      email,
      error: "Enter the 6-digit verification code sent to your email.",
    };
  }
  if (newPassword.length < 8) {
    return {
      step: "verify",
      email,
      error: "New password must be at least 8 characters.",
    };
  }
  if (newPassword !== confirmPassword) {
    return {
      step: "verify",
      email,
      error: "Passwords do not match.",
    };
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return { step: "verify", email, error: "Supabase authentication is not configured." };
  }

  const client = createClient(url, key, { auth: { persistSession: false } });
  let sessionTokens: { access_token: string; refresh_token: string } | null = null;

  if (accessToken && refreshToken) {
    sessionTokens = { access_token: accessToken, refresh_token: refreshToken };
  } else {
    let verifyRes = await client.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (verifyRes.error || !verifyRes.data.session) {
      verifyRes = await client.auth.verifyOtp({ email, token: code, type: "email" });
    }
    if (verifyRes.error || !verifyRes.data.session) {
      return {
        step: "verify",
        email,
        error: "Invalid or expired verification code. Check your email or request a new code.",
      };
    }
    sessionTokens = {
      access_token: verifyRes.data.session.access_token,
      refresh_token: verifyRes.data.session.refresh_token,
    };
  }

  const { error: sessErr } = await client.auth.setSession(sessionTokens);
  if (sessErr) {
    return { step: "verify", email, error: "Recovery session expired. Request a new code." };
  }

  const { error: updateErr } = await client.auth.updateUser({ password: newPassword });
  if (updateErr) {
    return { step: "verify", email, error: updateErr.message };
  }

  return {
    step: "done",
    email,
    info: "Your password has been updated. You can now sign in with your new password.",
  };
}
