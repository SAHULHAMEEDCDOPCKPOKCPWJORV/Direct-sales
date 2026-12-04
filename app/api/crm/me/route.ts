import { NextResponse } from "next/server";
import { getCurrentCrmUser } from "@/lib/auth";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabase";
import { readDemoStore } from "@/lib/swelect-store";

export async function GET() {
  const user = await getCurrentCrmUser();
  const configured = isSupabaseConfigured();
  const demoEmployees = !configured
    ? readDemoStore().employees.filter((e) => e.status === "Active")
    : [];

  return NextResponse.json({
    backendMode: configured ? "supabase" : "demo",
    user,
    permissions: user ? ROLE_PERMISSIONS[user.role_code] || {} : {},
    demoAccounts: demoEmployees.map((e) => ({
      id: e.id,
      full_name: e.full_name,
      email: e.email,
      role_code: e.role_code,
      role_name: e.role_name,
      department: e.department,
    })),
  });
}
