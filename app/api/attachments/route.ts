import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import {
  addAuditLog,
  getDemoUploadDir,
  readDemoStore,
  writeDemoStore,
} from "@/lib/swelect-store";
import type { CrmAttachment } from "@/lib/swelect-types";

export async function POST(req: Request) {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const mod = String(formData.get("module") || "general");
    const recordId = String(formData.get("record_id") || "");
    if (!file || !recordId) {
      return NextResponse.json({ error: "File and record_id are required." }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const attachmentId = randomUUID();
    const storagePath = `${mod}/${recordId}/${attachmentId}-${safeName}`;

    if (isSupabaseConfigured()) {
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
      return NextResponse.json({ attachment }, { status: 201 });
    }

    const uploadDir = getDemoUploadDir();
    const targetDir = path.join(uploadDir, mod, recordId);
    fs.mkdirSync(targetDir, { recursive: true });
    fs.writeFileSync(path.join(targetDir, `${attachmentId}-${safeName}`), buffer);

    const store = readDemoStore();
    const attachment: CrmAttachment = {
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
    await addAuditLog(store, {
      user: auth.user,
      module: mod,
      record_id: recordId,
      action: "CREATE",
      summary: `Uploaded attachment ${file.name}`,
    });
    writeDemoStore(store);
    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 400 });
  }
}
