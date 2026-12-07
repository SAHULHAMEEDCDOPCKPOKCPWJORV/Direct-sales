import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { getPreviewUploadDir, readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import type { ModuleName } from "@/lib/swelect-types";

const ALLOWED_MODULES = new Set<ModuleName>([
  "leads", "accounts", "contacts", "channel_partners", "calls", "deals",
  "site_surveys", "boms", "quotations", "orders", "projects", "milestones",
  "invoices", "collections",
]);

export async function POST(req: Request) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const mod = String(formData.get("module") || "general") as ModuleName;
    const recordId = String(formData.get("record_id") || "");
    if (!file || !recordId) {
      return NextResponse.json({ error: "File and record_id are required." }, { status: 400 });
    }

    const permModule: ModuleName = ALLOWED_MODULES.has(mod) ? mod : "leads";
    if (!hasPermission(auth.user.role_code, permModule, "edit") && !hasPermission(auth.user.role_code, permModule, "create")) {
      return NextResponse.json(
        { error: `Access denied: Role "${auth.user.role_name}" cannot upload attachments to "${permModule}".` },
        { status: 403 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const attachmentId = randomUUID();
    const storagePath = `${mod}/${recordId}/${attachmentId}-${safeName}`;

    if (isLocalPreview()) {
      const targetDir = path.join(getPreviewUploadDir(), mod, recordId);
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, `${attachmentId}-${safeName}`), buffer);
      const store = readPreviewStore();
      const attachment = {
        id: attachmentId,
        module: mod,
        record_id: recordId,
        file_name: file.name,
        file_type: file.type || "application/octet-stream",
        file_size_bytes: buffer.length,
        storage_path: storagePath,
        public_url: `/api/attachments/${attachmentId}`,
        uploaded_by: auth.user.full_name,
        created_at: new Date().toISOString(),
      };
      store.attachments.unshift(attachment);
      previewAddAuditLog(store, { user: auth.user, module: mod, record_id: recordId, action: "CREATE", summary: `Uploaded ${file.name}` });
      writePreviewStore(store);
      return NextResponse.json({ attachment }, { status: 201 });
    }

    const client = db();
    const { error: uploadErr } = await client.storage
      .from("swelect-crm-docs")
      .upload(storagePath, buffer, { contentType: file.type || "application/octet-stream" });
    if (uploadErr) throw new Error(uploadErr.message);

    const { data: attachment, error: dbErr } = await client
      .from("attachments")
      .insert({
        id: attachmentId,
        module: mod,
        record_id: recordId,
        file_name: file.name,
        file_type: file.type || "application/octet-stream",
        file_size_bytes: buffer.length,
        storage_path: storagePath,
        public_url: `/api/attachments/${attachmentId}`,
        uploaded_by: auth.user.full_name,
      })
      .select("*")
      .single();
    if (dbErr) throw new Error(dbErr.message);

    await addAuditLog({
      user: auth.user,
      module: mod,
      record_id: recordId,
      action: "CREATE",
      summary: `Uploaded attachment ${file.name}`,
    });

    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}
