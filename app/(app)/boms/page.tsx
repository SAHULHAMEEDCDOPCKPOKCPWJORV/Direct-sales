"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ClipboardCheck, Edit3, GitBranch, Plus } from "lucide-react";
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
import { BOM_STATUSES } from "@/lib/swelect-constants";
import { formatDate, formatMW, todayISO } from "@/lib/swelect-utils";
import type { BomStatus, CrmBom } from "@/lib/swelect-types";

export default function BomsPage() {
  const { data, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName, dealName, userName } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmBom | null>(null);
  const [form, setForm] = useState<Partial<CrmBom>>({ assigned_date: todayISO(), status: "Open" });
  const [selected, setSelected] = useState<CrmBom | null>(null);
  const [revModal, setRevModal] = useState(false);
  const [revForm, setRevForm] = useState({ change_description: "", submission_date: todayISO(), document_name: "", status: "Submitted" as BomStatus });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.pending) { setStatusFilter("PENDING_ONLY"); clearDrillFilter(); }
    else if (drillFilter.deal_id) { setForm({ deal_id: drillFilter.deal_id, assigned_date: todayISO(), status: "Open" }); setModalOpen(true); clearDrillFilter(); }
  }, [drillFilter, clearDrillFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.boms.filter((b) => {
      if (statusFilter === "PENDING_ONLY") return !["Approved", "Closed"].includes(b.status);
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      return true;
    });
  }, [data, statusFilter]);

  if (!data) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/boms/${editing.id}` : "/api/crm/boms", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved BOM ${json.record.bom_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleAddRevision(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/boms/${selected.id}/revisions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(revForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Added BOM Revision ${json.revision.revision_number}`);
      setRevModal(false);
      setSelected(json.bom);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmBom>[] = [
    { key: "code", label: "BOM ID", sortValue: (r) => r.bom_code, exportValue: (r) => r.bom_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.bom_code}</span> },
    { key: "deal", label: "Deal & Customer", exportValue: (r) => dealName(r.deal_id), render: (r) => <div><div className="font-semibold text-slate-900">{dealName(r.deal_id)}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)}</div></div> },
    { key: "cap", label: "Capacity", sortValue: (r) => r.project_capacity_mw, exportValue: (r) => r.project_capacity_mw, render: (r) => <span className="text-xs font-semibold">{formatMW(r.project_capacity_mw)}</span> },
    { key: "rev", label: "Revision", exportValue: (r) => `Rev ${r.current_revision}`, render: (r) => <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold">Rev {r.current_revision}</span> },
    { key: "eng", label: "Design Engineer", exportValue: (r) => userName(r.assigned_design_engineer), render: (r) => <span className="text-xs">{userName(r.assigned_design_engineer)}</span> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    { key: "actions", label: "Edit", render: (r) => can("boms", "edit") && <div onClick={(e) => e.stopPropagation()}><button type="button" onClick={() => { setEditing(r); setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button></div> },
  ];

  const revisions = selected ? data.bom_revisions.filter((rv) => rv.bom_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Design & Bill of Materials (BOM)"
        subtitle="Assign Design Engineers, upload BOM revisions & notify Sales upon BOM completion"
        actions={can("boms", "create") && <button type="button" onClick={() => { setEditing(null); setForm({ deal_id: data.deals[0]?.id || "", project_capacity_mw: data.deals[0]?.required_capacity_mw || 0, assigned_date: todayISO(), status: "Open" }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />New BOM Request</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search BOM ID, Deal, Customer, Designer..."
        searchFilter={(r, q) => r.bom_code.toLowerCase().includes(q) || dealName(r.deal_id).toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - BOM Register"
        exportFilename="swelect-boms"
        canExport={can("boms", "export")}
        filters={<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option><option value="PENDING_ONLY">Pending Only</option>{BOM_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit BOM · ${editing.bom_code}` : "Create BOM Request"} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Related Deal" required>
              <select required className={crmInputCls} value={form.deal_id || ""} onChange={(e) => { const d = data.deals.find((x) => x.id === e.target.value); setForm({ ...form, deal_id: e.target.value, project_capacity_mw: d?.required_capacity_mw || form.project_capacity_mw }); }}>
                <option value="">Select Deal...</option>
                {data.deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} · {d.deal_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Capacity (MW)" required><input type="number" step="0.01" required className={crmInputCls} value={form.project_capacity_mw ?? 0} onChange={(e) => setForm({ ...form, project_capacity_mw: Number(e.target.value) })} /></CrmField>
            <CrmField label="Design Engineer">
              <select className={crmInputCls} value={form.assigned_design_engineer || ""} onChange={(e) => setForm({ ...form, assigned_design_engineer: e.target.value })}>
                <option value="">Select Designer...</option>
                {data.employees.filter((e) => e.status === "Active").map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Required Date"><input type="date" className={crmInputCls} value={form.required_completion_date || ""} onChange={(e) => setForm({ ...form, required_completion_date: e.target.value })} /></CrmField>
            <CrmField label="Status">
              <select className={crmInputCls} value={form.status || "Open"} onChange={(e) => setForm({ ...form, status: e.target.value as BomStatus })}>{BOM_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            </CrmField>
            <CrmField label="Document Ref"><input className={crmInputCls} value={form.document_name || ""} onChange={(e) => setForm({ ...form, document_name: e.target.value })} /></CrmField>
          </div>
          <CrmField label="Remarks"><textarea rows={2} className={crmInputCls} value={form.remarks || ""} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save BOM"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={revModal} onClose={() => setRevModal(false)} title={`Add Revision · ${selected?.bom_code}`} size="md">
        <form onSubmit={handleAddRevision} className="space-y-4">
          <CrmField label="Change Description" required><textarea required rows={3} className={crmInputCls} value={revForm.change_description} onChange={(e) => setRevForm({ ...revForm, change_description: e.target.value })} /></CrmField>
          <CrmField label="Status"><select className={crmInputCls} value={revForm.status} onChange={(e) => setRevForm({ ...revForm, status: e.target.value as BomStatus })}>{BOM_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></CrmField>
          <CrmField label="Document Ref"><input className={crmInputCls} value={revForm.document_name} onChange={(e) => setRevForm({ ...revForm, document_name: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setRevModal(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">{saving ? "Uploading..." : "Save Revision"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.bom_code} · Rev ${selected.current_revision}` : ""} subtitle={selected ? `${dealName(selected.deal_id)} · ${formatMW(selected.project_capacity_mw)}` : ""}>
        {selected && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <CrmBadge status={selected.status} />
              <div className="flex flex-wrap gap-2">
                {can("boms", "approve") && selected.status !== "Approved" && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(`/api/crm/boms/${selected.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: "Approved" }),
                        });
                        if (res.ok) {
                          const j = await res.json();
                          setSelected(j.record);
                          notifyToast("success", `${selected.bom_code} Approved! Sales notified.`);
                          await refresh();
                        }
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Approve BOM
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch(`/api/crm/boms/${selected.id}`, {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ status: "Revision Required" }),
                        });
                        if (res.ok) {
                          const j = await res.json();
                          setSelected(j.record);
                          notifyToast("info", `${selected.bom_code} marked Revision Required.`);
                          await refresh();
                        }
                      }}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
                    >
                      Request Revision
                    </button>
                  </>
                )}
                {can("boms", "edit") && <button type="button" onClick={() => setRevModal(true)} className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white flex items-center gap-1.5"><GitBranch className="h-3.5 w-3.5" />Add BOM Revision</button>}
              </div>
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700"><ClipboardCheck className="h-3.5 w-3.5 text-blue-600" />Revision History ({revisions.length})</h4>
              {revisions.map((rv) => (
                <div key={rv.id} className="mb-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <div className="flex justify-between"><span className="font-bold">Revision {rv.revision_number}</span><CrmBadge status={rv.status} /></div>
                  <p className="mt-1 text-slate-600">{rv.change_description}</p>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400"><span>{userName(rv.assigned_designer)} · {formatDate(rv.submission_date)}</span><span className="font-mono text-blue-700">{rv.document_name}</span></div>
                </div>
              ))}
            </div>
            <CrmAttachmentManager module="boms" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
