import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import {
  addAuditLog,
  addNotification,
  readDemoStore,
  writeDemoStore,
} from "@/lib/swelect-store";
import type { BomStatus, CrmBomRevision } from "@/lib/swelect-types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("boms", "edit");
  if (auth.error) return auth.error;

  try {
    const { id: bomId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();

    if (isSupabaseConfigured()) {
      const client = db();
      const { data: bom } = await client.from("boms").select("*").eq("id", bomId).single();
      if (!bom) throw new Error("BOM not found.");
      const nextRev = Number(bom.current_revision || 1) + 1;
      const { data: revision, error } = await client
        .from("bom_revisions")
        .insert({
          bom_id: bomId,
          revision_number: nextRev,
          change_description: body.change_description || "Updated BOM revision",
          assigned_designer: body.assigned_designer || bom.assigned_design_engineer,
          submission_date: body.submission_date || now.slice(0, 10),
          required_date: body.required_date || bom.required_completion_date,
          document_name: body.document_name,
          status: body.status || "Submitted",
          created_by: auth.user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await client
        .from("boms")
        .update({
          current_revision: nextRev,
          status: body.status || "Submitted",
          document_name: body.document_name || bom.document_name,
        })
        .eq("id", bomId);
      return NextResponse.json({ revision }, { status: 201 });
    }

    const store = readDemoStore();
    const bom = store.boms.find((b) => b.id === bomId && !b.deleted_at);
    if (!bom) throw new Error("BOM not found.");
    const nextRev = bom.current_revision + 1;
    const status = (body.status as BomStatus) || "Submitted";
    const revision: CrmBomRevision = {
      id: randomUUID(),
      bom_id: bomId,
      revision_number: nextRev,
      change_description: String(body.change_description || "BOM revision uploaded"),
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
    if (revision.document_name) bom.document_name = revision.document_name;
    bom.updated_at = now;

    if (status === "Submitted" || status === "Approved") {
      const deal = store.deals.find((d) => d.id === bom.deal_id);
      await addNotification(store, {
        target_role: "SALES_EXECUTIVE",
        user_id: deal?.sales_executive || null,
        title: `BOM ${bom.bom_code} Rev ${nextRev} ${status}`,
        message: `${bom.bom_code} Revision ${nextRev} is now ${status}.`,
        event_type: "BOM_COMPLETED",
        related_module: "boms",
        related_id: bom.id,
      });
    }
    await addAuditLog(store, { user: auth.user, module: "boms", record_id: bom.id, action: "UPDATE", summary: `Added BOM ${bom.bom_code} Rev ${nextRev}` });
    writeDemoStore(store);
    return NextResponse.json({ revision, bom }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
