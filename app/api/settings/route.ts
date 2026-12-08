import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { sanitizeEmailSettingsForClient, type StoredEmailSettings } from "@/lib/mailer";
import { addAuditLog, loadStoredEmailSettings } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";

function mergeEmailSettings(
  existing: StoredEmailSettings | null,
  incoming: Partial<StoredEmailSettings> & { clearCredentials?: boolean }
): StoredEmailSettings {
  const provider = incoming.provider || existing?.provider || "smtp";
  const nextPort = Number(incoming.smtpPort || existing?.smtpPort || 587);
  const clear = Boolean(incoming.clearCredentials);

  return {
    provider,
    enabled: incoming.enabled ?? existing?.enabled ?? true,
    fromAddress: (incoming.fromAddress ?? existing?.fromAddress ?? "").trim(),
    fromName: (incoming.fromName ?? existing?.fromName ?? "SWELECT CRM").trim(),
    smtpHost: (incoming.smtpHost ?? existing?.smtpHost ?? "").trim(),
    smtpPort: Number.isFinite(nextPort) && nextPort > 0 ? nextPort : 587,
    smtpSecure: incoming.smtpSecure ?? existing?.smtpSecure ?? nextPort === 465,
    smtpUser: (incoming.smtpUser ?? existing?.smtpUser ?? "").trim(),
    smtpPass: clear
      ? ""
      : incoming.smtpPass && incoming.smtpPass.trim()
        ? incoming.smtpPass
        : existing?.smtpPass || "",
    resendApiKey: clear
      ? ""
      : incoming.resendApiKey && incoming.resendApiKey.trim()
        ? incoming.resendApiKey.trim()
        : existing?.resendApiKey || "",
    lastVerifiedAt: existing?.lastVerifiedAt,
    lastError: "",
  };
}

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("settings", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
    const existingMail = await loadStoredEmailSettings();

    if (isLocalPreview()) {
      const store = readPreviewStore();
      if (body.company_profile) store.settings.company_profile = { ...store.settings.company_profile, ...body.company_profile };
      if (body.sap_integration) store.settings.sap_integration = { ...store.settings.sap_integration, ...body.sap_integration };
      if (body.email_notifications) {
        store.settings.email_notifications = mergeEmailSettings(
          store.settings.email_notifications,
          body.email_notifications
        );
      }
      if (body.workflow_rules) store.settings.workflow_rules = body.workflow_rules;
      previewAddAuditLog(store, {
        user: auth.user,
        module: "settings",
        action: "UPDATE",
        summary: body.email_notifications
          ? "Updated SWELECT CRM Mail / SMTP configuration"
          : "Updated SWELECT CRM settings",
      });
      writePreviewStore(store);
      return NextResponse.json({
        ok: true,
        email_notifications: sanitizeEmailSettingsForClient(store.settings.email_notifications),
      });
    }

    const client = db();
    const allowedKeys = ["company_profile", "sap_integration", "email_notifications", "workflow_rules"];
    for (const [key, value] of Object.entries(body)) {
      if (!allowedKeys.includes(key)) continue;
      const finalValue =
        key === "email_notifications" && value && typeof value === "object"
          ? mergeEmailSettings(
              existingMail,
              value as Partial<StoredEmailSettings> & { clearCredentials?: boolean }
            )
          : value;
      const { error } = await client.from("system_settings").upsert({
        key,
        value: finalValue,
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
    const updatedMail = await loadStoredEmailSettings();
    return NextResponse.json({
      ok: true,
      email_notifications: sanitizeEmailSettingsForClient(updatedMail),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
