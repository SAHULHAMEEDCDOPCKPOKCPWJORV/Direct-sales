"use client";

import React, { useMemo, useState } from "react";
import { Bell, CheckCheck, Mail, MailWarning } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmBadge, CrmPageHeader } from "@/components/SwelectUi";
import { formatDateTime } from "@/lib/swelect-utils";

export default function NotificationsPage() {
  const { data, refresh, notifyToast, navigateWithFilter } = useSwelect();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const items = useMemo(() => {
    if (!data) return [];
    return filter === "unread" ? data.notifications.filter((n) => !n.is_read) : data.notifications;
  }, [data, filter]);

  if (!data) return null;

  const modulePathMap: Record<string, string> = {
    leads: "/leads",
    deals: "/deals",
    calls: "/calls",
    site_surveys: "/site-surveys",
    boms: "/boms",
    quotations: "/quotations",
    orders: "/orders",
    projects: "/projects",
    milestones: "/milestones",
    invoices: "/invoices",
    collections: "/collections",
  };

  async function markRead(id?: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    if (res.ok) {
      if (!id) notifyToast("success", "All notifications marked as read.");
      await refresh();
    }
  }

  const emailStatus = data.settings?.email_notifications?.status || "SMTP / Resend Not Configured";

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Notification Centre"
        subtitle="Real-time alerts for Leads, Follow-ups, Site Surveys, BOMs, Quotations, Orders, Milestones & Collections"
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setFilter((f) => (f === "all" ? "unread" : "all"))} className="btn-secondary text-xs">
              {filter === "all" ? "Show Unread Only" : "Show All"}
            </button>
            <button type="button" onClick={() => markRead()} className="btn-primary bg-navy-900 text-xs hover:bg-navy-800">
              <CheckCheck className="h-4 w-4" />Mark All Read
            </button>
          </div>
        }
      />

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
        <div className="flex items-center gap-2.5">
          <MailWarning className="h-4 w-4 text-amber-600" />
          <span><strong>Email Notification Delivery:</strong> {emailStatus}</span>
        </div>
        <span className="text-slate-500">Set <code>SMTP_HOST</code> or <code>RESEND_API_KEY</code> to enable outbound emails.</span>
      </div>

      <div className="card divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            <Bell className="mx-auto mb-2 h-8 w-8 opacity-30" />
            No notifications to display.
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={async () => {
                if (!n.is_read) await markRead(n.id);
                if (n.related_module && modulePathMap[n.related_module]) {
                  navigateWithFilter(modulePathMap[n.related_module]);
                }
              }}
              className={`flex cursor-pointer flex-col justify-between gap-3 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-center ${!n.is_read ? "bg-blue-50/40" : ""}`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />}
                  <span className="text-sm font-bold text-slate-900">{n.title}</span>
                  <CrmBadge status={n.event_type} />
                </div>
                <p className="text-xs text-slate-600">{n.message}</p>
                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span>{formatDateTime(n.created_at)}</span>
                  <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />Email: {n.email_status}</span>
                </div>
              </div>
              {n.related_module && <span className="shrink-0 text-xs font-semibold text-blue-700">Open {n.related_module.replace("_", " ")} →</span>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
