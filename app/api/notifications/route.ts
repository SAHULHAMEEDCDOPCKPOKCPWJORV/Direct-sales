import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { sendCrmEmail } from "@/lib/mailer";
import { mapLegacyRole } from "@/lib/rbac";
import { loadStoredEmailSettings } from "@/lib/swelect-store";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("notifications", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();

    if (body.retryEmail && body.id) {
      const mailSettings = await loadStoredEmailSettings();
      if (isLocalPreview()) {
        const store = readPreviewStore();
        const notif = store.notifications.find((n) => n.id === body.id);
        if (!notif) return NextResponse.json({ error: "Notification not found" }, { status: 404 });
        const recipients = store.employees
          .filter(
            (e) =>
              e.status === "Active" &&
              ((notif.user_id && e.id === notif.user_id) ||
                (notif.target_role && e.role_code === notif.target_role))
          )
          .map((e) => e.email)
          .filter((e) => e.includes("@"));
        const delivery = await sendCrmEmail({
          to: recipients.length ? recipients : [auth.user.email],
          subject: `[SWELECT CRM] ${notif.title}`,
          title: notif.title,
          text: notif.message,
          settingsOverride: mailSettings,
        });
        notif.email_status = delivery.status;
        writePreviewStore(store);
        return NextResponse.json({ ok: delivery.ok, email_status: delivery.status, error: delivery.error });
      }

      const client = db();
      const { data: notif } = await client
        .from("notifications")
        .select("*")
        .eq("id", body.id)
        .maybeSingle();
      if (!notif) return NextResponse.json({ error: "Notification not found" }, { status: 404 });
      const { data: emps } = await client
        .from("employees")
        .select("id,email,role,role_code,status")
        .eq("status", "Active");
      const recipients = (emps || [])
        .filter(
          (e) =>
            (notif.user_id && e.id === notif.user_id) ||
            (notif.target_role && mapLegacyRole(e.role, e.role_code) === notif.target_role)
        )
        .map((e) => String(e.email || "").trim())
        .filter((e) => e.includes("@"));
      const delivery = await sendCrmEmail({
        to: recipients.length ? recipients : [auth.user.email],
        subject: `[SWELECT CRM] ${notif.title}`,
        title: notif.title,
        text: notif.message,
        settingsOverride: mailSettings,
      });
      await client
        .from("notifications")
        .update({ email_status: delivery.status })
        .eq("id", body.id);
      return NextResponse.json({ ok: delivery.ok, email_status: delivery.status, error: delivery.error });
    }

    if (isLocalPreview()) {
      const store = readPreviewStore();
      if (body.markAll) store.notifications.forEach((n) => (n.is_read = true));
      else if (body.id) {
        const t = store.notifications.find((n) => n.id === body.id);
        if (t) t.is_read = true;
      }
      writePreviewStore(store);
      return NextResponse.json({ ok: true });
    }
    const client = db();
    if (body.markAll) {
      if (auth.user.role_code === "SUPER_ADMIN") {
        await client.from("notifications").update({ is_read: true }).eq("is_read", false);
      } else {
        await client
          .from("notifications")
          .update({ is_read: true })
          .or(`user_id.eq.${auth.user.id},target_role.eq.${auth.user.role_code}`);
      }
    } else if (body.id) {
      await client.from("notifications").update({ is_read: true }).eq("id", body.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
