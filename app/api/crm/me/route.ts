import { NextResponse } from "next/server";
import { getCurrentCrmUser } from "@/lib/auth";
import { ROLE_PERMISSIONS } from "@/lib/rbac";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  const user = await getCurrentCrmUser();
  const configured = isSupabaseConfigured();

  return NextResponse.json({
    backendMode: configured ? "supabase" : "unconfigured",
    user,
    permissions: user ? ROLE_PERMISSIONS[user.role_code] || {} : {},
  });
}
