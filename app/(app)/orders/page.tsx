"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Edit3, FolderKanban, Plus } from "lucide-react";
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
import { ORDER_STATUSES, SWELECT_PROJECT_TYPES } from "@/lib/swelect-constants";
import { formatDate, formatINRCompact, formatMW, todayISO } from "@/lib/swelect-utils";
import type { CrmOrder } from "@/lib/swelect-types";

export default function OrdersPage() {
  const { data, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName, dealName, navigateWithFilter } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmOrder | null>(null);
  const [form, setForm] = useState<Partial<CrmOrder>>({ status: "PO Received", po_date: todayISO() });
  const [selected, setSelected] = useState<CrmOrder | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.deal_id && data) {
      const d = data.deals.find((x) => x.id === drillFilter.deal_id);
      if (d) {
        setEditing(null);
        setForm({ deal_id: d.id, customer_id: d.customer_id, project_name: d.deal_name, project_type: d.project_type, capacity_mw: d.required_capacity_mw, order_value: d.deal_value, po_date: todayISO(), status: "PO Received" });
        setModalOpen(true);
      }
      clearDrillFilter();
    }
  }, [drillFilter, data, clearDrillFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.orders.filter((o) => (statusFilter === "ALL" ? true : o.status === statusFilter));
  }, [data, statusFilter]);

  if (!data) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/orders/${editing.id}` : "/api/crm/orders", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, sap_sync_status: form.sap_sales_order_number ? "Manual Reference" : "Not Synced" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Order ${json.record.order_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmOrder>[] = [
    { key: "code", label: "Order ID", sortValue: (r) => r.order_code, exportValue: (r) => r.order_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.order_code}</span> },
    { key: "proj", label: "Project & Customer", exportValue: (r) => `${r.project_name} (${accountName(r.customer_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{r.project_name}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)} · {dealName(r.deal_id)}</div></div> },
    { key: "po", label: "PO / SAP SO", exportValue: (r) => r.po_number || "", render: (r) => <div className="text-xs"><div className="font-mono font-medium">{r.po_number || "Awaiting PO"}</div><div className="text-[11px] text-slate-400">SAP SO: {r.sap_sales_order_number || "Not Synced"}</div></div> },
    { key: "cap", label: "Capacity", exportValue: (r) => r.capacity_mw, render: (r) => <span className="text-xs font-semibold">{formatMW(r.capacity_mw)}</span> },
    { key: "val", label: "Order Value", align: "right", sortValue: (r) => r.order_value, exportValue: (r) => r.order_value, render: (r) => <span className="font-bold text-emerald-700">{formatINRCompact(r.order_value)}</span> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {can("orders", "edit") && <button type="button" onClick={() => { setEditing(r); setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button>}
          {r.status !== "Project Created" && can("projects", "create") && (
            <button type="button" onClick={() => navigateWithFilter("/projects", { order_id: r.id })} className="flex items-center gap-1 rounded-lg bg-navy-900 px-2.5 py-1 text-[11px] font-semibold text-white">
              <FolderKanban className="h-3 w-3" />Create Project
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Order Management"
        subtitle="Track Customer POs, SAP Sales Orders & trigger Project Creation from Order Won"
        actions={can("orders", "create") && <button type="button" onClick={() => { const d = data.deals[0]; setEditing(null); setForm({ deal_id: d?.id || "", customer_id: d?.customer_id || "", project_name: d?.deal_name || "", project_type: d?.project_type || "Rooftop", capacity_mw: d?.required_capacity_mw || 0, order_value: d?.deal_value || 0, po_date: todayISO(), status: "PO Received" }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />Record Order / PO</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Order ID, PO No., SAP SO, Project..."
        searchFilter={(r, q) => r.order_code.toLowerCase().includes(q) || r.project_name.toLowerCase().includes(q) || (r.po_number || "").toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Orders"
        exportFilename="swelect-orders"
        canExport={can("orders", "export")}
        filters={<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Order · ${editing.order_code}` : "Record Order / PO"} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Related Deal" required>
              <select required className={crmInputCls} value={form.deal_id || ""} onChange={(e) => { const d = data.deals.find((x) => x.id === e.target.value); setForm({ ...form, deal_id: e.target.value, customer_id: d?.customer_id, project_name: d?.deal_name || form.project_name, project_type: d?.project_type || form.project_type, capacity_mw: d?.required_capacity_mw || form.capacity_mw, order_value: d?.deal_value || form.order_value }); }}>
                <option value="">Select Deal...</option>
                {data.deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} · {d.deal_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Name" required><input required className={crmInputCls} value={form.project_name || ""} onChange={(e) => setForm({ ...form, project_name: e.target.value })} /></CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>{SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}</select>
            </CrmField>
            <CrmField label="Capacity (MW)" required><input type="number" step="0.01" required className={crmInputCls} value={form.capacity_mw ?? 0} onChange={(e) => setForm({ ...form, capacity_mw: Number(e.target.value) })} /></CrmField>
            <CrmField label="Order Value (₹)" required><input type="number" required className={crmInputCls} value={form.order_value ?? 0} onChange={(e) => setForm({ ...form, order_value: Number(e.target.value) })} /></CrmField>
            <CrmField label="Order Status"><select className={crmInputCls} value={form.status || "PO Received"} onChange={(e) => setForm({ ...form, status: e.target.value as CrmOrder["status"] })}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></CrmField>
            <CrmField label="PO Number"><input className={crmInputCls} value={form.po_number || ""} onChange={(e) => setForm({ ...form, po_number: e.target.value })} /></CrmField>
            <CrmField label="PO Date"><input type="date" className={crmInputCls} value={form.po_date || ""} onChange={(e) => setForm({ ...form, po_date: e.target.value })} /></CrmField>
            <CrmField label="SAP Sales Order No."><input className={crmInputCls} value={form.sap_sales_order_number || ""} onChange={(e) => setForm({ ...form, sap_sales_order_number: e.target.value })} /></CrmField>
          </div>
          <CrmField label="Delivery Information"><textarea rows={2} className={crmInputCls} value={form.delivery_information || ""} onChange={(e) => setForm({ ...form, delivery_information: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Order"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.order_code} · ${selected.project_name}` : ""} subtitle={selected ? `${accountName(selected.customer_id)} · ${formatINRCompact(selected.order_value)}` : ""}>
        {selected && (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <CrmBadge status={selected.status} />
              {selected.status !== "Project Created" && can("projects", "create") && (
                <button type="button" onClick={() => navigateWithFilter("/projects", { order_id: selected.id })} className="flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-1.5 text-xs font-semibold text-white"><FolderKanban className="h-3.5 w-3.5" />Create Project</button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">PO Number:</span> <strong>{selected.po_number || "—"}</strong></div>
              <div><span className="text-slate-400">PO Date:</span> <strong>{formatDate(selected.po_date)}</strong></div>
              <div><span className="text-slate-400">SAP SO No:</span> <strong>{selected.sap_sales_order_number || "Not Synced"}</strong></div>
              <div className="col-span-2"><span className="text-slate-400">Delivery:</span> {selected.delivery_information || "—"}</div>
            </div>
            <CrmAttachmentManager module="orders" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
