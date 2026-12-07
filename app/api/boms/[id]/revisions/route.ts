import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog, addNotification } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import type { BomStatus, CrmBomRevision } from "@/lib/swelect-types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("boms", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const { id: bomId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();

    if (isLocalPreview()) {
      const store = readPreviewStore();
      const bom = store.boms.find((b) => b.id === bomId && !b.deleted_at);
      if (!bom) throw new Error("BOM not found.");
      const nextRev = bom.current_revision + 1;
      const status = (body.status as BomStatus) || "Submitted";
      const revision: CrmBomRevision = {
        id: randomUUID(),
        bom_id: bomId,
        revision_number: nextRev,
        change_description: String(body.change_description || `Updated BOM Rev ${nextRev}`),
        assigned_designer: String(body.assigned_designer || bom.assigned_design_engineer || auth.user.id),
        submission_date: String(body.submission_date || now.slice(0, 10)),
        required_date: body.required_date ? String(body.required_date) : bom.required_completion_date,
        document_name: body.document_name ? String(body.document_name) : bom.document_name,
        status,
        created_at: now,
      };
      store.bom_revisions.unshift(revision);
      bom.current_revision = nextRev;
      bom.status = status;
      bom.updated_at = now;
      previewAddAuditLog(store, { user: auth.user, module: "boms", record_id: bom.id, action: "UPDATE", summary: `Added ${bom.bom_code} Rev ${nextRev}` });
      writePreviewStore(store);
      return NextResponse.json({ revision, bom }, { status: 201 });
    }
    const client = db();

    const { data: bom } = await client
      .from("boms")
      .select("*")
      .eq("id", bomId)
      .is("deleted_at", null)
      .single();
    if (!bom) throw new Error("BOM not found.");

    const nextRev = Number(bom.current_revision ?? 0) + 1;
    const status = (body.status as BomStatus) || "Submitted";

    const { data: revision, error } = await client
      .from("bom_revisions")
      .insert({
        bom_id: bomId,
        revision_number: nextRev,
        change_description: String(body.change_description || `Updated BOM Rev ${nextRev}`),
        assigned_designer: body.assigned_designer || bom.assigned_design_engineer || auth.user.id,
        submission_date: body.submission_date || now.slice(0, 10),
        required_date: body.required_date || bom.required_completion_date || null,
        document_name: body.document_name || bom.document_name || null,
        status,
        created_by: auth.user.email,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const { data: updatedBom } = await client
      .from("boms")
      .update({
        current_revision: nextRev,
        status,
        document_name: body.document_name || bom.document_name,
      })
      .eq("id", bomId)
      .select("*")
      .single();

    const { data: deal } = await client
      .from("deals")
      .select("sales_executive")
      .eq("id", bom.deal_id)
      .maybeSingle();

    if (status === "Submitted" || status === "Approved") {
      await addNotification({
        target_role: "SALES_EXECUTIVE",
        user_id: deal?.sales_executive || null,
        title: `BOM ${bom.bom_code} Rev ${nextRev} ${status}`,
        message: `${bom.bom_code} Revision ${nextRev} is now ${status}.`,
        event_type: "BOM_COMPLETED",
        related_module: "boms",
        related_id: bom.id,
      });
    } else if (status === "Revision Required" && bom.assigned_design_engineer) {
      await addNotification({
        user_id: bom.assigned_design_engineer,
        title: `BOM ${bom.bom_code} Revision Required`,
        message: `${bom.bom_code} Revision ${nextRev} flagged for revision: ${revision.change_description}`,
        event_type: "BOM_REVISION_REQUIRED",
        related_module: "boms",
        related_id: bom.id,
      });
    }

    await addAuditLog({
      user: auth.user,
      module: "boms",
      record_id: bom.id,
      action: "UPDATE",
      summary: `Added BOM ${bom.bom_code} Rev ${nextRev}`,
    });

    return NextResponse.json({ revision, bom: updatedBom }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
