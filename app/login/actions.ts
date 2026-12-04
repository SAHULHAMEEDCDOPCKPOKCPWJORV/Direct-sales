"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { SESSION_COOKIE, isDemoAuth, signSession } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { readDemoStore } from "@/lib/swelect-store";
import { mapLegacyRole } from "@/lib/rbac";

export type LoginState = { error?: string; email?: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DEMO_PASSWORD = "123";

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const remember = form.get("remember") === "on";
  const nextRaw = String(form.get("next") ?? "");
  const next = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/dashboard";

  if (!EMAIL_RE.test(email)) return { error: "Enter a valid email address.", email };
  if (!password) return { error: "Enter your password.", email };

  let name = email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  let mode: "demo" | "supabase" = "demo";
  let userId: string | undefined;
  let roleCode: string | undefined;

  if (isDemoAuth()) {
    if (password !== DEMO_PASSWORD && password !== "Swelect@2026") {
      return { error: "Invalid email or password (Demo password: 123).", email };
    }
    if (!isSupabaseConfigured()) {
      const store = readDemoStore();
      const matched = store.employees.find((e) => e.email.toLowerCase() === email);
      if (matched) {
        name = matched.full_name;
        userId = matched.id;
        roleCode = matched.role_code;
      }
    }
  } else {
    if (!isSupabaseConfigured() || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      return { error: "Authentication is not configured. Contact the administrator.", email };
    }
    const authClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false } }
    );
    const { error } = await authClient.auth.signInWithPassword({ email, password });
    if (error) return { error: "Invalid email or password.", email };
    const { data: emp } = await db()
      .from("employees")
      .select("id,full_name,status,role,role_code")
      .eq("email", email)
      .maybeSingle();
    if (!emp || emp.status !== "Active") {
      return { error: "Your account is not active. Contact the administrator.", email };
    }
    name = emp.full_name;
    userId = emp.id;
    roleCode = mapLegacyRole(emp.role, emp.role_code);
    mode = "supabase";
  }

  if (isSupabaseConfigured() && !userId) {
    try {
      const { data: emp } = await db()
        .from("employees")
        .select("id,full_name,role,role_code")
        .eq("email", email)
        .maybeSingle();
      if (emp) {
        name = emp.full_name;
        userId = emp.id;
        roleCode = mapLegacyRole(emp.role, emp.role_code);
      }
    } catch {
      /* best-effort lookup */
    }
  }

  const maxAge = remember ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  const token = await signSession({
    email,
    name,
    mode,
    userId,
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
