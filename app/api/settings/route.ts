import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { createInitialSwelectSeed } from "@/lib/swelect-seed";
import { addAuditLog, readDemoStore, writeDemoStore } from "@/lib/swelect-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("settings", "edit");
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    if (isSupabaseConfigured()) {
      for (const [key, value] of Object.entries(body)) {
        await db().from("system_settings").upsert({
          key,
          value,
          updated_by: auth.user.email,
          updated_at: new Date().toISOString(),
        });
      }
      return NextResponse.json({ ok: true });
    }
    const store = readDemoStore();
    if (body.resetDemo === true) {
      writeDemoStore(createInitialSwelectSeed());
      return NextResponse.json({ ok: true, reset: true });
    }
    if (body.sap_integration) {
      store.settings.sap_integration = { ...store.settings.sap_integration, ...body.sap_integration };
    }
    if (body.workflow_rules) {
      store.settings.workflow_rules = body.workflow_rules;
    }
    await addAuditLog(store, { user: auth.user, module: "settings", action: "UPDATE", summary: "Updated SWELECT CRM settings" });
    writeDemoStore(store);
    return NextResponse.json({ ok: true, settings: store.settings });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
