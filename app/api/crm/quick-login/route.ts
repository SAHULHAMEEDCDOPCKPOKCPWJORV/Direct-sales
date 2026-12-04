import { NextResponse } from "next/server";
import { isDemoAuth, SESSION_COOKIE, signSession } from "@/lib/session";
import { readDemoStore } from "@/lib/swelect-store";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { mapLegacyRole } from "@/lib/rbac";

export async function POST(req: Request) {
  if (!isDemoAuth()) {
    return NextResponse.json(
      { error: "Demo quick login is disabled when DEMO_AUTH=false." },
      { status: 403 }
    );
  }
  try {
    const { email } = await req.json();
    const normalizedEmail = String(email || "").trim().toLowerCase();
    let userId: string | undefined;
    let fullName = "";
    let roleCode = "SALES_EXECUTIVE";
    let userObj: Record<string, unknown> | null = null;

    if (isSupabaseConfigured()) {
      const { data: emp } = await db()
        .from("employees")
        .select("id,full_name,email,role,role_code,status")
        .eq("email", normalizedEmail)
        .maybeSingle();
      if (emp && emp.status === "Active") {
        userId = emp.id;
        fullName = emp.full_name;
        roleCode = mapLegacyRole(emp.role, emp.role_code);
        userObj = { ...emp, role: roleCode, role_code: roleCode };
      }
    }

    if (!userObj) {
      const store = readDemoStore();
      const emp = store.employees.find(
        (e) => e.email.toLowerCase() === normalizedEmail && e.status === "Active"
      );
      if (emp) {
        userId = emp.id;
        fullName = emp.full_name;
        roleCode = emp.role_code;
        userObj = emp as unknown as Record<string, unknown>;
      }
    }

    if (!userObj || !userId) {
      return NextResponse.json({ error: "Demo employee not found" }, { status: 404 });
    }
    const maxAge = 60 * 60 * 12;
    const token = await signSession({
      email: normalizedEmail,
      name: fullName,
      mode: isSupabaseConfigured() ? "supabase" : "demo",
      userId,
      roleCode,
      exp: Date.now() + maxAge * 1000,
    });
    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" || new URL(req.url).protocol === "https:";
    const res = NextResponse.json({ ok: true, user: userObj });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge,
    });
    return res;
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
