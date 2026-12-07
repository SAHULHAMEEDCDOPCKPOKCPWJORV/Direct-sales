import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireApiPermission } from "@/lib/auth";
import { ROLES } from "@/lib/rbac";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { nextPreviewCode, readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import { isValidEmail, isValidMobile } from "@/lib/validation";
import type { CrmUser, RoleCode } from "@/lib/swelect-types";

export async function POST(req: Request) {
  const auth = await requireApiPermission("users", "create");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const roleCode = String(body.role_code || "SALES_EXECUTIVE") as RoleCode;
    const roleObj = ROLES.find((r) => r.code === roleCode) || ROLES[4];

    if (!fullName) throw new Error("Full Name is required.");
    if (!isValidEmail(email)) throw new Error("Enter a valid corporate email address.");
    if (phone && !isValidMobile(phone)) throw new Error("Enter a valid phone number.");
    if (password && password.length < 8) throw new Error("Initial password must be at least 8 characters.");

    if (isLocalPreview()) {
      const store = readPreviewStore();
      if (store.employees.some((e) => e.email.toLowerCase() === email)) {
        throw new Error("An employee with this email already exists.");
      }
      const now = new Date().toISOString();
      const newEmp: CrmUser = {
        id: randomUUID(),
        emp_code: nextPreviewCode(store, "EMP"),
        full_name: fullName,
        email,
        phone,
        role: roleObj.name,
        role_code: roleObj.code,
        role_name: roleObj.name,
        department: String(body.department || "Direct Sales"),
        designation: String(body.designation || roleObj.name),
        region: String(body.region || "Corporate HQ"),
        status: body.status === "Inactive" ? "Inactive" : "Active",
        created_at: now,
        updated_at: now,
      };
      store.employees.push(newEmp);
      previewAddAuditLog(store, { user: auth.user, module: "users", record_id: newEmp.id, action: "CREATE", summary: `Added employee ${newEmp.full_name} (${newEmp.role_name})` });
      writePreviewStore(store);
      return NextResponse.json({ user: newEmp }, { status: 201 });
    }

    let authNote = "Registered in employee directory";
    if (password) {
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!serviceKey) {
        throw new Error("SUPABASE_SERVICE_ROLE_KEY is required on the server to provision Supabase Auth login passwords.");
      }
      const adminClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: authErr } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, role_code: roleObj.code },
      });
      if (authErr && !authErr.message.toLowerCase().includes("already")) {
        throw new Error(`Supabase Auth creation failed: ${authErr.message}`);
      }
      authNote = "Supabase Auth credentials provisioned";
    }

    const { data, error } = await db()
      .from("employees")
      .insert({
        full_name: fullName,
        email,
        phone: phone || null,
        department: String(body.department || "Direct Sales"),
        designation: String(body.designation || roleObj.name),
        role: roleObj.name,
        role_code: roleObj.code,
        region: String(body.region || "Corporate HQ"),
        status: body.status === "Inactive" ? "Inactive" : "Active",
      })
      .select("*")
      .single();
    if (error) {
      throw new Error(
        error.code === "23505" ? "An employee with this email already exists." : error.message
      );
    }

    await addAuditLog({
      user: auth.user,
      module: "users",
      record_id: data.id,
      action: "CREATE",
      summary: `Added employee ${data.full_name} (${roleObj.name}) — ${authNote}`,
    });

    return NextResponse.json({ user: data, authNote }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
