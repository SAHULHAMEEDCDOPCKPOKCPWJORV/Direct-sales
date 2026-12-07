"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Edit3, Plus } from "lucide-react";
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
import { MILESTONE_STATUSES } from "@/lib/swelect-constants";
import { formatDate, todayISO } from "@/lib/swelect-utils";
import type { CrmMilestone } from "@/lib/swelect-types";

export default function MilestonesPage() {
  const { data, user, can, refresh, notifyToast, drillFilter, clearDrillFilter, userName } = useSwelect();
  const [bucket, setBucket] = useState<"ALL" | "Completed" | "Pending" | "Delayed" | "Upcoming">("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmMilestone | null>(null);
  const [form, setForm] = useState<Partial<CrmMilestone>>({ status: "Pending", completion_percentage: 0, planned_start_date: todayISO(), planned_end_date: todayISO() });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.project_id) {
      setProjectFilter(drillFilter.project_id);
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const today = todayISO();

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.milestones.filter((m) => {
      if (projectFilter !== "ALL" && m.project_id !== projectFilter) return false;
      if (bucket === "Completed") return m.status === "Completed";
      if (bucket === "Pending") return m.status === "Pending" || m.status === "In Progress";
      if (bucket === "Delayed") return m.status === "Delayed" || (m.status !== "Completed" && m.planned_end_date < today);
      if (bucket === "Upcoming") return m.status === "Pending" && m.planned_start_date >= today;
      return true;
    });
  }, [data, projectFilter, bucket, today]);

  if (!data) return null;

  const projectName = (pid: string) => {
    const p = data.projects.find((x) => x.id === pid);
    return p ? `${p.project_code} · ${p.project_name}` : "—";
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/milestones/${editing.id}` : "/api/crm/milestones", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Milestone ${json.record.milestone_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmMilestone>[] = [
    { key: "code", label: "Milestone ID", sortValue: (r) => r.milestone_code, exportValue: (r) => r.milestone_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.milestone_code}</span> },
    { key: "name", label: "Milestone & Project", exportValue: (r) => `${r.milestone_name} (${projectName(r.project_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{r.milestone_name}</div><div className="text-xs text-slate-500">{projectName(r.project_id)}</div></div> },
    { key: "planned", label: "Planned Window", sortValue: (r) => r.planned_start_date, exportValue: (r) => `${r.planned_start_date} to ${r.planned_end_date}`, render: (r) => <span className="text-xs text-slate-700">{formatDate(r.planned_start_date)} → {formatDate(r.planned_end_date)}</span> },
    { key: "pct", label: "Completion", sortValue: (r) => r.completion_percentage, exportValue: (r) => `${r.completion_percentage}%`, render: (r) => <div className="flex w-28 items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600" style={{ width: `${r.completion_percentage}%` }} /></div><span className="text-xs font-semibold">{r.completion_percentage}%</span></div> },
    { key: "resp", label: "Responsible", exportValue: (r) => userName(r.responsible_person), render: (r) => <span className="text-xs">{userName(r.responsible_person)}</span> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    { key: "actions", label: "Edit", render: (r) => can("milestones", "edit") && <button type="button" onClick={() => { setEditing(r); setForm({ ...r }); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button> },
  ];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Milestone Management"
        subtitle="Track completed, pending, delayed & upcoming project execution milestones"
        actions={can("milestones", "create") && <button type="button" onClick={() => { setEditing(null); setForm({ project_id: data.projects[0]?.id || "", status: "Pending", completion_percentage: 0, planned_start_date: todayISO(), planned_end_date: todayISO(), responsible_person: user?.id }); setModalOpen(true); }} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Milestone</button>}
      />

      <div className="flex flex-wrap gap-2">
        {(["ALL", "Completed", "Pending", "Delayed", "Upcoming"] as const).map((b) => (
          <button key={b} type="button" onClick={() => setBucket(b)} className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition ${bucket === b ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
            {b === "ALL" ? "All Milestones" : `${b} Milestones`}
          </button>
        ))}
      </div>

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Milestone ID, name, project..."
        searchFilter={(r, q) => r.milestone_code.toLowerCase().includes(q) || r.milestone_name.toLowerCase().includes(q) || projectName(r.project_id).toLowerCase().includes(q)}
        exportTitle="SWELECT CRM - Milestones"
        exportFilename="swelect-milestones"
        canExport={can("milestones", "export")}
        filters={<select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Projects</option>{data.projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} · {p.project_name}</option>)}</select>}
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Milestone · ${editing.milestone_code}` : "Create Milestone"} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Project" required>
              <select required className={crmInputCls} value={form.project_id || ""} onChange={(e) => setForm({ ...form, project_id: e.target.value })}>
                <option value="">Select Project...</option>
                {data.projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} · {p.project_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Milestone Name" required><input required className={crmInputCls} value={form.milestone_name || ""} onChange={(e) => setForm({ ...form, milestone_name: e.target.value })} /></CrmField>
            <CrmField label="Weightage (%)"><input type="number" min={0} max={100} step="0.1" className={crmInputCls} value={form.weightage_percent ?? 0} onChange={(e) => setForm({ ...form, weightage_percent: Number(e.target.value) })} /></CrmField>
            <CrmField label="Planned Start" required><input type="date" required className={crmInputCls} value={form.planned_start_date || today} onChange={(e) => setForm({ ...form, planned_start_date: e.target.value })} /></CrmField>
            <CrmField label="Planned End" required><input type="date" required className={crmInputCls} value={form.planned_end_date || today} onChange={(e) => setForm({ ...form, planned_end_date: e.target.value })} /></CrmField>
            <CrmField label="Status"><select className={crmInputCls} value={form.status || "Pending"} onChange={(e) => setForm({ ...form, status: e.target.value as CrmMilestone["status"] })}>{MILESTONE_STATUSES.map((s) => <option key={s}>{s}</option>)}</select></CrmField>
            <CrmField label="Completion (%)"><input type="number" min={0} max={100} className={crmInputCls} value={form.completion_percentage ?? 0} onChange={(e) => setForm({ ...form, completion_percentage: Number(e.target.value) })} /></CrmField>
          </div>
          <CrmField label="Remarks"><textarea rows={2} className={crmInputCls} value={form.remarks || ""} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Milestone"}</button>
          </div>
        </form>
      </CrmModal>
    </div>
  );
}
