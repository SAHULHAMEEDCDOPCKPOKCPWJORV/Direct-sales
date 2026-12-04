import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { hasPermission, mapLegacyRole, ROLES } from "./rbac";
import { SESSION_COOKIE, verifySession, type Session } from "./session";
import { db, isSupabaseConfigured } from "./supabase";
import { readDemoStore } from "./swelect-store";
import type { CrmUser, ModuleName, PermissionAction } from "./swelect-types";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export async function getCurrentCrmUser(): Promise<CrmUser | null> {
  const session = await getSession();
  if (!session) return null;

  if (isSupabaseConfigured()) {
    const { data } = await db()
      .from("employees")
      .select("*")
      .eq("email", session.email.toLowerCase())
      .maybeSingle();

    if (data) {
      const roleCode = mapLegacyRole(data.role, data.role_code || session.roleCode);
      const roleObj = ROLES.find((r) => r.code === roleCode);
      return {
        id: data.id,
        emp_code: data.emp_code || "EMP-0001",
        full_name: data.full_name,
        email: data.email,
        phone: data.phone || "",
        role: data.role,
        role_code: roleCode,
        role_name: roleObj?.name || data.role,
        department: data.department || "Direct Sales",
        designation: data.designation || data.role,
        region: data.region || "Corporate HQ",
        status: data.status,
        created_at: data.created_at,
        updated_at: data.updated_at,
      };
    }
  }

  const store = readDemoStore();
  const matched = store.employees.find(
    (e) => e.email.toLowerCase() === session.email.toLowerCase() && e.status === "Active"
  );
  if (matched) return matched;

  // Fallback for arbitrary demo email login (password "123")
  const fallbackRoleCode = mapLegacyRole(undefined, session.roleCode || "SUPER_ADMIN");
  const fallbackRoleObj = ROLES.find((r) => r.code === fallbackRoleCode) || ROLES[0];
  return {
    id: session.userId || "emp-1",
    emp_code: "EMP-DEMO",
    full_name: session.name,
    email: session.email,
    phone: "",
    role: fallbackRoleObj.name,
    role_code: fallbackRoleObj.code,
    role_name: fallbackRoleObj.name,
    department: "Direct Sales",
    designation: fallbackRoleObj.name,
    region: "Corporate HQ - Chennai",
    status: "Active",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function requireApiPermission(
  module?: ModuleName,
  action?: PermissionAction
): Promise<
  | { user: CrmUser; error?: never }
  | { user?: never; error: NextResponse }
> {
  const user = await getCurrentCrmUser();
  if (!user || user.status !== "Active") {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  if (module && action && !hasPermission(user.role_code, module, action)) {
    return {
      error: NextResponse.json(
        {
          error: `Access denied: Role "${user.role_name}" does not have "${action}" permission on "${module}".`,
        },
        { status: 403 }
      ),
    };
  }
  return { user };
}
