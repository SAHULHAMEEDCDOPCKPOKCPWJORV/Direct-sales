"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  LogOut,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { useSwelect, type QuickCreateOption } from "./SwelectContext";
import { CrmBadge, CrmField, CrmModal, CrmSlideOver, crmInputCls } from "./SwelectUi";
import {
  ACTIVITY_TYPES,
  CALL_OUTCOMES,
  SWELECT_LEAD_SOURCES,
  SWELECT_PROJECT_TYPES,
} from "@/lib/swelect-constants";
import { formatDate, formatDateTime, todayISO } from "@/lib/swelect-utils";
import { logout } from "@/app/login/actions";
import type { ModuleName } from "@/lib/swelect-types";

export function TopBar() {
  const router = useRouter();
  const {
    user,
    data,
    can,
    quickCreate,
    setQuickCreate,
    navigateWithFilter,
    refresh,
    notifyToast,
    userName,
  } = useSwelect();

  const [globalQuery, setGlobalQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [followupOpen, setFollowupOpen] = useState(false);

  const unreadNotifs = useMemo(
    () => (data?.notifications || []).filter((n) => !n.is_read),
    [data]
  );
  const unreadCount = unreadNotifs.length;

  const todayStr = todayISO();
  const todayFollowups = useMemo(
    () =>
      (data?.activities || []).filter(
        (a) => a.status !== "Completed" && a.due_date === todayStr
      ),
    [data, todayStr]
  );
  const overdueFollowups = useMemo(
    () =>
      (data?.activities || []).filter(
        (a) => a.status === "Overdue" || (a.status === "Pending" && a.due_date < todayStr)
      ),
    [data, todayStr]
  );

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !data) return [];
    const out: {
      id: string;
      type: string;
      code: string;
      title: string;
      sub: string;
      href: string;
      filterKey?: string;
    }[] = [];

    for (const l of data.leads) {
      if (
        l.lead_code.toLowerCase().includes(q) ||
        (l.lead_name || "").toLowerCase().includes(q) ||
        l.company_name.toLowerCase().includes(q) ||
        l.contact_person.toLowerCase().includes(q) ||
        l.contact_number.toLowerCase().includes(q) ||
        (l.email || "").toLowerCase().includes(q)
      ) {
        out.push({
          id: l.id,
          type: "Lead",
          code: l.lead_code,
          title: l.lead_name || l.company_name,
          sub: `${l.company_name} · ${l.contact_number}`,
          href: "/leads",
          filterKey: l.lead_code,
        });
      }
    }
    for (const a of data.customers) {
      if (
        a.customer_code.toLowerCase().includes(q) ||
        a.company_name.toLowerCase().includes(q) ||
        a.contact_person.toLowerCase().includes(q) ||
        a.contact_number.toLowerCase().includes(q) ||
        (a.email || "").toLowerCase().includes(q)
      ) {
        out.push({
          id: a.id,
          type: "Account",
          code: a.customer_code,
          title: a.company_name,
          sub: `${a.contact_person} · ${a.contact_number}`,
          href: "/customers",
          filterKey: a.customer_code,
        });
      }
    }
    for (const c of data.contacts) {
      if (
        c.contact_name.toLowerCase().includes(q) ||
        c.mobile.toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q)
      ) {
        out.push({
          id: c.id,
          type: "Contact",
          code: c.contact_code,
          title: c.contact_name,
          sub: `${c.designation || ""} · ${c.mobile}`,
          href: "/contacts",
          filterKey: c.contact_name,
        });
      }
    }
    for (const d of data.deals) {
      if (d.deal_code.toLowerCase().includes(q) || d.deal_name.toLowerCase().includes(q)) {
        out.push({
          id: d.id,
          type: "Deal",
          code: d.deal_code,
          title: d.deal_name,
          sub: `${d.stage} · ${d.required_capacity_mw} MW`,
          href: "/deals",
          filterKey: d.deal_code,
        });
      }
    }
    for (const ss of data.site_surveys) {
      if (
        ss.survey_code.toLowerCase().includes(q) ||
        ss.site_location.toLowerCase().includes(q)
      ) {
        out.push({
          id: ss.id,
          type: "Site Survey",
          code: ss.survey_code,
          title: ss.site_location,
          sub: `${ss.status} · ${ss.location_type}`,
          href: "/site-surveys",
          filterKey: ss.survey_code,
        });
      }
    }
    for (const b of data.boms) {
      if (b.bom_code.toLowerCase().includes(q)) {
        out.push({
          id: b.id,
          type: "BOM",
          code: b.bom_code,
          title: `${b.bom_code} (Rev ${b.current_revision})`,
          sub: `${b.status} · ${b.project_capacity_mw} MW`,
          href: "/boms",
          filterKey: b.bom_code,
        });
      }
    }
    for (const qtn of data.quotations) {
      if (qtn.quotation_number.toLowerCase().includes(q)) {
        out.push({
          id: qtn.id,
          type: "Quotation",
          code: qtn.quotation_number,
          title: qtn.quotation_type,
          sub: qtn.approval_status,
          href: "/quotations",
          filterKey: qtn.quotation_number,
        });
      }
    }
    for (const o of data.orders) {
      if (
        o.order_code.toLowerCase().includes(q) ||
        o.project_name.toLowerCase().includes(q) ||
        (o.po_number || "").toLowerCase().includes(q)
      ) {
        out.push({
          id: o.id,
          type: "Order",
          code: o.order_code,
          title: o.project_name,
          sub: `${o.status} · ${o.po_number || "Awaiting PO"}`,
          href: "/orders",
          filterKey: o.order_code,
        });
      }
    }
    for (const p of data.projects) {
      if (p.project_code.toLowerCase().includes(q) || p.project_name.toLowerCase().includes(q)) {
        out.push({
          id: p.id,
          type: "Project",
          code: p.project_code,
          title: p.project_name,
          sub: `${p.status} · ${p.capacity_mw} MW`,
          href: "/projects",
          filterKey: p.project_code,
        });
      }
    }
    for (const inv of data.invoices) {
      if (inv.invoice_number.toLowerCase().includes(q)) {
        out.push({
          id: inv.id,
          type: "Invoice",
          code: inv.invoice_number,
          title: inv.invoice_number,
          sub: inv.status,
          href: "/invoices",
          filterKey: inv.invoice_number,
        });
      }
    }
    return out.slice(0, 12);
  }, [globalQuery, data]);

  async function markNotificationRead(id?: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    if (res.ok) await refresh();
  }

  async function markActivityDone(id: string) {
    const res = await fetch(`/api/crm/activities/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Completed", completed_at: new Date().toISOString() }),
    });
    if (res.ok) {
      notifyToast("success", "Follow-up marked completed.");
      await refresh();
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 pl-14 backdrop-blur sm:px-6 lg:pl-6 print:hidden">
        {/* Global Search */}
        <div className="relative max-w-lg flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={globalQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search Leads, Accounts, Contacts, Deals, Surveys, BOMs, Quotes, Orders, Projects..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-4 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {searchFocused && globalQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
              {searchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No matching CRM records found for &ldquo;{globalQuery}&rdquo;
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={`${res.type}-${res.id}`}
                    type="button"
                    onMouseDown={() => {
                      setGlobalQuery("");
                      navigateWithFilter(res.href, {
                        search: res.filterKey || res.code,
                      });
                    }}
                    className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-left last:border-0 hover:bg-blue-50/60"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        <span className="mr-1.5 font-mono text-blue-700">{res.code}</span>
                        {res.title}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">{res.sub}</div>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {res.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen(false);
                setQuickOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-navy-800"
            >
              <Plus className="h-4 w-4 text-[#f5a524]" />
              <span className="hidden sm:inline">Create New</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {quickOpen && (
              <div className="absolute right-0 z-50 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                {(
                  [
                    { key: "lead", label: "New Lead", mod: "leads" },
                    { key: "account", label: "New Account", mod: "accounts" },
                    { key: "contact", label: "New Contact", mod: "contacts" },
                    { key: "call", label: "Log Customer Call", mod: "calls" },
                    { key: "deal", label: "New Deal", mod: "deals" },
                    { key: "site_survey", label: "Request Site Survey", mod: "site_surveys" },
                    { key: "task", label: "Schedule Follow-up", mod: "calls" },
                  ] as { key: QuickCreateOption; label: string; mod: ModuleName }[]
                )
                  .filter((o) => can(o.mod, "create"))
                  .map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setQuickOpen(false);
                        setQuickCreate(opt.key);
                      }}
                      className="w-full px-4 py-2 text-left text-xs font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    >
                      + {opt.label}
                    </button>
                  ))}
              </div>
            )}
          </div>

          {can("calls", "view") && (
            <button
              type="button"
              onClick={() => setFollowupOpen(true)}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              title="Today & Overdue Follow-ups"
            >
              <Calendar className="h-4 w-4" />
              {todayFollowups.length + overdueFollowups.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#f5a524] text-[10px] font-bold text-[#061229]">
                  {todayFollowups.length + overdueFollowups.length > 9
                    ? "9+"
                    : todayFollowups.length + overdueFollowups.length}
                </span>
              )}
            </button>
          )}

          {/* Notifications Bell + Popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setQuickOpen(false);
                setNotifOpen((v) => !v);
              }}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:w-96">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-900">
                    Notifications ({unreadCount} unread)
                  </span>
                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead()}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
                      >
                        <CheckCheck className="h-3 w-3" /> Mark all read
                      </button>
                    )}
                  </div>
                </div>
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                  {(data?.notifications || []).length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No notifications yet.
                    </div>
                  ) : (
                    (data?.notifications || []).slice(0, 8).map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.is_read) await markNotificationRead(n.id);
                          setNotifOpen(false);
                          router.push("/notifications");
                        }}
                        className={`cursor-pointer px-4 py-3 text-xs hover:bg-slate-50 ${
                          !n.is_read ? "bg-blue-50/40" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{n.title}</span>
                          {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-600" />}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-slate-600">{n.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDateTime(n.created_at)}
                        </p>
                      </div>
                    ))
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    router.push("/notifications");
                  }}
                  className="w-full border-t border-slate-200 bg-slate-50 py-2 text-center text-xs font-semibold text-blue-700 hover:bg-slate-100"
                >
                  Open Notification Centre →
                </button>
              </div>
            )}
          </div>

          {can("settings", "view") && (
            <button
              type="button"
              onClick={() => router.push("/settings")}
              className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:flex"
              title="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>
          )}

          <div className="flex items-center gap-2 border-l border-slate-200 pl-2">
            {user && (
              <div className="hidden text-right leading-tight xl:block">
                <p className="text-xs font-semibold text-slate-800">{user.full_name}</p>
                <p className="text-[10px] text-slate-500">{user.role_name}</p>
              </div>
            )}
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Today & Overdue Follow-ups Drawer */}
      <CrmSlideOver
        open={followupOpen}
        onClose={() => setFollowupOpen(false)}
        title="Today & Overdue Follow-ups"
        subtitle="Quick action queue — mark tasks complete or open full calendar"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex gap-2">
            {can("calls", "create") && (
              <button
                type="button"
                onClick={() => {
                  setFollowupOpen(false);
                  setQuickCreate("task");
                }}
                className="btn-primary text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> Schedule Follow-up
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setFollowupOpen(false);
              navigateWithFilter("/calls", { tab: "calendar" });
            }}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Open Full Calendar →
          </button>
        </div>

        <div className="space-y-3">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-red-700">
            <AlertTriangle className="h-3.5 w-3.5" /> Overdue ({overdueFollowups.length})
          </h4>
          {overdueFollowups.length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
              No overdue follow-ups.
            </p>
          ) : (
            overdueFollowups.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/40 p-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-900">{a.subject}</div>
                  <div className="text-[11px] text-red-700">
                    Due {formatDate(a.due_date)} · {userName(a.assigned_employee)}
                  </div>
                </div>
                {can("calls", "edit") && (
                  <button
                    type="button"
                    onClick={() => markActivityDone(a.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Done
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-navy-900">
            <CalendarClock className="h-3.5 w-3.5 text-blue-600" /> Due Today ({todayFollowups.length})
          </h4>
          {todayFollowups.length === 0 ? (
            <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
              Nothing scheduled for today.
            </p>
          ) : (
            todayFollowups.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{a.subject}</span>
                    <CrmBadge status={a.priority} />
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {a.activity_type} · {userName(a.assigned_employee)}
                  </div>
                </div>
                {can("calls", "edit") && (
                  <button
                    type="button"
                    onClick={() => markActivityDone(a.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Done
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </CrmSlideOver>

      <QuickCreateModal
        mode={quickCreate}
        onClose={() => setQuickCreate(null)}
        onSuccess={async (msg) => {
          setQuickCreate(null);
          notifyToast("success", msg);
          await refresh();
        }}
      />
    </>
  );
}

function QuickCreateModal({
  mode,
  onClose,
  onSuccess,
}: {
  mode: QuickCreateOption;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { data, user, notifyToast } = useSwelect();
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  if (!mode || !data) return null;

  const titles: Record<Exclude<QuickCreateOption, null>, string> = {
    lead: "Quick Create — New Solar Lead",
    account: "Quick Create — New Customer Account",
    contact: "Quick Create — New Contact",
    call: "Quick Create — Log Customer Call",
    deal: "Quick Create — New Deal",
    site_survey: "Quick Create — Request Site Survey",
    task: "Quick Create — Schedule Follow-up / Task",
  };
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const endpointMap: Record<Exclude<QuickCreateOption, null>, string> = {
        lead: "/api/crm/leads",
        account: "/api/crm/customers",
        contact: "/api/crm/contacts",
        call: "/api/crm/calls",
        deal: "/api/crm/deals",
        site_survey: "/api/crm/site_surveys",
        task: "/api/crm/activities",
      };
      const payload: Record<string, unknown> = { ...form };
      if (mode === "task" && !payload.activity_type) payload.activity_type = "Tasks";
      if (mode === "lead") {
        if (!payload.handling_incharge_id) payload.handling_incharge_id = user?.id;
        if (!payload.capacity_unit) payload.capacity_unit = "MWp";
      }
      if (mode === "deal" && !payload.sales_executive) payload.sales_executive = user?.id;

      const res = await fetch(endpointMap[mode!], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      setForm({});
      onSuccess(`${titles[mode!]} created successfully.`);
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CrmModal open={Boolean(mode)} onClose={onClose} title={titles[mode]} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "lead" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => set("company_name", e.target.value)} />
            </CrmField>
            <CrmField label="Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => set("contact_person", e.target.value)} />
            </CrmField>
            <CrmField label="Mobile Number" required>
              <input required className={crmInputCls} placeholder="10-digit mobile" value={form.contact_number || ""} onChange={(e) => set("contact_number", e.target.value)} />
            </CrmField>
            <CrmField label="Email">
              <input type="email" className={crmInputCls} value={form.email || ""} onChange={(e) => set("email", e.target.value)} />
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => set("project_type", e.target.value)}>
                {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </CrmField>
            <CrmField label="Required Capacity" required>
              <div className="flex gap-2">
                <input type="number" step="0.01" min="0" required className={crmInputCls} value={form.required_capacity_mw || ""} onChange={(e) => set("required_capacity_mw", e.target.value)} />
                <select className="w-24 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold" value={form.capacity_unit || "MWp"} onChange={(e) => set("capacity_unit", e.target.value)}>
                  <option value="MWp">MWp</option>
                  <option value="kWp">kWp</option>
                </select>
              </div>
            </CrmField>
            <CrmField label="Lead Source" required>
              <select className={crmInputCls} value={form.lead_source || "Website"} onChange={(e) => set("lead_source", e.target.value)}>
                {SWELECT_LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </CrmField>
            <CrmField label="Next Follow-up Date">
              <input type="date" className={crmInputCls} value={form.next_follow_up_date || ""} onChange={(e) => set("next_follow_up_date", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "account" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => set("company_name", e.target.value)} />
            </CrmField>
            <CrmField label="Primary Contact" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => set("contact_person", e.target.value)} />
            </CrmField>
            <CrmField label="Mobile Number" required>
              <input required className={crmInputCls} value={form.contact_number || ""} onChange={(e) => set("contact_number", e.target.value)} />
            </CrmField>
            <CrmField label="GSTIN (Optional)">
              <input className={crmInputCls} placeholder="15-char GSTIN" value={form.gst_number || ""} onChange={(e) => set("gst_number", e.target.value.toUpperCase())} />
            </CrmField>
          </div>
        )}

        {mode === "contact" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Account" required>
              <select required className={crmInputCls} value={form.customer_id || ""} onChange={(e) => set("customer_id", e.target.value)}>
                <option value="">Select Account...</option>
                {data.customers.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Contact Name" required>
              <input required className={crmInputCls} value={form.contact_name || ""} onChange={(e) => set("contact_name", e.target.value)} />
            </CrmField>
            <CrmField label="Mobile" required>
              <input required className={crmInputCls} value={form.mobile || ""} onChange={(e) => set("mobile", e.target.value)} />
            </CrmField>
            <CrmField label="Designation">
              <input className={crmInputCls} value={form.designation || ""} onChange={(e) => set("designation", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "call" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Customer Name" required>
              <input required className={crmInputCls} value={form.customer_name || ""} onChange={(e) => set("customer_name", e.target.value)} />
            </CrmField>
            <CrmField label="Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => set("contact_person", e.target.value)} />
            </CrmField>
            <CrmField label="Purpose of Call" required>
              <input required className={crmInputCls} value={form.purpose_of_call || ""} onChange={(e) => set("purpose_of_call", e.target.value)} />
            </CrmField>
            <CrmField label="Call Outcome" required>
              <select className={crmInputCls} value={form.call_outcome || "Call Picked"} onChange={(e) => set("call_outcome", e.target.value)}>
                {CALL_OUTCOMES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </CrmField>
            <CrmField label="Next Follow-up Date">
              <input type="date" className={crmInputCls} value={form.next_follow_up_date || ""} onChange={(e) => set("next_follow_up_date", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "deal" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Deal Name" required>
              <input required className={crmInputCls} value={form.deal_name || ""} onChange={(e) => set("deal_name", e.target.value)} />
            </CrmField>
            <CrmField label="Account" required>
              <select required className={crmInputCls} value={form.customer_id || ""} onChange={(e) => set("customer_id", e.target.value)}>
                <option value="">Select Account...</option>
                {data.customers.map((c) => <option key={c.id} value={c.id}>{c.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => set("project_type", e.target.value)}>
                {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </CrmField>
            <CrmField label="Capacity (MW)" required>
              <input type="number" step="0.01" min="0" required className={crmInputCls} value={form.required_capacity_mw || ""} onChange={(e) => set("required_capacity_mw", e.target.value)} />
            </CrmField>
            <CrmField label="Deal Value (₹)" required>
              <input type="number" min="0" required className={crmInputCls} value={form.deal_value || ""} onChange={(e) => set("deal_value", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "site_survey" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Related Deal" required>
              <select required className={crmInputCls} value={form.deal_id || ""} onChange={(e) => set("deal_id", e.target.value)}>
                <option value="">Select Deal...</option>
                {data.deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} · {d.deal_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Site Location" required>
              <input required className={crmInputCls} value={form.site_location || ""} onChange={(e) => set("site_location", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "task" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Activity Type" required>
              <select className={crmInputCls} value={form.activity_type || "Tasks"} onChange={(e) => set("activity_type", e.target.value)}>
                {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </CrmField>
            <CrmField label="Subject" required>
              <input required className={crmInputCls} value={form.subject || ""} onChange={(e) => set("subject", e.target.value)} />
            </CrmField>
            <CrmField label="Due Date" required>
              <input type="date" required className={crmInputCls} value={form.due_date || ""} onChange={(e) => set("due_date", e.target.value)} />
            </CrmField>
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200">
            Cancel
          </button>
          <button type="submit" disabled={busy} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
            {busy ? "Saving..." : "Create Record"}
          </button>
        </div>
      </form>
    </CrmModal>
  );
}
