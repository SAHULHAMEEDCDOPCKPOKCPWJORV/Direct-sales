import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import type { ModuleName } from "@/lib/swelect-types";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  const { id } = await context.params;
  const client = db();
  const { data: att } = await client
    .from("attachments")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();
  if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: blob, error } = await client.storage
    .from("swelect-crm-docs")
    .download(att.storage_path);
  if (error || !blob) return NextResponse.json({ error: "Missing in storage" }, { status: 404 });

  return new NextResponse(blob, {
    headers: {
      "Content-Type": att.file_type || "application/octet-stream",
      "Content-Disposition": `inline; filename="${att.file_name}"`,
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  const { id } = await context.params;
  const client = db();
  const { data: att } = await client
    .from("attachments")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();
  if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const mod = (att.module || "leads") as ModuleName;
  if (!hasPermission(auth.user.role_code, mod, "edit") && !hasPermission(auth.user.role_code, mod, "delete")) {
    return NextResponse.json(
      { error: `Access denied: Role "${auth.user.role_name}" cannot delete attachments in "${mod}".` },
      { status: 403 }
    );
  }

  await client.from("attachments").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await addAuditLog({
    user: auth.user,
    module: mod,
    record_id: att.record_id,
    action: "DELETE",
    summary: `Removed attachment ${att.file_name}`,
  });

  return NextResponse.json({ ok: true });
}
