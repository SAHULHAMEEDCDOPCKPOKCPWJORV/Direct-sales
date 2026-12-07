"use client";

import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, Database, History, Mail, ServerCog, Workflow } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmBadge, CrmField, CrmPageHeader, crmInputCls } from "@/components/SwelectUi";
import { formatDateTime } from "@/lib/swelect-utils";

export default function SettingsPage() {
  const { data, backendMode, can, refresh, notifyToast } = useSwelect();
  const [tab, setTab] = useState<"org" | "sap" | "workflow" | "audit">("org");
  const [companyName, setCompanyName] = useState("SWELECT Energy Systems Limited");
  const [cin, setCin] = useState("");
  const [hq, setHq] = useState("");
  const [gstDefault, setGstDefault] = useState(13.8);
  const [companyCode, setCompanyCode] = useState("");
  const [fromAddress, setFromAddress] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data?.settings) return;
    if (data.settings.company_profile) {
      setCompanyName(data.settings.company_profile.companyName || "SWELECT Energy Systems Limited");
      setCin(data.settings.company_profile.cin || "");
      setHq(data.settings.company_profile.hq || "");
      setGstDefault(data.settings.company_profile.gstDefault ?? 13.8);
    }
    if (data.settings.sap_integration) {
      setCompanyCode(data.settings.sap_integration.companyCode || "");
    }
    if (data.settings.email_notifications) {
      setFromAddress(data.settings.email_notifications.fromAddress || "");
    }
  }, [data]);

  if (!data) return null;
  const canEdit = can("settings", "edit");

  async function saveOrgSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_profile: { companyName, cin, hq, gstDefault, currency: "INR" },
          email_notifications: {
            ...data?.settings?.email_notifications,
            fromAddress,
          },
        }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      notifyToast("success", "Corporate Profile & Email Notification settings saved.");
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveSapSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sap_integration: { ...data?.settings?.sap_integration, companyCode } }),
      });
      if (!res.ok) throw new Error("Failed to save SAP config");
      notifyToast("success", "SAP Integration Readiness settings saved.");
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function toggleRule(ruleId: string) {
    const rules = (data?.settings?.workflow_rules || []).map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r));
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflow_rules: rules }),
    });
    if (res.ok) {
      notifyToast("success", "Workflow rule updated.");
      await refresh();
    }
  }

  const sapMappings = [
    { sapObject: "Business Partner (BP)", crmModule: "Accounts", field: "sap_bp_number", synced: data.customers.filter((a) => a.sap_bp_number).length, total: data.customers.length },
    { sapObject: "Sales Inquiry (VA11)", crmModule: "Deals", field: "sap_inquiry_number", synced: data.deals.filter((d) => d.sap_inquiry_number).length, total: data.deals.length },
    { sapObject: "Quotation (VA21)", crmModule: "Quotations", field: "sap_quotation_number", synced: data.quotations.filter((q) => q.sap_quotation_number).length, total: data.quotations.length },
    { sapObject: "Sales Order (VA01)", crmModule: "Orders", field: "sap_sales_order_number", synced: data.orders.filter((o) => o.sap_sales_order_number).length, total: data.orders.length },
    { sapObject: "Billing / Invoice (VF01)", crmModule: "Invoices", field: "sap_invoice_number", synced: data.invoices.filter((i) => i.sap_invoice_number).length, total: data.invoices.length },
  ];

  const filteredAudit = data.activity_log.filter((a) => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return true;
    return a.module.toLowerCase().includes(q) || a.action.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q) || (a.user_name || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader title="Settings, SAP Readiness & Audit Trail" subtitle="Company profile, email alerts, Supabase access gate, SAP manual reference readiness, workflow rules & audit logs" />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "org", label: "Company & Database", icon: Database },
            { id: "sap", label: "SAP Integration Readiness", icon: ServerCog },
            { id: "workflow", label: "Workflow Engine & Logs", icon: Workflow },
            { id: "audit", label: "Audit Trail", icon: History },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold ${tab === t.id ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>
              <Icon className="h-3.5 w-3.5" />{t.label}
            </button>
          );
        })}
      </div>

      {tab === "org" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={saveOrgSettings} className="card space-y-4 p-5">
            <h3 className="text-sm font-bold text-slate-900">Corporate Profile &amp; Email Config</h3>
            <CrmField label="Company Name" required>
              <input required disabled={!canEdit} className={crmInputCls} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            </CrmField>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CrmField label="Corporate Identification Number (CIN)">
                <input disabled={!canEdit} className={crmInputCls} placeholder="Enter CIN" value={cin} onChange={(e) => setCin(e.target.value.toUpperCase())} />
              </CrmField>
              <CrmField label="Default Solar Composite GST (%)">
                <input type="number" step="0.1" disabled={!canEdit} className={crmInputCls} value={gstDefault} onChange={(e) => setGstDefault(Number(e.target.value))} />
              </CrmField>
            </div>
            <CrmField label="Corporate Headquarters Address">
              <input disabled={!canEdit} className={crmInputCls} placeholder="Enter Corporate HQ address" value={hq} onChange={(e) => setHq(e.target.value)} />
            </CrmField>
            <CrmField label="Outbound Notification Sender Email">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="email" disabled={!canEdit} className={`${crmInputCls} pl-9`} placeholder="Configured corporate sender address" value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} />
              </div>
            </CrmField>
            {canEdit && (
              <button type="submit" disabled={saving} className="btn-primary bg-navy-900 text-xs hover:bg-navy-800">
                {saving ? "Saving..." : "Save Company Profile"}
              </button>
            )}
          </form>

          <div className="card space-y-3 p-5 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Supabase PostgreSQL &amp; Security Gate</h3>
              <CrmBadge status={backendMode === "supabase" ? "Approved" : "Pending"} />
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Centralized Supabase PostgreSQL active with server-side RLS gate (<code>APP_DB_SECRET</code> / <code>SUPABASE_SERVICE_ROLE_KEY</code>) and Supabase Auth.</span>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div><strong>Email Queue Status:</strong> {data.settings?.email_notifications?.status || "Not Configured"}</div>
              <div className="text-slate-500">Set <code>SMTP_HOST</code> or <code>RESEND_API_KEY</code> in environment variables for outbound email delivery.</div>
            </div>
          </div>
        </div>
      )}

      {tab === "sap" && (
        <div className="space-y-5">
          <div className="card border-amber-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">SAP Integration Status: Manual Reference Mode</h3>
                <p className="mt-1 text-xs text-slate-600">Live SAP RFC / OData API credentials are not configured. Manual SAP document numbers are supported across all 5 SAP objects below.</p>
              </div>
              <CrmBadge status="Pending" />
            </div>
            <form onSubmit={saveSapSettings} className="mt-4 flex flex-wrap items-end gap-3">
              <div className="w-48">
                <label className="mb-1 block text-xs font-semibold text-slate-700">SAP Company Code</label>
                <input className={crmInputCls} placeholder="e.g. 1000" value={companyCode} onChange={(e) => setCompanyCode(e.target.value)} disabled={!canEdit} />
              </div>
              {canEdit && <button type="submit" disabled={saving} className="btn-primary bg-navy-900 text-xs hover:bg-navy-800">Save SAP Config</button>}
            </form>
          </div>

          <div className="card overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500"><tr><th className="p-4">SAP Object</th><th className="p-4">CRM Module</th><th className="p-4">Reference Field</th><th className="p-4 text-right">Records With SAP Ref</th><th className="p-4 text-center">Mode</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {sapMappings.map((m) => (
                  <tr key={m.sapObject}><td className="p-4 font-semibold text-slate-900">{m.sapObject}</td><td className="p-4">{m.crmModule}</td><td className="p-4 font-mono text-blue-700">{m.field}</td><td className="p-4 text-right font-bold tabular-nums">{m.synced} / {m.total}</td><td className="p-4 text-center"><CrmBadge status="Manual Reference" /></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "workflow" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900"><Workflow className="h-4 w-4 text-blue-600" />Automated SOP Workflow Rules</h3>
            <div className="space-y-2.5">
              {(data.settings?.workflow_rules || []).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs">
                  <div><div className="font-semibold text-slate-900">{r.name}</div><div className="text-slate-500">{r.trigger} → {r.action}</div></div>
                  <button type="button" disabled={!canEdit} onClick={() => toggleRule(r.id)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${r.enabled ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}>{r.enabled ? "Enabled" : "Paused"}</button>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900"><Activity className="h-4 w-4 text-blue-600" />Workflow Execution Logs ({data.workflow_logs.length})</h3>
            <div className="max-h-[460px] space-y-2 overflow-y-auto">
              {data.workflow_logs.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No workflow executions recorded yet.</p>
              ) : (
                data.workflow_logs.map((w) => (
                  <div key={w.id} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <div className="flex justify-between"><span className="font-bold text-slate-900">{w.rule_name}</span><CrmBadge status={w.status} /></div>
                    <div className="mt-1 text-slate-600">{w.action_taken}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{formatDateTime(w.created_at)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 p-4">
            <h3 className="text-sm font-bold text-slate-900">Security &amp; Data Audit Logs</h3>
            <input type="text" value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} placeholder="Search module, action, employee..." className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500"><tr><th className="p-3">Timestamp</th><th className="p-3">Employee</th><th className="p-3">Module</th><th className="p-3">Action</th><th className="p-3">Summary</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAudit.map((a) => (
                  <tr key={a.id}><td className="whitespace-nowrap p-3 text-slate-500">{formatDateTime(a.created_at)}</td><td className="p-3 font-medium text-slate-900">{a.user_name || "System"}</td><td className="p-3 font-mono uppercase text-blue-700">{a.module}</td><td className="p-3"><CrmBadge status={a.action} /></td><td className="p-3 text-slate-700">{a.summary}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
