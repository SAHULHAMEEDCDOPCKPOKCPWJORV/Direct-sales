import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { getDemoUploadDir, readDemoStore, writeDemoStore } from "@/lib/swelect-store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  const { id } = await context.params;

  if (isSupabaseConfigured()) {
    const client = db();
    const { data: att } = await client.from("attachments").select("*").eq("id", id).is("deleted_at", null).single();
    if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const { data: blob, error } = await client.storage.from("swelect-crm-docs").download(att.storage_path);
    if (error || !blob) return NextResponse.json({ error: "Missing in storage" }, { status: 404 });
    return new NextResponse(blob, {
      headers: {
        "Content-Type": att.file_type || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${att.file_name}"`,
      },
    });
  }

  const store = readDemoStore();
  const att = store.attachments.find((a) => a.id === id && !a.deleted_at);
  if (!att) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const diskPath = path.join(getDemoUploadDir(), att.storage_path);
  if (!fs.existsSync(diskPath)) return NextResponse.json({ error: "File missing" }, { status: 404 });
  const bytes = fs.readFileSync(diskPath);
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": att.file_type || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${att.file_name}"`,
    },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  const { id } = await context.params;
  if (isSupabaseConfigured()) {
    await db().from("attachments").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    return NextResponse.json({ ok: true });
  }
  const store = readDemoStore();
  const att = store.attachments.find((a) => a.id === id);
  if (att) att.deleted_at = new Date().toISOString();
  writeDemoStore(store);
  return NextResponse.json({ ok: true });
}
