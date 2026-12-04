"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Calendar,
  ChevronDown,
  LogOut,
  Plus,
  Search,
  Settings,
} from "lucide-react";
import { useSwelect, type QuickCreateOption } from "./SwelectContext";
import { CrmField, CrmModal, crmInputCls } from "./SwelectUi";
import {
  ACTIVITY_TYPES,
  CALL_OUTCOMES,
  SWELECT_LEAD_SOURCES,
  SWELECT_PROJECT_TYPES,
} from "@/lib/swelect-constants";
import { logout } from "@/app/login/actions";
import type { ModuleName } from "@/lib/swelect-types";

export function TopBar() {
  const router = useRouter();
  const {
    user,
    backendMode,
    data,
    can,
    quickCreate,
    setQuickCreate,
    navigateWithFilter,
    refresh,
    notifyToast,
  } = useSwelect();

  const [globalQuery, setGlobalQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const unreadCount = useMemo(
    () => (data?.notifications || []).filter((n) => !n.is_read).length,
    [data]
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
        l.email.toLowerCase().includes(q)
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
            placeholder="Global search: Customer, Mobile, Email, Lead ID, Deal ID, Project ID, Quote, Invoice..."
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
          {backendMode === "demo" && (
            <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 md:inline-flex">
              Demo Server Store
            </span>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setQuickOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Create New</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {quickOpen && (
              <div className="absolute right-0 z-50 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                {(
                  [
                    { key: "lead", label: "New Lead", mod: "leads" },
                    { key: "account", label: "New Account", mod: "accounts" },
                    { key: "contact", label: "New Contact", mod: "contacts" },
                    { key: "call", label: "New Call Log", mod: "calls" },
                    { key: "deal", label: "New Deal", mod: "deals" },
                    { key: "site_survey", label: "New Site Survey", mod: "site_surveys" },
                    { key: "task", label: "New Task / Follow-up", mod: "calls" },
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
              onClick={() => navigateWithFilter("/calls", { tab: "calendar" })}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              title="Activity Calendar"
            >
              <Calendar className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => router.push("/notifications")}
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
    lead: "Quick Create — New Lead",
    account: "Quick Create — New Account",
    contact: "Quick Create — New Contact",
    call: "Quick Create — Log Call",
    deal: "Quick Create — New Deal",
    site_survey: "Quick Create — Request Site Survey",
    task: "Quick Create — New Task / Follow-up",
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
      if (mode === "lead" && !payload.handling_incharge_id) payload.handling_incharge_id = user?.id;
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
            <CrmField label="Lead Name" required>
              <input required className={crmInputCls} value={form.lead_name || ""} onChange={(e) => set("lead_name", e.target.value)} />
            </CrmField>
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => set("company_name", e.target.value)} />
            </CrmField>
            <CrmField label="Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => set("contact_person", e.target.value)} />
            </CrmField>
            <CrmField label="Mobile Number" required>
              <input required className={crmInputCls} value={form.contact_number || ""} onChange={(e) => set("contact_number", e.target.value)} />
            </CrmField>
            <CrmField label="Email">
              <input type="email" className={crmInputCls} value={form.email || ""} onChange={(e) => set("email", e.target.value)} />
            </CrmField>
            <CrmField label="Lead Source" required>
              <select className={crmInputCls} value={form.lead_source || "Website"} onChange={(e) => set("lead_source", e.target.value)}>
                {SWELECT_LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => set("project_type", e.target.value)}>
                {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </CrmField>
            <CrmField label="Required Capacity (MW)" required>
              <input type="number" step="0.01" required className={crmInputCls} value={form.required_capacity_mw || ""} onChange={(e) => set("required_capacity_mw", e.target.value)} />
            </CrmField>
          </div>
        )}

        {mode === "account" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => set("company_name", e.target.value)} />
            </CrmField>
            <CrmField label="Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => set("contact_person", e.target.value)} />
            </CrmField>
            <CrmField label="Mobile Number" required>
              <input required className={crmInputCls} value={form.contact_number || ""} onChange={(e) => set("contact_number", e.target.value)} />
            </CrmField>
            <CrmField label="GST Number">
              <input className={crmInputCls} value={form.gst_number || ""} onChange={(e) => set("gst_number", e.target.value)} />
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
              <input type="number" step="0.01" required className={crmInputCls} value={form.required_capacity_mw || ""} onChange={(e) => set("required_capacity_mw", e.target.value)} />
            </CrmField>
            <CrmField label="Deal Value (₹)" required>
              <input type="number" required className={crmInputCls} value={form.deal_value || ""} onChange={(e) => set("deal_value", e.target.value)} />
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
          <button type="submit" disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
            {busy ? "Saving..." : "Create Record"}
          </button>
        </div>
      </form>
    </CrmModal>
  );
}
