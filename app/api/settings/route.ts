import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("settings", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
    if (isLocalPreview()) {
      const store = readPreviewStore();
      if (body.company_profile) store.settings.company_profile = { ...store.settings.company_profile, ...body.company_profile };
      if (body.sap_integration) store.settings.sap_integration = { ...store.settings.sap_integration, ...body.sap_integration };
      if (body.email_notifications) store.settings.email_notifications = { ...store.settings.email_notifications, ...body.email_notifications };
      if (body.workflow_rules) store.settings.workflow_rules = body.workflow_rules;
      previewAddAuditLog(store, { user: auth.user, module: "settings", action: "UPDATE", summary: "Updated SWELECT CRM settings" });
      writePreviewStore(store);
      return NextResponse.json({ ok: true });
    }
    const client = db();
    const allowedKeys = ["company_profile", "sap_integration", "email_notifications", "workflow_rules"];
    for (const [key, value] of Object.entries(body)) {
      if (!allowedKeys.includes(key)) continue;
      const { error } = await client.from("system_settings").upsert({
        key,
        value,
        updated_by: auth.user.email,
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
    }
    await addAuditLog({
      user: auth.user,
      module: "settings",
      action: "UPDATE",
      summary: `Updated SWELECT CRM settings (${Object.keys(body).filter((k) => allowedKeys.includes(k)).join(", ")})`,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
