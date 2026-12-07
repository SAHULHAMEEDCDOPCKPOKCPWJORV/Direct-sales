"use client";

import React, { useMemo, useState } from "react";
import { Edit3, Plus, Wallet } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import {
  CrmAttachmentManager,
  CrmBadge,
  CrmDataTable,
  CrmField,
  CrmModal,
  CrmPageHeader,
  CrmSlideOver,
  crmInputCls,
  type DataColumn,
} from "@/components/SwelectUi";
import { INVOICE_STATUSES } from "@/lib/swelect-constants";
import { formatDate, formatINR, formatINRCompact, todayISO } from "@/lib/swelect-utils";
import type { CrmInvoice } from "@/lib/swelect-types";

export default function InvoicesPage() {
  const { data, can, refresh, notifyToast, accountName, navigateWithFilter } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmInvoice | null>(null);
  const [form, setForm] = useState<Partial<CrmInvoice>>({ invoice_date: todayISO(), due_date: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10), status: "Submitted" });
  const [selected, setSelected] = useState<CrmInvoice | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.invoices.filter((i) => (statusFilter === "ALL" ? true : i.status === statusFilter));
  }, [data, statusFilter]);

  if (!data) return null;

  const projectName = (pid?: string | null) => {
    if (!pid) return "—";
    const p = data.projects.find((x) => x.id === pid);
    return p ? `${p.project_code} · ${p.project_name}` : "—";
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const val = Number(form.invoice_value || 0);
      const cgst = Number(form.cgst_amount || 0);
      const sgst = Number(form.sgst_amount || 0);
      const igst = Number(form.igst_amount || 0);
      const gst = cgst + sgst + igst > 0 ? cgst + sgst + igst : Number(form.gst_amount ?? Math.round(val * 0.138));
      const res = await fetch(editing ? `/api/crm/invoices/${editing.id}` : "/api/crm/invoices", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, invoice_value: val, cgst_amount: cgst, sgst_amount: sgst, igst_amount: igst, gst_amount: gst, total_amount: val + gst, sap_sync_status: form.sap_invoice_number ? "Manual Reference" : "Not Synced" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Invoice ${json.record.invoice_number}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmInvoice>[] = [
    { key: "no", label: "Invoice No.", sortValue: (r) => r.invoice_number, exportValue: (r) => r.invoice_number, render: (r) => <div><span className="font-mono text-xs font-bold text-blue-700">{r.invoice_number}</span><div className="text-[11px] text-slate-400">SAP: {r.sap_invoice_number || "Not Synced"}</div></div> },
    { key: "cust", label: "Customer & Project", exportValue: (r) => `${accountName(r.customer_id)} - ${projectName(r.project_id)}`, render: (r) => <div><div className="font-semibold text-slate-900">{accountName(r.customer_id)}</div><div className="text-xs text-slate-500">{projectName(r.project_id)}</div></div> },
    { key: "dates", label: "Invoice / Due", sortValue: (r) => r.due_date, exportValue: (r) => r.due_date, render: (r) => <div className="text-xs"><div>{formatDate(r.invoice_date)}</div><div className="text-slate-400">Due {formatDate(r.due_date)}</div></div> },
    { key: "tot", label: "Total Amount", align: "right", sortValue: (r) => r.total_amount, exportValue: (r) => r.total_amount, render: (r) => <span className="font-bold text-slate-900">{formatINRCompact(r.total_amount)}</span> },
    { key: "bal", label: "Balance Due", align: "right", exportValue: (r) => Math.max(0, r.total_amount - r.amount_collected), render: (r) => <span className="font-semibold text-amber-700">{formatINRCompact(Math.max(0, r.total_amount - r.amount_collected))}</span> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {can("invoices", "edit") && <button type="button" onClick={() => { setEditing(r); setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button>}
          {r.status !== "Paid" && can("collections", "create") && <button type="button" onClick={() => navigateWithFilter("/collections", { invoice_id: r.id })} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"><Wallet className="h-3 w-3" />Pay</button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Invoice Management"
        subtitle="Manage project billing, GST, SAP invoice references & receivable statuses"
        actions={can("invoices", "create") && <button type="button" onClick={() => { setEditing(null); setForm({ customer_id: data.customers[0]?.id || "", project_id: data.projects[0]?.id || "", invoice_date: todayISO(), due_date: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10), invoice_value: 0, gst_amount: 0, status: "Submitted" }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Invoice</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Invoice No., SAP Invoice, Customer, Project..."
        searchFilter={(r, q) => r.invoice_number.toLowerCase().includes(q) || (r.sap_invoice_number || "").toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Invoices"
        exportFilename="swelect-invoices"
        canExport={can("invoices", "export")}
        filters={<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option>{INVOICE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Invoice · ${editing.invoice_number}` : "Create Invoice"} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Customer Account" required>
              <select required className={crmInputCls} value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">Select Account...</option>
                {data.customers.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project">
              <select className={crmInputCls} value={form.project_id || ""} onChange={(e) => setForm({ ...form, project_id: e.target.value || null, milestone_id: null })}>
                <option value="">Optional Project</option>
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} · {p.project_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Milestone (Optional)">
              <select className={crmInputCls} value={form.milestone_id || ""} onChange={(e) => setForm({ ...form, milestone_id: e.target.value || null })}>
                <option value="">Optional Milestone</option>
                {data.milestones.filter((m) => !form.project_id || m.project_id === form.project_id).map((m) => <option key={m.id} value={m.id}>{m.milestone_code} · {m.milestone_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Milestone (%)">
              <input type="number" step="0.1" min="0" max="100" className={crmInputCls} value={form.milestone_percent ?? ""} onChange={(e) => {
                const pct = Number(e.target.value);
                const prj = data.projects.find((p) => p.id === form.project_id);
                const autoVal = prj && pct > 0 ? Math.round((prj.project_value * pct) / 100) : Number(form.invoice_value || 0);
                const autoCgst = Math.round(autoVal * 0.069);
                setForm({ ...form, milestone_percent: pct, invoice_value: autoVal, cgst_amount: autoCgst, sgst_amount: autoCgst, gst_amount: autoCgst * 2 });
              }} />
            </CrmField>
            <CrmField label="Invoice Date" required><input type="date" required className={crmInputCls} value={form.invoice_date || todayISO()} onChange={(e) => setForm({ ...form, invoice_date: e.target.value })} /></CrmField>
            <CrmField label="Due Date" required><input type="date" required className={crmInputCls} value={form.due_date || todayISO()} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></CrmField>
            <CrmField label="Taxable Value (₹)" required><input type="number" required className={crmInputCls} value={form.invoice_value ?? 0} onChange={(e) => { const v = Number(e.target.value); const half = Math.round(v * 0.069); setForm({ ...form, invoice_value: v, cgst_amount: half, sgst_amount: half, igst_amount: 0, gst_amount: half * 2 }); }} /></CrmField>
            <CrmField label="CGST (₹)"><input type="number" className={crmInputCls} value={form.cgst_amount ?? 0} onChange={(e) => { const cgst = Number(e.target.value); setForm({ ...form, cgst_amount: cgst, gst_amount: cgst + Number(form.sgst_amount || 0) + Number(form.igst_amount || 0) }); }} /></CrmField>
            <CrmField label="SGST (₹)"><input type="number" className={crmInputCls} value={form.sgst_amount ?? 0} onChange={(e) => { const sgst = Number(e.target.value); setForm({ ...form, sgst_amount: sgst, gst_amount: Number(form.cgst_amount || 0) + sgst + Number(form.igst_amount || 0) }); }} /></CrmField>
            <CrmField label="IGST (₹)"><input type="number" className={crmInputCls} value={form.igst_amount ?? 0} onChange={(e) => { const igst = Number(e.target.value); setForm({ ...form, igst_amount: igst, gst_amount: Number(form.cgst_amount || 0) + Number(form.sgst_amount || 0) + igst }); }} /></CrmField>
            <CrmField label="SAP Invoice No."><input className={crmInputCls} value={form.sap_invoice_number || ""} onChange={(e) => setForm({ ...form, sap_invoice_number: e.target.value })} /></CrmField>
            <CrmField label="Status"><select className={crmInputCls} value={form.status || "Submitted"} onChange={(e) => setForm({ ...form, status: e.target.value as CrmInvoice["status"] })}>{INVOICE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></CrmField>
          </div>
          <div className="flex justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-bold">
            <span>Total Invoice Amount:</span>
            <span className="text-blue-700">{formatINR(Number(form.invoice_value || 0) + Number(form.gst_amount || 0))}</span>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Invoice"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? selected.invoice_number : ""} subtitle={selected ? `${accountName(selected.customer_id)} · ${formatINR(selected.total_amount)}` : ""}>
        {selected && (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">Status:</span> <CrmBadge status={selected.status} /></div>
              <div><span className="text-slate-400">SAP Invoice:</span> <strong>{selected.sap_invoice_number || "Not Synced"}</strong></div>
              <div><span className="text-slate-400">Collected:</span> <strong className="text-emerald-700">{formatINR(selected.amount_collected)}</strong></div>
              <div><span className="text-slate-400">Balance Due:</span> <strong className="text-red-600">{formatINR(Math.max(0, selected.total_amount - selected.amount_collected))}</strong></div>
            </div>
            <CrmAttachmentManager module="invoices" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
