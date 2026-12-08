import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import {
  sanitizeEmailSettingsForClient,
  sendCrmEmail,
  verifyMailConnection,
  type StoredEmailSettings,
} from "@/lib/mailer";
import { addAuditLog, loadStoredEmailSettings } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import { isUuid } from "@/lib/validation";

export async function GET() {
  const auth = await requireApiPermission("settings", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }
  const stored = await loadStoredEmailSettings();
  return NextResponse.json({ email: sanitizeEmailSettingsForClient(stored) });
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = (await req.json()) as {
      action?: "verify" | "test" | "send";
      to?: string;
      cc?: string;
      subject?: string;
      message?: string;
      customer_name?: string;
      lead_id?: string;
      deal_id?: string;
      customer_id?: string;
    };

    const action = body.action || "send";

    if (action === "verify") {
      const auth = await requireApiPermission("settings", "edit");
      if (auth.error) return auth.error;
      const stored = await loadStoredEmailSettings();
      const result = await verifyMailConnection(stored);
      const now = new Date().toISOString();
      const nextSettings: StoredEmailSettings = {
        ...(stored || { provider: "none" }),
        lastVerifiedAt: result.ok ? now : stored?.lastVerifiedAt,
        lastError: result.ok ? "" : result.error || result.status,
      };
      if (isSupabaseConfigured()) {
        await db().from("system_settings").upsert({
          key: "email_notifications",
          value: nextSettings,
          updated_by: auth.user.email,
          updated_at: now,
        });
        await addAuditLog({
          user: auth.user,
          module: "settings",
          action: "VERIFY_MAIL",
          summary: result.ok
            ? `Verified mail connection (${result.status})`
            : `Mail connection check failed: ${result.error || result.status}`,
        });
      } else {
        const store = readPreviewStore();
        store.settings.email_notifications = nextSettings;
        previewAddAuditLog(store, {
          user: auth.user,
          module: "settings",
          action: "VERIFY_MAIL",
          summary: result.ok
            ? `Verified mail connection (${result.status})`
            : `Mail connection check failed: ${result.error || result.status}`,
        });
        writePreviewStore(store);
      }
      return NextResponse.json(
        { ok: result.ok, result, email: sanitizeEmailSettingsForClient(nextSettings) },
        { status: result.ok ? 200 : 400 }
      );
    }

    if (action === "test") {
      const auth = await requireApiPermission("settings", "edit");
      if (auth.error) return auth.error;
      const recipient = String(body.to || auth.user.email || "").trim();
      if (!recipient.includes("@")) {
        return NextResponse.json({ error: "Enter a valid test recipient email." }, { status: 400 });
      }
      const stored = await loadStoredEmailSettings();
      const delivery = await sendCrmEmail({
        to: recipient,
        subject: "SWELECT CRM — Mail Connection Test",
        title: "Mail Connection Verified",
        text: `This test email confirms that outbound email dispatch is properly connected for SWELECT CRM.\nTriggered by: ${auth.user.full_name} (${auth.user.email})\nTimestamp: ${new Date().toISOString()}`,
        meta: "SWELECT CRM Automated Mail Diagnostics",
        settingsOverride: stored,
      });
      return NextResponse.json({ ok: delivery.ok, delivery }, { status: delivery.ok ? 200 : 400 });
    }

    const auth = await requireApiPermission("calls", "create");
    if (auth.error) return auth.error;

    const to = String(body.to || "").trim();
    const subject = String(body.subject || "").trim();
    const message = String(body.message || "").trim();
    if (!to.includes("@")) {
      return NextResponse.json({ error: "Valid recipient email is required." }, { status: 400 });
    }
    if (!subject || !message) {
      return NextResponse.json({ error: "Subject and email message are required." }, { status: 400 });
    }

    const stored = await loadStoredEmailSettings();
    const delivery = await sendCrmEmail({
      to: to.split(",").map((x) => x.trim()).filter(Boolean),
      cc: body.cc ? String(body.cc).split(",").map((x) => x.trim()).filter(Boolean) : undefined,
      subject,
      title: subject,
      text: message,
      meta: `Sent by ${auth.user.full_name} (${auth.user.email})${body.customer_name ? ` · Customer: ${body.customer_name}` : ""}`,
      settingsOverride: stored,
    });

    if (!delivery.ok) {
      return NextResponse.json(
        { error: delivery.error || delivery.status, delivery },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();
    const activityRecord = {
      id: randomUUID(),
      activity_type: "Emails" as const,
      subject: `Email: ${subject}`,
      description: `To: ${to}${body.cc ? ` | CC: ${body.cc}` : ""}\n${message}`,
      due_date: nowIso.slice(0, 10),
      priority: "Medium" as const,
      status: "Completed" as const,
      lead_id: body.lead_id || null,
      deal_id: body.deal_id || null,
      customer_id: body.customer_id || null,
      assigned_employee: isUuid(auth.user.id) ? auth.user.id : null,
      completed_at: nowIso,
      created_by: auth.user.email,
      created_at: nowIso,
      updated_at: nowIso,
    };

    if (isSupabaseConfigured()) {
      await db().from("activities").insert(activityRecord);
      await addAuditLog({
        user: auth.user,
        module: "calls",
        record_id: activityRecord.id,
        action: "EMAIL_SENT",
        summary: `Sent CRM email "${subject}" to ${to}`,
      });
    } else {
      const store = readPreviewStore();
      store.activities.unshift({
        ...activityRecord,
        assigned_employee: auth.user.id,
      });
      previewAddAuditLog(store, {
        user: auth.user,
        module: "calls",
        record_id: activityRecord.id,
        action: "EMAIL_SENT",
        summary: `Sent CRM email "${subject}" to ${to}`,
      });
      writePreviewStore(store);
    }

    return NextResponse.json({ ok: true, delivery, activity: activityRecord });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Mail request failed" },
      { status: 400 }
    );
  }
}
