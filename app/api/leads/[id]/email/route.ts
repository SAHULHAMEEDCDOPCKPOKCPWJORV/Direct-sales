import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog } from "@/lib/swelect-store";
import { previewAddAuditLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import { isValidEmail, isUuid } from "@/lib/validation";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("calls", "create");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const subjectInput = String(body.subject ?? "").trim();
    const messageInput = String(body.message ?? "").trim();
    const toOverride = String(body.to ?? "").trim().toLowerCase();

    if (!subjectInput) {
      return NextResponse.json({ error: "Email subject is required." }, { status: 400 });
    }
    if (!messageInput) {
      return NextResponse.json({ error: "Email message is required." }, { status: 400 });
    }

    let leadEmail = toOverride;
    let leadCode = "";
    let companyName = "";
    let customerId: string | null = null;

    if (isLocalPreview()) {
      const store = readPreviewStore();
      const lead = store.leads.find((l) => l.id === id);
      if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });
      leadEmail = toOverride || String(lead.email || "").trim().toLowerCase();
      if (!isValidEmail(leadEmail)) {
        return NextResponse.json(
          { error: "Lead does not have a valid email address." },
          { status: 400 }
        );
      }
      leadCode = lead.lead_code;
      companyName = lead.company_name;
      const now = new Date().toISOString();
      store.activities.unshift({
        id: crypto.randomUUID(),
        activity_type: "Emails",
        subject: `Email to ${leadEmail}: ${subjectInput}`,
        description: messageInput,
        related_module: "leads",
        lead_id: lead.id,
        due_date: now.slice(0, 10),
        priority: "Medium",
        status: "Completed",
        assigned_employee: auth.user.id,
        created_at: now,
        updated_at: now,
      });
      previewAddAuditLog(store, {
        user: auth.user,
        module: "leads",
        record_id: lead.id,
        action: "EMAIL",
        summary: `Prepared email to ${leadEmail} (${lead.lead_code})`,
      });
      writePreviewStore(store);
      const mailtoUrl = `mailto:${encodeURIComponent(leadEmail)}?subject=${encodeURIComponent(subjectInput)}&body=${encodeURIComponent(messageInput)}`;
      return NextResponse.json({ ok: true, deliveryMode: "mailto", to: leadEmail, mailtoUrl });
    }

    if (!isUuid(id)) {
      return NextResponse.json({ error: "Invalid Lead ID." }, { status: 400 });
    }

    const client = db();
    const { data: lead, error: leadErr } = await client
      .from("leads")
      .select("id,lead_code,company_name,email,customer_id")
      .eq("id", id)
      .maybeSingle();

    if (leadErr || !lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    leadEmail = toOverride || String(lead.email || "").trim().toLowerCase();
    if (!isValidEmail(leadEmail)) {
      return NextResponse.json(
        { error: "This Lead does not have a valid email address. Edit the Lead to add one first." },
        { status: 400 }
      );
    }
    leadCode = lead.lead_code;
    companyName = lead.company_name;
    customerId = lead.customer_id ?? null;

    let deliveryMode: "sent" | "mailto" = "mailto";
    let fromAddress = process.env.EMAIL_FROM || "";

    const { data: emailSetting } = await client
      .from("system_settings")
      .select("value")
      .eq("key", "email_notifications")
      .maybeSingle();

    const configuredFrom =
      emailSetting?.value && typeof emailSetting.value === "object"
        ? String((emailSetting.value as { fromAddress?: string }).fromAddress || "").trim()
        : "";
    if (configuredFrom && isValidEmail(configuredFrom)) {
      fromAddress = configuredFrom;
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const sender = fromAddress || "SWELECT CRM <onboarding@resend.dev>";
      const sendRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: sender,
          to: [leadEmail],
          reply_to: isValidEmail(auth.user.email) ? auth.user.email : undefined,
          subject: subjectInput,
          text: messageInput,
        }),
      });
      if (!sendRes.ok) {
        const errText = await sendRes.text();
        return NextResponse.json(
          { error: `Email dispatch failed: ${errText.slice(0, 200)}` },
          { status: 502 }
        );
      }
      deliveryMode = "sent";
    }

    const today = new Date().toISOString().slice(0, 10);
    await client.from("activities").insert({
      activity_type: "Email",
      subject: `Email to ${leadEmail}: ${subjectInput}`,
      description: messageInput,
      related_module: "leads",
      lead_id: lead.id,
      customer_id: customerId,
      due_date: today,
      priority: "Medium",
      status: "Completed",
      assigned_employee: isUuid(auth.user.id) ? auth.user.id : null,
      completed_at: new Date().toISOString(),
      created_by: auth.user.email,
    });

    await client.from("notifications").insert({
      user_id: isUuid(auth.user.id) ? auth.user.id : null,
      title: `Lead Email ${deliveryMode === "sent" ? "Sent" : "Logged"} · ${leadCode}`,
      message: `${deliveryMode === "sent" ? "Sent" : "Opened mail composer for"} ${companyName} (${leadEmail})`,
      event_type: "lead_email",
      related_module: "leads",
      related_id: lead.id,
      channel: "in_app",
      email_status: deliveryMode === "sent" ? `Sent to ${leadEmail}` : "Opened in Mail Client (mailto)",
    });

    await addAuditLog({
      user: auth.user,
      module: "leads",
      record_id: lead.id,
      action: "EMAIL",
      summary: `${deliveryMode === "sent" ? "Sent email" : "Logged email outreach"} to ${leadEmail} for ${leadCode}`,
    });

    const mailtoUrl = `mailto:${encodeURIComponent(leadEmail)}?subject=${encodeURIComponent(subjectInput)}&body=${encodeURIComponent(messageInput)}`;
    return NextResponse.json({
      ok: true,
      deliveryMode,
      to: leadEmail,
      mailtoUrl,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send lead email" },
      { status: 400 }
    );
  }
}
