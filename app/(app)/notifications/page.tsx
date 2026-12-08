"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, CheckCircle2, Mail, MailWarning, RefreshCw, Settings } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmBadge, CrmPageHeader } from "@/components/SwelectUi";
import { formatDateTime } from "@/lib/swelect-utils";

export default function NotificationsPage() {
  const { data, refresh, notifyToast, navigateWithFilter } = useSwelect();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [retryingId, setRetryingId] = useState<string | null>(null);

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

  async function retryEmail(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    setRetryingId(id);
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, retryEmail: true }),
      });
      const json = await res.json();
      if (json.ok) {
        notifyToast("success", "Notification email sent.");
      } else {
        notifyToast("error", json.error || json.email_status || "Email dispatch failed.");
      }
      await refresh();
    } finally {
      setRetryingId(null);
    }
  }

  const mailCfg = data.settings?.email_notifications;
  const emailConnected = Boolean(mailCfg?.configured && mailCfg?.enabled !== false);
  const emailStatus = mailCfg?.status || "SMTP / Resend Not Configured";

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

      <div className={`card flex flex-wrap items-center justify-between gap-3 p-4 text-xs ${emailConnected ? "border-emerald-200 bg-emerald-50/40" : "border-amber-200 bg-amber-50/40"}`}>
        <div className="flex items-center gap-2.5">
          {emailConnected ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <MailWarning className="h-4 w-4 text-amber-600" />
          )}
          <div>
            <span><strong>Email Notification Delivery:</strong> {emailStatus}</span>
            {mailCfg?.fromAddress ? (
              <span className="ml-2 text-slate-500">From: <code>{mailCfg.fromAddress}</code></span>
            ) : null}
          </div>
        </div>
        <Link href="/settings?tab=mail" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-navy-900 hover:bg-slate-50">
          <Settings className="h-3.5 w-3.5" />{emailConnected ? "Manage Mail Config" : "Connect Mail Now →"}
        </Link>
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
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                  <span>{formatDateTime(n.created_at)}</span>
                  <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />Email: {n.email_status}</span>
                  {emailConnected && n.email_status !== "Sent" && (
                    <button
                      type="button"
                      disabled={retryingId === n.id}
                      onClick={(e) => retryEmail(e, n.id)}
                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <RefreshCw className={`h-3 w-3 ${retryingId === n.id ? "animate-spin" : ""}`} />
                      {retryingId === n.id ? "Sending..." : "Retry Email"}
                    </button>
                  )}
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
