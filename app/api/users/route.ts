import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { ROLES } from "@/lib/rbac";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog, readDemoStore, writeDemoStore } from "@/lib/swelect-store";
import type { CrmUser, RoleCode } from "@/lib/swelect-types";

export async function POST(req: Request) {
  const auth = await requireApiPermission("users", "create");
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const roleCode = String(body.role_code || "SALES_EXECUTIVE") as RoleCode;
    const roleObj = ROLES.find((r) => r.code === roleCode) || ROLES[4];
    const now = new Date().toISOString();

    if (isSupabaseConfigured()) {
      const { data, error } = await db()
        .from("employees")
        .insert({
          full_name: String(body.full_name),
          email: String(body.email).trim().toLowerCase(),
          phone: String(body.phone || ""),
          department: String(body.department || "Direct Sales"),
          designation: String(body.designation || roleObj.name),
          role: roleObj.name,
          role_code: roleObj.code,
          region: String(body.region || "South - Tamil Nadu"),
          status: body.status === "Inactive" ? "Inactive" : "Active",
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      return NextResponse.json({ user: data }, { status: 201 });
    }

    const store = readDemoStore();
    const email = String(body.email || "").trim().toLowerCase();
    if (!email || !body.full_name) throw new Error("Full Name and Email are required.");
    if (store.employees.some((e) => e.email.toLowerCase() === email)) {
      throw new Error("An employee with this email already exists.");
    }
    const newEmp: CrmUser = {
      id: randomUUID(),
      emp_code: `EMP-${new Date().getFullYear()}-${String(1001 + store.employees.length).padStart(5, "0")}`,
      full_name: String(body.full_name),
      email,
      phone: String(body.phone || ""),
      role: roleObj.name,
      role_code: roleObj.code,
      role_name: roleObj.name,
      department: String(body.department || "Direct Sales"),
      designation: String(body.designation || roleObj.name),
      region: String(body.region || "Corporate HQ - Chennai"),
      status: body.status === "Inactive" ? "Inactive" : "Active",
      created_at: now,
      updated_at: now,
    };
    store.employees.push(newEmp);
    await addAuditLog(store, { user: auth.user, module: "users", record_id: newEmp.id, action: "CREATE", summary: `Added employee ${newEmp.full_name} (${newEmp.role_name})` });
    writeDemoStore(store);
    return NextResponse.json({ user: newEmp }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
