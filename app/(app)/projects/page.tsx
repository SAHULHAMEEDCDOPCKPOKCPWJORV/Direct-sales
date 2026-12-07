"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Edit3, Flag, Plus } from "lucide-react";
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
import { PROJECT_STATUSES, PROJECT_TEMPLATES, SWELECT_PROJECT_TYPES } from "@/lib/swelect-constants";
import { formatDate, formatINRCompact, formatMW, todayISO } from "@/lib/swelect-utils";
import type { CrmProject } from "@/lib/swelect-types";

export default function ProjectsPage() {
  const { data, user, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName, userName, navigateWithFilter } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmProject | null>(null);
  const [form, setForm] = useState<Partial<CrmProject>>({ project_type: "Rooftop", template_name: "Rooftop Solar EPC Standard", status: "Planning", start_date: todayISO(), progress_percent: 0 });
  const [selected, setSelected] = useState<CrmProject | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!data) return;
    if (drillFilter.order_id) {
      const ord = data.orders.find((o) => o.id === drillFilter.order_id);
      if (ord) {
        const acc = data.customers.find((a) => a.id === ord.customer_id);
        setEditing(null);
        setForm({
          order_id: ord.id,
          deal_id: ord.deal_id,
          customer_id: ord.customer_id,
          project_name: ord.project_name,
          project_type: ord.project_type,
          template_name: ord.project_type === "Ground Mount" ? "Ground Mount Utility EPC" : "Rooftop Solar EPC Standard",
          capacity_mw: ord.capacity_mw,
          project_value: ord.order_value,
          location: acc?.site_address || acc?.state || "",
          start_date: ord.expected_start_date || todayISO(),
          status: "Planning",
          project_manager: user?.id,
          progress_percent: 0,
        });
        setModalOpen(true);
      }
      clearDrillFilter();
    } else if (drillFilter.deal_id) {
      const dl = data.deals.find((d) => d.id === drillFilter.deal_id);
      if (dl) {
        const acc = data.customers.find((a) => a.id === dl.customer_id);
        setEditing(null);
        setForm({
          deal_id: dl.id,
          customer_id: dl.customer_id,
          project_name: dl.deal_name,
          project_type: dl.project_type,
          template_name: dl.project_type === "Ground Mount" ? "Ground Mount Utility EPC" : "Rooftop Solar EPC Standard",
          capacity_mw: dl.required_capacity_mw,
          project_value: dl.deal_value,
          location: acc?.site_address || acc?.state || "",
          start_date: todayISO(),
          status: "Planning",
          project_manager: user?.id,
          progress_percent: 0,
        });
        setModalOpen(true);
      }
      clearDrillFilter();
    }
  }, [drillFilter, data, user, clearDrillFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.projects.filter((p) => {
      if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && p.project_type !== typeFilter) return false;
      return true;
    });
  }, [data, statusFilter, typeFilter]);

  if (!data) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/projects/${editing.id}` : "/api/crm/projects", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Project ${json.record.project_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmProject>[] = [
    { key: "code", label: "Project ID", sortValue: (r) => r.project_code, exportValue: (r) => r.project_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.project_code}</span> },
    { key: "name", label: "Project & Customer", sortValue: (r) => r.project_name, exportValue: (r) => `${r.project_name} (${accountName(r.customer_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{r.project_name}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)} · {r.location}</div></div> },
    { key: "type", label: "Type / MW", sortValue: (r) => r.capacity_mw, exportValue: (r) => `${r.project_type} (${r.capacity_mw} MW)`, render: (r) => <div className="text-xs"><div className="font-medium">{r.project_type}</div><div className="text-slate-500">{formatMW(r.capacity_mw)}</div></div> },
    { key: "val", label: "Project Value", align: "right", sortValue: (r) => r.project_value, exportValue: (r) => r.project_value, render: (r) => <span className="font-bold text-slate-900">{formatINRCompact(r.project_value)}</span> },
    {
      key: "prog",
      label: "Progress",
      sortValue: (r) => r.progress_percent,
      exportValue: (r) => `${r.progress_percent}%`,
      render: (r) => (
        <div className="w-28">
          <div className="mb-1 text-[11px] font-semibold">{r.progress_percent}%</div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-emerald-600" style={{ width: `${r.progress_percent}%` }} /></div>
        </div>
      ),
    },
    { key: "pm", label: "Project Manager", exportValue: (r) => userName(r.project_manager), render: (r) => <span className="text-xs">{userName(r.project_manager)}</span> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    { key: "actions", label: "Edit", render: (r) => can("projects", "edit") && <div onClick={(e) => e.stopPropagation()}><button type="button" onClick={() => { setEditing(r); setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button></div> },
  ];

  const relMilestones = selected ? data.milestones.filter((m) => m.project_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Project Management (EPC, IPP & Substation)"
        subtitle="Initialize Rooftop/Ground Mount projects from won Deals or create independent IPP/Substation projects with milestone templates"
        actions={can("projects", "create") && <button type="button" onClick={() => { setEditing(null); setForm({ customer_id: data.customers[0]?.id || "", project_type: "IPP", template_name: "IPP / Substation Execution", status: "Planning", start_date: todayISO(), project_manager: user?.id, progress_percent: 0 }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Project</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Project ID, name, location, customer..."
        searchFilter={(r, q) => r.project_code.toLowerCase().includes(q) || r.project_name.toLowerCase().includes(q) || r.location.toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Projects"
        exportFilename="swelect-projects"
        canExport={can("projects", "export")}
        filters={
          <>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Types</option>{SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}</select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
          </>
        }
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Project · ${editing.project_code}` : "Create Project"} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Project Name" required><input required className={crmInputCls} value={form.project_name || ""} onChange={(e) => setForm({ ...form, project_name: e.target.value })} /></CrmField>
            <CrmField label="Customer Account (Optional for Internal IPP)">
              <select className={crmInputCls} value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: e.target.value || null })}>
                <option value="">Internal / Standalone IPP (No Customer)</option>
                {data.customers.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => setForm({ ...form, project_type: e.target.value })}>{SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}</select>
            </CrmField>
            {!editing && (
              <CrmField label="Project Template" hint="Auto-populates standard SWELECT milestones">
                <select className={crmInputCls} value={form.template_name || ""} onChange={(e) => setForm({ ...form, template_name: e.target.value })}>
                  <option value="">No Template</option>
                  {Object.keys(PROJECT_TEMPLATES).map((t) => <option key={t}>{t}</option>)}
                </select>
              </CrmField>
            )}
            <CrmField label="Capacity (MW)" required><input type="number" step="0.01" required className={crmInputCls} value={form.capacity_mw ?? 0} onChange={(e) => setForm({ ...form, capacity_mw: Number(e.target.value) })} /></CrmField>
            <CrmField label="Project Value (₹)" required><input type="number" required className={crmInputCls} value={form.project_value ?? 0} onChange={(e) => setForm({ ...form, project_value: Number(e.target.value) })} /></CrmField>
            <CrmField label="Location" required><input required className={crmInputCls} value={form.location || ""} onChange={(e) => setForm({ ...form, location: e.target.value })} /></CrmField>
            <CrmField label="Project Manager">
              <select className={crmInputCls} value={form.project_manager || ""} onChange={(e) => setForm({ ...form, project_manager: e.target.value })}>
                {data.employees.filter((e) => e.status === "Active").map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Contractor"><input className={crmInputCls} value={form.contractor || ""} onChange={(e) => setForm({ ...form, contractor: e.target.value })} /></CrmField>
            <CrmField label="Start Date"><input type="date" className={crmInputCls} value={form.start_date || todayISO()} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></CrmField>
            <CrmField label="Expected Completion"><input type="date" className={crmInputCls} value={form.expected_completion_date || ""} onChange={(e) => setForm({ ...form, expected_completion_date: e.target.value })} /></CrmField>
            <CrmField label="Project Status"><select className={crmInputCls} value={form.status || "Planning"} onChange={(e) => setForm({ ...form, status: e.target.value as CrmProject["status"] })}>{PROJECT_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></CrmField>
          </div>
          <CrmField label="Issues / Notes"><textarea rows={2} className={crmInputCls} value={form.issues_summary || ""} onChange={(e) => setForm({ ...form, issues_summary: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Project"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.project_code} · ${selected.project_name}` : ""} subtitle={selected ? `${accountName(selected.customer_id)} · ${formatMW(selected.capacity_mw)} · ${selected.location}` : ""}>
        {selected && (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <CrmBadge status={selected.status} />
              <span className="text-xs font-bold text-emerald-700">Progress: {selected.progress_percent}%</span>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">Project Manager:</span> <strong>{userName(selected.project_manager)}</strong></div>
              <div><span className="text-slate-400">Contractor:</span> <strong>{selected.contractor || "—"}</strong></div>
              <div><span className="text-slate-400">Start Date:</span> <strong>{formatDate(selected.start_date)}</strong></div>
              <div><span className="text-slate-400">Expected Completion:</span> <strong>{formatDate(selected.expected_completion_date)}</strong></div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700"><Flag className="h-3.5 w-3.5 text-blue-600" />Milestones ({relMilestones.length})</h4>
                <button type="button" onClick={() => navigateWithFilter("/milestones", { project_id: selected.id })} className="text-xs font-semibold text-blue-700 hover:underline">Manage Milestones →</button>
              </div>
              {relMilestones.map((m) => (
                <div key={m.id} className="mb-2 rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between"><span className="font-semibold text-slate-900">{m.milestone_name}</span><CrmBadge status={m.status} /></div>
                  <div className="mt-1 text-[11px] text-slate-500">Planned: {formatDate(m.planned_start_date)} → {formatDate(m.planned_end_date)} · {m.completion_percentage}%</div>
                </div>
              ))}
            </div>
            <CrmAttachmentManager module="projects" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
