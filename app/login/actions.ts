"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { SESSION_COOKIE, signSession } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { mapLegacyRole } from "@/lib/rbac";

export type LoginState = { error?: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const remember = form.get("remember") === "on";
  const nextRaw = String(form.get("next") ?? "");
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/dashboard";

  if (!EMAIL_RE.test(email)) return { error: "Enter a valid corporate email address.", email };
  if (!password) return { error: "Enter your password.", email };

  if (!isSupabaseConfigured() || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      error: "Supabase authentication is not configured. Contact your administrator.",
      email,
    };
  }

  const authClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } }
  );

  const { error } = await authClient.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Invalid email or password.", email };
  }

  const { data: emp, error: empErr } = await db()
    .from("employees")
    .select("id,full_name,status,role,role_code")
    .eq("email", email)
    .maybeSingle();

  if (empErr) {
    return { error: "Unable to verify employee directory. Contact your administrator.", email };
  }

  if (!emp || emp.status !== "Active") {
    return {
      error: "Your account is not active in the employee directory. Contact the Super Admin.",
      email,
    };
  }

  await db()
    .from("employees")
    .update({ last_login_at: new Date().toISOString() })
    .eq("id", emp.id);

  const roleCode = mapLegacyRole(emp.role, emp.role_code);
  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  const token = await signSession({
    email,
    name: emp.full_name,
    mode: "supabase",
    userId: emp.id,
    roleCode,
    exp: Date.now() + maxAge * 1000,
  });

  const hdrs = await headers();
  const isHttps = hdrs.get("x-forwarded-proto") === "https" || process.env.VERCEL === "1";
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    ...(remember ? { maxAge } : {}),
  });
  redirect(next);
}

export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
