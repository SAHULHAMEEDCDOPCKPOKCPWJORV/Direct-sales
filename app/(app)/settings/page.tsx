"use client";

import React, { useEffect, useState } from "react";
import { Activity, CheckCircle2, Database, History, Mail, MailWarning, Send, ServerCog, ShieldCheck, Workflow } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmBadge, CrmField, CrmPageHeader, crmInputCls } from "@/components/SwelectUi";
import { formatDateTime } from "@/lib/swelect-utils";

export default function SettingsPage() {
  const { data, user, backendMode, can, refresh, notifyToast } = useSwelect();
  const [tab, setTab] = useState<"org" | "mail" | "sap" | "workflow" | "audit">("org");
  const [companyName, setCompanyName] = useState("SWELECT Energy Systems Limited");
  const [cin, setCin] = useState("");
  const [hq, setHq] = useState("");
  const [gstDefault, setGstDefault] = useState(13.8);
  const [companyCode, setCompanyCode] = useState("");
  const [fromAddress, setFromAddress] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [saving, setSaving] = useState(false);

  const [mailProvider, setMailProvider] = useState<"smtp" | "resend" | "none">("smtp");
  const [mailEnabled, setMailEnabled] = useState(true);
  const [fromName, setFromName] = useState("SWELECT CRM");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [resendApiKey, setResendApiKey] = useState("");
  const [testRecipient, setTestRecipient] = useState("");
  const [mailBusy, setMailBusy] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const qTab = new URLSearchParams(window.location.search).get("tab");
      if (qTab === "mail" || qTab === "sap" || qTab === "workflow" || qTab === "audit" || qTab === "org") {
        setTab(qTab);
      }
    }
  }, []);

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
      const m = data.settings.email_notifications;
      setFromAddress(m.fromAddress || "");
      setMailProvider((m.provider === "resend" || m.provider === "smtp" ? m.provider : "smtp") as "smtp" | "resend");
      setMailEnabled(m.enabled !== false);
      setFromName(m.fromName || "SWELECT CRM");
      setSmtpHost(m.smtpHost || "");
      setSmtpPort(String(m.smtpPort || 587));
      setSmtpSecure(Boolean(m.smtpSecure));
      setSmtpUser(m.smtpUser || "");
    }
  }, [data]);

  useEffect(() => {
    if (!testRecipient && user?.email) {
      setTestRecipient(user.email);
    }
  }, [testRecipient, user?.email]);

  if (!data) return null;
  const canEdit = can("settings", "edit");
  const mailMeta = data.settings?.email_notifications;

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

  async function saveMailSettings(e: React.FormEvent) {
    e.preventDefault();
    setMailBusy("save");
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email_notifications: {
            provider: mailProvider,
            enabled: mailEnabled,
            fromName,
            fromAddress,
            smtpHost,
            smtpPort: Number(smtpPort || 587),
            smtpSecure,
            smtpUser,
            ...(smtpPass.trim() ? { smtpPass } : {}),
            ...(resendApiKey.trim() ? { resendApiKey } : {}),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save mail settings");
      setSmtpPass("");
      setResendApiKey("");
      notifyToast("success", "Mail configuration saved. Click Verify Connection to test SMTP/Resend.");
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed to save mail settings");
    } finally {
      setMailBusy(null);
    }
  }

  async function verifyMail() {
    setMailBusy("verify");
    try {
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify" }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        notifyToast("error", json.result?.error || json.error || "Mail verification failed");
      } else {
        notifyToast("success", json.result?.status || "Mail connection verified.");
      }
      await refresh();
    } finally {
      setMailBusy(null);
    }
  }

  async function sendTestMail(e: React.FormEvent) {
    e.preventDefault();
    setMailBusy("test");
    try {
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", to: testRecipient }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        notifyToast("error", json.delivery?.error || json.error || "Failed to dispatch test email");
      } else {
        notifyToast("success", `Test email delivered to ${testRecipient}`);
      }
      await refresh();
    } finally {
      setMailBusy(null);
    }
  }

  function applyMailPreset(preset: "zoho" | "m365" | "gmail" | "resend") {
    if (preset === "resend") {
      setMailProvider("resend");
      return;
    }
    setMailProvider("smtp");
    if (preset === "zoho") {
      setSmtpHost("smtp.zoho.in");
      setSmtpPort("465");
      setSmtpSecure(true);
    } else if (preset === "m365") {
      setSmtpHost("smtp.office365.com");
      setSmtpPort("587");
      setSmtpSecure(false);
    } else if (preset === "gmail") {
      setSmtpHost("smtp.gmail.com");
      setSmtpPort("465");
      setSmtpSecure(true);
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
      <CrmPageHeader title="Settings, Mail Connection, SAP Readiness & Audit Trail" subtitle="Company profile, corporate SMTP/Resend mail connection, Supabase access gate, SAP readiness & audit logs" />

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "org", label: "Company & Database", icon: Database },
            { id: "mail", label: "Mail & SMTP Connection", icon: Mail },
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
                <input type="email" disabled={!canEdit} className={`${crmInputCls} pl-9`} placeholder="crm@swelectes.com" value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} />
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
              <h3 className="text-sm font-bold text-slate-900">Database &amp; Security Gate</h3>
              <CrmBadge status={backendMode === "supabase" ? "Approved" : "Pending"} />
            </div>
            {backendMode === "supabase" ? (
              <div className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-4 w-4" />Connected cleanly to live Supabase PostgreSQL (`NEXT_PUBLIC_SUPABASE_URL` + `APP_DB_SECRET` / `SUPABASE_SERVICE_ROLE_KEY`).</div>
            ) : (
              <p>Running in <strong>Local Workspace Preview</strong> (`.demo-data/swelect-preview.json`). Configure Supabase environment variables for centralized production database storage.</p>
            )}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="font-semibold text-slate-800">Outbound Mail Delivery</div>
              <div className="mt-1">Status: <strong>{mailMeta?.status || "Not Configured"}</strong></div>
              <button type="button" onClick={() => setTab("mail")} className="mt-2 font-semibold text-blue-700 hover:underline">
                Configure Corporate SMTP / Resend →
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "mail" && (
        <div className="space-y-5">
          <div className={`card flex flex-wrap items-center justify-between gap-3 p-5 ${mailMeta?.configured && mailMeta?.enabled !== false ? "border-emerald-200 bg-emerald-50/30" : "border-amber-200 bg-amber-50/30"}`}>
            <div className="flex items-start gap-3">
              {mailMeta?.configured && mailMeta?.enabled !== false ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" />
              ) : (
                <MailWarning className="mt-0.5 h-5 w-5 text-amber-600" />
              )}
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Mail Connection Status: {mailMeta?.status || "Not Configured"}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Connect corporate SMTP (Zoho Mail, Microsoft 365, Google Workspace, or custom relay) or Resend API to enable automatic Lead/Survey/BOM/Quotation email notifications and direct CRM email outreach.
                </p>
                {mailMeta?.lastVerifiedAt && (
                  <p className="mt-1 text-[11px] text-emerald-700">Last verified: {formatDateTime(mailMeta.lastVerifiedAt)}</p>
                )}
                {mailMeta?.lastError && (
                  <p className="mt-1 text-[11px] text-red-600">Last error: {mailMeta.lastError}</p>
                )}
              </div>
            </div>
            <CrmBadge status={mailMeta?.configured && mailMeta?.enabled !== false ? "Approved" : "Pending"} />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <form onSubmit={saveMailSettings} className="card space-y-4 p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h3 className="text-sm font-bold text-slate-900">Transport Configuration</h3>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <button type="button" onClick={() => applyMailPreset("zoho")} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">Zoho Mail</button>
                  <button type="button" onClick={() => applyMailPreset("m365")} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">Microsoft 365</button>
                  <button type="button" onClick={() => applyMailPreset("gmail")} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">Gmail / Workspace</button>
                  <button type="button" onClick={() => applyMailPreset("resend")} className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100">Resend API</button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CrmField label="Mail Provider">
                  <select className={crmInputCls} value={mailProvider} onChange={(e) => setMailProvider(e.target.value as "smtp" | "resend" | "none")} disabled={!canEdit}>
                    <option value="smtp">Corporate SMTP (Nodemailer)</option>
                    <option value="resend">Resend Transactional API</option>
                  </select>
                </CrmField>
                <CrmField label="Dispatch Status">
                  <select className={crmInputCls} value={mailEnabled ? "enabled" : "paused"} onChange={(e) => setMailEnabled(e.target.value === "enabled")} disabled={!canEdit}>
                    <option value="enabled">Enabled (Active Dispatch)</option>
                    <option value="paused">Paused (In-App Only)</option>
                  </select>
                </CrmField>
                <CrmField label="Sender Name" required>
                  <input required className={crmInputCls} value={fromName} onChange={(e) => setFromName(e.target.value)} disabled={!canEdit} placeholder="SWELECT CRM" />
                </CrmField>
                <CrmField label="From Email Address" required>
                  <input required type="email" className={crmInputCls} value={fromAddress} onChange={(e) => setFromAddress(e.target.value)} disabled={!canEdit} placeholder="crm@swelectes.com" />
                </CrmField>

                {mailProvider === "smtp" ? (
                  <>
                    <CrmField label="SMTP Host" required>
                      <input required className={crmInputCls} value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} disabled={!canEdit} placeholder="smtp.office365.com" />
                    </CrmField>
                    <div className="grid grid-cols-2 gap-3">
                      <CrmField label="SMTP Port" required>
                        <input required type="number" className={crmInputCls} value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} disabled={!canEdit} />
                      </CrmField>
                      <CrmField label="Security">
                        <select className={crmInputCls} value={smtpSecure ? "ssl" : "starttls"} onChange={(e) => setSmtpSecure(e.target.value === "ssl")} disabled={!canEdit}>
                          <option value="starttls">STARTTLS (587)</option>
                          <option value="ssl">SSL / TLS (465)</option>
                        </select>
                      </CrmField>
                    </div>
                    <CrmField label="SMTP Username / Login Email">
                      <input className={crmInputCls} value={smtpUser} onChange={(e) => setSmtpUser(e.target.value)} disabled={!canEdit} placeholder="mailbox@swelectes.com" />
                    </CrmField>
                    <CrmField label={mailMeta?.hasPassword ? "SMTP Password / App Password (saved — enter to replace)" : "SMTP Password / App Password"}>
                      <input type="password" className={crmInputCls} value={smtpPass} onChange={(e) => setSmtpPass(e.target.value)} disabled={!canEdit} placeholder={mailMeta?.hasPassword ? "•••••••• (stored securely on server)" : "Enter password or app password"} />
                    </CrmField>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <CrmField label={mailMeta?.hasApiKey ? "Resend API Key (saved — enter to replace)" : "Resend API Key"} required={!mailMeta?.hasApiKey}>
                      <input type="password" className={crmInputCls} value={resendApiKey} onChange={(e) => setResendApiKey(e.target.value)} disabled={!canEdit} placeholder="re_..." />
                    </CrmField>
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3">
                  <button type="submit" disabled={Boolean(mailBusy)} className="btn-primary bg-navy-900 text-xs hover:bg-navy-800">
                    {mailBusy === "save" ? "Saving..." : "Save Mail Settings"}
                  </button>
                  <button type="button" disabled={Boolean(mailBusy)} onClick={verifyMail} className="btn-secondary text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    {mailBusy === "verify" ? "Verifying..." : "Verify Connection"}
                  </button>
                </div>
              )}
            </form>

            <form onSubmit={sendTestMail} className="card flex flex-col justify-between space-y-4 p-5">
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">Send Diagnostics Test Email</h3>
                <p className="text-xs text-slate-600">
                  After saving your SMTP or Resend credentials, send a live verification message to confirm inbox delivery.
                </p>
                <CrmField label="Recipient Email" required>
                  <input required type="email" className={crmInputCls} value={testRecipient} onChange={(e) => setTestRecipient(e.target.value)} disabled={!canEdit} placeholder="recipient@swelectes.com" />
                </CrmField>
              </div>
              <div className="space-y-2 border-t border-slate-200 pt-3">
                {canEdit && (
                  <button type="submit" disabled={Boolean(mailBusy)} className="btn-primary w-full justify-center text-xs">
                    <Send className="h-3.5 w-3.5" />
                    {mailBusy === "test" ? "Sending Test..." : "Send Test Email"}
                  </button>
                )}
                <p className="text-[11px] text-slate-500">
                  Also reads <code>SMTP_HOST</code>, <code>SMTP_PORT</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>, <code>SMTP_FROM</code>, or <code>RESEND_API_KEY</code> from environment variables.
                </p>
              </div>
            </form>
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
