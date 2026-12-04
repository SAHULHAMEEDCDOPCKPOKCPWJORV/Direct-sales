"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CopyPlus, GitCompare, Plus } from "lucide-react";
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
import { QUOTATION_STATUSES, QUOTATION_TYPES } from "@/lib/swelect-constants";
import { formatDate, formatINR, formatINRCompact, todayISO } from "@/lib/swelect-utils";
import type { CrmQuotation } from "@/lib/swelect-types";

export default function QuotationsPage() {
  const { data, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName, dealName } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [compareModal, setCompareModal] = useState<string | null>(null);
  const [selected, setSelected] = useState<CrmQuotation | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<CrmQuotation>>({
    quotation_type: "Budgetary Quotation",
    quotation_date: todayISO(),
    validity_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    material_cost: 0,
    installation_cost: 0,
    other_cost: 0,
    margin_percent: 12,
    gst_percent: 13.8,
    approval_status: "Draft",
  });

  useEffect(() => {
    if (drillFilter.deal_id) {
      setForm((p) => ({ ...p, deal_id: drillFilter.deal_id }));
      setModalOpen(true);
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const computedTotal = useMemo(() => {
    const base = Number(form.material_cost || 0) + Number(form.installation_cost || 0) + Number(form.other_cost || 0);
    return Math.round(base * (1 + Number(form.margin_percent || 0) / 100) * (1 + Number(form.gst_percent ?? 13.8) / 100));
  }, [form.material_cost, form.installation_cost, form.other_cost, form.margin_percent, form.gst_percent]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.quotations.filter((q) => {
      if (statusFilter !== "ALL" && q.approval_status !== statusFilter) return false;
      if (typeFilter !== "ALL" && q.quotation_type !== typeFilter) return false;
      return true;
    });
  }, [data, statusFilter, typeFilter]);

  if (!data) return null;

  function openNew(fromQuote?: CrmQuotation) {
    if (fromQuote) {
      setForm({ ...fromQuote, id: undefined, quotation_number: undefined, quotation_type: "Revised Quotation", quotation_date: todayISO(), approval_status: "Draft" });
    } else {
      setForm({ deal_id: data?.deals[0]?.id || "", quotation_type: "Budgetary Quotation", quotation_date: todayISO(), validity_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), material_cost: 0, installation_cost: 0, other_cost: 0, margin_percent: 12, gst_percent: 13.8, approval_status: "Draft" });
    }
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/crm/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, total_quotation_value: computedTotal }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Quotation ${json.record.quotation_number}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function updateQuoteStatus(q: CrmQuotation, approval_status: CrmQuotation["approval_status"]) {
    const res = await fetch(`/api/crm/quotations/${q.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approval_status }),
    });
    if (res.ok) {
      notifyToast("success", `${q.quotation_number} updated to ${approval_status}`);
      setSelected((prev) => (prev ? { ...prev, approval_status } : null));
      await refresh();
    }
  }

  const columns: DataColumn<CrmQuotation>[] = [
    { key: "no", label: "Quotation No.", sortValue: (r) => r.quotation_number, exportValue: (r) => r.quotation_number, render: (r) => <div><span className="font-mono text-xs font-bold text-blue-700">{r.quotation_number}</span><div className="text-[11px] text-slate-400">Version {r.version}</div></div> },
    { key: "deal", label: "Deal & Customer", exportValue: (r) => `${dealName(r.deal_id)} (${accountName(r.customer_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{dealName(r.deal_id)}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)}</div></div> },
    { key: "type", label: "Type", exportValue: (r) => r.quotation_type, render: (r) => <CrmBadge status={r.quotation_type} /> },
    { key: "val", label: "Total Value", align: "right", sortValue: (r) => r.total_quotation_value, exportValue: (r) => r.total_quotation_value, render: (r) => <div className="text-right"><div className="font-bold text-slate-900">{formatINRCompact(r.total_quotation_value)}</div><div className="text-[11px] text-slate-400">Margin {r.margin_percent}% · GST {r.gst_percent}%</div></div> },
    { key: "dates", label: "Date / Validity", exportValue: (r) => r.quotation_date, render: (r) => <div className="text-xs"><div>{formatDate(r.quotation_date)}</div><div className="text-slate-400">Valid till {formatDate(r.validity_date)}</div></div> },
    { key: "status", label: "Approval Status", exportValue: (r) => r.approval_status, render: (r) => <CrmBadge status={r.approval_status} /> },
    {
      key: "actions",
      label: "Versions",
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => setCompareModal(r.quotation_group_code)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700" title="Compare Versions"><GitCompare className="h-3.5 w-3.5" /></button>
          {can("quotations", "create") && <button type="button" onClick={() => openNew(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700" title="Revise"><CopyPlus className="h-3.5 w-3.5" /></button>}
        </div>
      ),
    },
  ];

  const compareVersions = compareModal ? data.quotations.filter((q) => q.quotation_group_code === compareModal).sort((a, b) => a.version - b.version) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Quotations & Negotiations"
        subtitle="Budgetary, Firm & Revised quotations with preserved version history, side-by-side comparison & approval"
        actions={can("quotations", "create") && <button type="button" onClick={() => openNew()} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Quotation</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Quotation No., Deal, Customer, SAP Quote..."
        searchFilter={(r, q) => r.quotation_number.toLowerCase().includes(q) || dealName(r.deal_id).toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Quotations"
        exportFilename="swelect-quotations"
        canExport={can("quotations", "export")}
        filters={
          <>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Types</option>{QUOTATION_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option>{QUOTATION_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </>
        }
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title="Create / Revise Quotation" size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Related Deal" required>
              <select required className={crmInputCls} value={form.deal_id || ""} onChange={(e) => setForm({ ...form, deal_id: e.target.value })}>
                <option value="">Select Deal...</option>
                {data.deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} · {d.deal_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Quotation Type" required>
              <select className={crmInputCls} value={form.quotation_type || "Budgetary Quotation"} onChange={(e) => setForm({ ...form, quotation_type: e.target.value as CrmQuotation["quotation_type"] })}>
                {QUOTATION_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </CrmField>
            <CrmField label="Approval Status">
              <select className={crmInputCls} value={form.approval_status || "Draft"} onChange={(e) => setForm({ ...form, approval_status: e.target.value as CrmQuotation["approval_status"] })}>
                {QUOTATION_STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </CrmField>
            <CrmField label="Material Cost (₹)" required><input type="number" required className={crmInputCls} value={form.material_cost ?? 0} onChange={(e) => setForm({ ...form, material_cost: Number(e.target.value) })} /></CrmField>
            <CrmField label="Installation Cost (₹)" required><input type="number" required className={crmInputCls} value={form.installation_cost ?? 0} onChange={(e) => setForm({ ...form, installation_cost: Number(e.target.value) })} /></CrmField>
            <CrmField label="Other Costs (₹)"><input type="number" className={crmInputCls} value={form.other_cost ?? 0} onChange={(e) => setForm({ ...form, other_cost: Number(e.target.value) })} /></CrmField>
            <CrmField label="Margin (%)"><input type="number" step="0.1" className={crmInputCls} value={form.margin_percent ?? 12} onChange={(e) => setForm({ ...form, margin_percent: Number(e.target.value) })} /></CrmField>
            <CrmField label="GST (%)"><input type="number" step="0.1" className={crmInputCls} value={form.gst_percent ?? 13.8} onChange={(e) => setForm({ ...form, gst_percent: Number(e.target.value) })} /></CrmField>
            <CrmField label="SAP Quotation No."><input className={crmInputCls} value={form.sap_quotation_number || ""} onChange={(e) => setForm({ ...form, sap_quotation_number: e.target.value })} /></CrmField>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 p-4">
            <span className="text-xs font-semibold text-blue-900">Computed Total Value (Cost + Margin + GST):</span>
            <span className="text-lg font-bold text-blue-800">{formatINR(computedTotal)}</span>
          </div>
          <CrmField label="Negotiation Notes"><textarea rows={2} className={crmInputCls} value={form.negotiation_notes || ""} onChange={(e) => setForm({ ...form, negotiation_notes: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Quotation"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={Boolean(compareModal)} onClose={() => setCompareModal(null)} title={`Version Comparison · ${compareModal}`} size="xl">
        <table className="w-full border-collapse text-xs">
          <thead><tr className="border-b border-slate-200 bg-slate-50 text-left"><th className="p-3">Version</th><th className="p-3">Type</th><th className="p-3 text-right">Material</th><th className="p-3 text-right">Margin %</th><th className="p-3 text-right">Total</th><th className="p-3">Status</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {compareVersions.map((v) => (
              <tr key={v.id}><td className="p-3 font-mono font-bold text-blue-700">{v.quotation_number}</td><td className="p-3">{v.quotation_type}</td><td className="p-3 text-right">{formatINR(v.material_cost)}</td><td className="p-3 text-right">{v.margin_percent}%</td><td className="p-3 text-right font-bold">{formatINR(v.total_quotation_value)}</td><td className="p-3"><CrmBadge status={v.approval_status} /></td></tr>
            ))}
          </tbody>
        </table>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.quotation_number} · ${selected.quotation_type}` : ""} subtitle={selected ? `${dealName(selected.deal_id)} · ${accountName(selected.customer_id)}` : ""}>
        {selected && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <CrmBadge status={selected.approval_status} />
              <div className="flex gap-2">
                {can("quotations", "approve") && (selected.approval_status === "Draft" || selected.approval_status === "Pending Approval") && (
                  <button type="button" onClick={() => updateQuoteStatus(selected, "Approved")} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"><CheckCircle2 className="h-3.5 w-3.5" />Approve</button>
                )}
                {can("quotations", "create") && (
                  <button type="button" onClick={() => openNew(selected)} className="flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white"><CopyPlus className="h-3.5 w-3.5" />Revise Quote</button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">Material Cost:</span> <strong>{formatINR(selected.material_cost)}</strong></div>
              <div><span className="text-slate-400">Installation:</span> <strong>{formatINR(selected.installation_cost)}</strong></div>
              <div><span className="text-slate-400">Total Value:</span> <strong className="text-blue-700">{formatINR(selected.total_quotation_value)}</strong></div>
              <div><span className="text-slate-400">SAP Quote:</span> <strong>{selected.sap_quotation_number || "Not Synced"}</strong></div>
            </div>
            <CrmAttachmentManager module="quotations" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
