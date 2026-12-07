import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { ROLES } from "@/lib/rbac";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import { isValidMobile } from "@/lib/validation";
import type { RoleCode } from "@/lib/swelect-types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("users", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const roleCode = body.role_code as RoleCode | undefined;
    const roleObj = roleCode ? ROLES.find((r) => r.code === roleCode) : undefined;
    if (body.phone && !isValidMobile(String(body.phone))) {
      throw new Error("Enter a valid phone number.");
    }

    if (isLocalPreview()) {
      const store = readPreviewStore();
      const emp = store.employees.find((e) => e.id === id);
      if (!emp) throw new Error("Employee not found.");
      if (body.full_name !== undefined) emp.full_name = String(body.full_name);
      if (body.phone !== undefined) emp.phone = String(body.phone);
      if (body.department !== undefined) emp.department = String(body.department);
      if (body.designation !== undefined) emp.designation = String(body.designation);
      if (body.region !== undefined) emp.region = String(body.region);
      if (body.status !== undefined) emp.status = body.status === "Inactive" ? "Inactive" : "Active";
      if (roleObj) {
        emp.role = roleObj.name;
        emp.role_code = roleObj.code;
        emp.role_name = roleObj.name;
      }
      emp.updated_at = new Date().toISOString();
      previewAddAuditLog(store, { user: auth.user, module: "users", record_id: id, action: "UPDATE", summary: `Updated employee ${emp.full_name}` });
      writePreviewStore(store);
      return NextResponse.json({ user: emp });
    }

    const payload: Record<string, unknown> = {
      full_name: body.full_name,
      phone: body.phone || null,
      department: body.department,
      designation: body.designation,
      region: body.region,
      status: body.status === "Inactive" ? "Inactive" : "Active",
    };
    if (roleObj) {
      payload.role = roleObj.name;
      payload.role_code = roleObj.code;
    }

    const { data, error } = await db()
      .from("employees")
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await addAuditLog({
      user: auth.user,
      module: "users",
      record_id: id,
      action: "UPDATE",
      summary: `Updated employee ${data.full_name} (${data.role})`,
    });

    return NextResponse.json({ user: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
