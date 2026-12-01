"use server";
import { createClient } from "@supabase/supabase-js";
import { headers } from "next/headers";

export type ResetState = { done?: boolean; error?: string };
export async function requestReset(_prev: ResetState, form: FormData): Promise<ResetState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a valid email address." };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && key) {
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    await createClient(url, key, { auth: { persistSession: false } }).auth.resetPasswordForEmail(email, { redirectTo: `${origin}/login` });
  }
  // Same answer whether or not the account exists.
  return { done: true };
}
