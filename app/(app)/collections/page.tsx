"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import {
  CrmBadge,
  CrmDataTable,
  CrmField,
  CrmModal,
  CrmPageHeader,
  crmInputCls,
  type DataColumn,
} from "@/components/SwelectUi";
import { PAYMENT_MODES } from "@/lib/swelect-constants";
import { formatDate, formatINR, formatINRCompact, todayISO } from "@/lib/swelect-utils";
import type { CrmCollection } from "@/lib/swelect-types";

export default function CollectionsPage() {
  const { data, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName } = useSwelect();
  const [tab, setTab] = useState<"ledger" | "customer" | "project">("ledger");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Partial<CrmCollection>>({ payment_date: todayISO(), payment_mode: "RTGS" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.invoice_id && data) {
      const inv = data.invoices.find((i) => i.id === drillFilter.invoice_id);
      if (inv) {
        setForm({ invoice_id: inv.id, amount_received: Math.max(0, inv.total_amount - inv.amount_collected), payment_date: todayISO(), payment_mode: "RTGS" });
        setModalOpen(true);
      }
      clearDrillFilter();
    }
  }, [drillFilter, data, clearDrillFilter]);

  const summary = useMemo(() => {
    if (!data) return null;
    const totalInvoiced = data.invoices.reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const totalCollected = data.invoices.reduce((s, i) => s + Number(i.amount_collected || 0), 0);
    const outstanding = Math.max(0, totalInvoiced - totalCollected);
    const overdue = data.invoices.filter((i) => i.status === "Overdue").reduce((s, i) => s + Math.max(0, i.total_amount - i.amount_collected), 0);
    const collectionPct = totalInvoiced > 0 ? Math.round((totalCollected / totalInvoiced) * 100) : 0;
    return { totalInvoiced, totalCollected, outstanding, overdue, collectionPct };
  }, [data]);

  const customerSummary = useMemo(() => {
    if (!data) return [];
    return data.customers
      .map((acc) => {
        const invs = data.invoices.filter((i) => i.customer_id === acc.id);
        const invoiced = invs.reduce((s, i) => s + i.total_amount, 0);
        const collected = invs.reduce((s, i) => s + i.amount_collected, 0);
        return { id: acc.id, name: acc.company_name, invoiced, collected, outstanding: Math.max(0, invoiced - collected) };
      })
      .filter((x) => x.invoiced > 0);
  }, [data]);

  const projectSummary = useMemo(() => {
    if (!data) return [];
    return data.projects
      .map((p) => {
        const invs = data.invoices.filter((i) => i.project_id === p.id);
        const invoiced = invs.reduce((s, i) => s + i.total_amount, 0);
        const collected = invs.reduce((s, i) => s + i.amount_collected, 0);
        return { id: p.id, code: p.project_code, name: p.project_name, invoiced, collected, outstanding: Math.max(0, invoiced - collected) };
      })
      .filter((x) => x.invoiced > 0);
  }, [data]);

  if (!data || !summary) return null;

  const invoiceNo = (invId: string) => data.invoices.find((i) => i.id === invId)?.invoice_number || "—";
  const selectedInvoice = data.invoices.find((i) => i.id === form.invoice_id);
  const previewBalance = selectedInvoice ? Math.max(0, selectedInvoice.total_amount - selectedInvoice.amount_collected - Number(form.amount_received || 0)) : 0;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/crm/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Recorded ${json.record.collection_code} — Balance recalculated!`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmCollection>[] = [
    { key: "code", label: "Collection ID", sortValue: (r) => r.collection_code, exportValue: (r) => r.collection_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.collection_code}</span> },
    { key: "cust", label: "Customer & Invoice", exportValue: (r) => `${accountName(r.customer_id)} (${invoiceNo(r.invoice_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{accountName(r.customer_id)}</div><div className="font-mono text-xs text-slate-500">{invoiceNo(r.invoice_id)}</div></div> },
    { key: "date", label: "Date & Mode", sortValue: (r) => r.payment_date, exportValue: (r) => r.payment_date, render: (r) => <div className="text-xs"><div>{formatDate(r.payment_date)}</div><div className="text-slate-400">{r.payment_mode} · {r.transaction_reference}</div></div> },
    { key: "inv", label: "Invoice Value", align: "right", exportValue: (r) => r.invoice_value, render: (r) => <span className="text-xs text-slate-600">{formatINRCompact(r.invoice_value)}</span> },
    { key: "rec", label: "Received", align: "right", sortValue: (r) => r.amount_received, exportValue: (r) => r.amount_received, render: (r) => <span className="font-bold text-emerald-700">{formatINRCompact(r.amount_received)}</span> },
    { key: "bal", label: "Balance", align: "right", sortValue: (r) => r.balance_amount, exportValue: (r) => r.balance_amount, render: (r) => <span className={`font-semibold ${r.balance_amount > 0 ? "text-amber-700" : "text-emerald-700"}`}>{formatINRCompact(r.balance_amount)}</span> },
  ];

  return (
    <div className="space-y-5">
      <CrmPageHeader
        title="Collections & Receivables"
        subtitle="Record payments, auto-recalculate Balance = Invoice Value − Received & track customer/project collections"
        actions={can("collections", "create") && <button type="button" onClick={() => { const openInv = data.invoices.find((i) => i.status !== "Paid") || data.invoices[0]; setForm({ invoice_id: openInv?.id || "", amount_received: openInv ? Math.max(0, openInv.total_amount - openInv.amount_collected) : 0, payment_date: todayISO(), payment_mode: "RTGS" }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />Record Collection</button>}
      />

      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="card p-4"><div className="text-[11px] font-semibold uppercase text-slate-500">Total Invoiced</div><div className="mt-1 text-xl font-bold text-slate-900">{formatINRCompact(summary.totalInvoiced)}</div></div>
        <div className="card p-4"><div className="text-[11px] font-semibold uppercase text-slate-500">Total Collected</div><div className="mt-1 text-xl font-bold text-emerald-700">{formatINRCompact(summary.totalCollected)}</div></div>
        <div className="card p-4"><div className="text-[11px] font-semibold uppercase text-slate-500">Outstanding</div><div className="mt-1 text-xl font-bold text-amber-700">{formatINRCompact(summary.outstanding)}</div></div>
        <div className="card p-4"><div className="text-[11px] font-semibold uppercase text-slate-500">Overdue Amount</div><div className="mt-1 text-xl font-bold text-red-600">{formatINRCompact(summary.overdue)}</div></div>
        <div className="card p-4"><div className="text-[11px] font-semibold uppercase text-slate-500">Collection Rate</div><div className="mt-1 text-xl font-bold text-blue-700">{summary.collectionPct}%</div></div>
      </div>

      <div className="flex gap-2">
        {(
          [
            { id: "ledger", label: "Payment Ledger" },
            { id: "customer", label: "Customer-Wise Collections" },
            { id: "project", label: "Project-Wise Collections" },
          ] as const
        ).map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${tab === t.id ? "bg-navy-900 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === "ledger" && (
        <CrmDataTable rows={data.collections} columns={columns} searchPlaceholder="Search Collection ID, Invoice, UTR..." searchFilter={(r, q) => r.collection_code.toLowerCase().includes(q) || r.transaction_reference.toLowerCase().includes(q) || invoiceNo(r.invoice_id).toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)} exportTitle="SWELECT CRM - Collections" exportFilename="swelect-collections" canExport={can("collections", "export")} />
      )}

      {tab === "customer" && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Customer Account</th><th className="p-4 text-right">Invoiced</th><th className="p-4 text-right">Collected</th><th className="p-4 text-right">Outstanding</th><th className="p-4 text-center">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {customerSummary.map((c) => (
                <tr key={c.id}><td className="p-4 font-semibold text-slate-900">{c.name}</td><td className="p-4 text-right">{formatINR(c.invoiced)}</td><td className="p-4 text-right font-semibold text-emerald-700">{formatINR(c.collected)}</td><td className="p-4 text-right font-semibold text-amber-700">{formatINR(c.outstanding)}</td><td className="p-4 text-center"><CrmBadge status={c.outstanding === 0 ? "Paid" : "Partially Paid"} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "project" && (
        <div className="card overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Project</th><th className="p-4 text-right">Invoiced</th><th className="p-4 text-right">Collected</th><th className="p-4 text-right">Outstanding</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {projectSummary.map((p) => (
                <tr key={p.id}><td className="p-4"><span className="mr-2 font-mono text-xs font-bold text-blue-700">{p.code}</span><span className="font-semibold text-slate-900">{p.name}</span></td><td className="p-4 text-right">{formatINR(p.invoiced)}</td><td className="p-4 text-right font-semibold text-emerald-700">{formatINR(p.collected)}</td><td className="p-4 text-right font-semibold text-amber-700">{formatINR(p.outstanding)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Customer Payment" size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Invoice Number" required>
              <select required className={crmInputCls} value={form.invoice_id || ""} onChange={(e) => { const inv = data.invoices.find((i) => i.id === e.target.value); setForm({ ...form, invoice_id: e.target.value, amount_received: inv ? Math.max(0, inv.total_amount - inv.amount_collected) : 0 }); }}>
                <option value="">Select Invoice...</option>
                {data.invoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_number} · {accountName(i.customer_id)} (Bal: {formatINRCompact(Math.max(0, i.total_amount - i.amount_collected))})</option>)}
              </select>
            </CrmField>
            <CrmField label="Amount Received (₹)" required><input type="number" required className={crmInputCls} value={form.amount_received ?? ""} onChange={(e) => setForm({ ...form, amount_received: Number(e.target.value) })} /></CrmField>
            <CrmField label="Payment Date" required><input type="date" required className={crmInputCls} value={form.payment_date || todayISO()} onChange={(e) => setForm({ ...form, payment_date: e.target.value })} /></CrmField>
            <CrmField label="Payment Mode" required><select className={crmInputCls} value={form.payment_mode || "RTGS"} onChange={(e) => setForm({ ...form, payment_mode: e.target.value as CrmCollection["payment_mode"] })}>{PAYMENT_MODES.map((m) => <option key={m}>{m}</option>)}</select></CrmField>
            <CrmField label="Transaction Reference" required><input required className={crmInputCls} value={form.transaction_reference || ""} onChange={(e) => setForm({ ...form, transaction_reference: e.target.value })} /></CrmField>
          </div>
          {selectedInvoice && (
            <div className="flex justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
              <span>Auto-Calculated Remaining Balance After Payment:</span>
              <span>{formatINR(previewBalance)}</span>
            </div>
          )}
          <CrmField label="Remarks"><textarea rows={2} className={crmInputCls} value={form.remarks || ""} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Recording..." : "Save Collection"}</button>
          </div>
        </form>
      </CrmModal>
    </div>
  );
}
