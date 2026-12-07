import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("settings", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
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
