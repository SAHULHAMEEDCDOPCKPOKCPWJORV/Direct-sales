import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { ROLES } from "@/lib/rbac";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { isValidMobile } from "@/lib/validation";
import type { RoleCode } from "@/lib/swelect-types";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("users", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured()) {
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
