"use server";

import { redirect } from "next/navigation";
import { db, isSupabaseConfigured } from "@/lib/supabase";

export type SetupState = { error?: string; name?: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** True only while no sign-in account exists yet. */
export async function needsFirstAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  const { data, error } = await db().rpc("needs_first_admin");
  if (error) return false;
  return data === true;
}

export async function createFirstAdmin(_prev: SetupState, form: FormData): Promise<SetupState> {
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (name.length < 2) return { error: "Enter your full name.", name, email };
  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address.", name, email };
  if (password.length < 8) return { error: "Password must be at least 8 characters.", name, email };
  if (password !== confirm) return { error: "The two passwords do not match.", name, email };

  if (!(await needsFirstAdmin())) {
    return { error: "Setup is already complete. Sign in instead." };
  }

  const { error } = await db().rpc("setup_first_admin", {
    p_name: name,
    p_email: email,
    p_password: password,
  });
  if (error) {
    return {
      error: error.message.includes("already")
        ? "Setup is already complete. Sign in instead."
        : "Could not create the account. Please try again.",
      name,
      email,
    };
  }

  redirect(`/login?setup=done`);
}
