"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardCheck, Compass, Edit3, Plus, ShieldCheck } from "lucide-react";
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
import { SITE_SURVEY_STATUSES } from "@/lib/swelect-constants";
import { formatDate, formatMW, todayISO } from "@/lib/swelect-utils";
import type { CrmSiteSurvey } from "@/lib/swelect-types";

export default function SiteSurveysPage() {
  const { data, can, refresh, notifyToast, drillFilter, clearDrillFilter, accountName, dealName, userName } = useSwelect();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmSiteSurvey | null>(null);
  const [form, setForm] = useState<Partial<CrmSiteSurvey>>({ location_type: "Local", priority: "Normal", days_to_complete: 3, requested_survey_date: todayISO() });
  const [selected, setSelected] = useState<CrmSiteSurvey | null>(null);
  const [ssrModal, setSsrModal] = useState(false);
  const [ssrForm, setSsrForm] = useState({ actual_survey_date: todayISO(), assessed_capacity_mw: 0, roof_or_land_condition: "", shading_analysis: "", evacuation_voltage: "", technical_remarks: "", ssr_document_name: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.pending) {
      setStatusFilter("PENDING_ONLY");
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    return data.site_surveys.filter((s) => {
      if (statusFilter === "PENDING_ONLY") return !["Approved", "Completed"].includes(s.status);
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      return true;
    });
  }, [data, statusFilter]);

  if (!data) return null;

  function openNew() {
    setEditing(null);
    setForm({ deal_id: data?.deals[0]?.id || "", location_type: "Local", priority: "Normal", days_to_complete: 3, requested_survey_date: todayISO(), status: "Requested" });
    setModalOpen(true);
  }

  function openEdit(s: CrmSiteSurvey) {
    setEditing(s);
    setForm({ ...s });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/site_surveys/${editing.id}` : "/api/crm/site_surveys", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved Site Survey ${json.record.survey_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitSsr(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/site-surveys/${selected.id}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ssrForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", "SSR Report submitted for vetting.");
      setSsrModal(false);
      if (json.survey) setSelected(json.survey);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleVetApprove(reportId: string, approval_status: "Vetted" | "Approved" | "Rejected") {
    if (!selected) return;
    const res = await fetch(`/api/site-surveys/${selected.id}/report`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ report_id: reportId, approval_status }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      notifyToast("success", `SSR ${approval_status}! Sales & Design teams notified.`);
      if (json.survey) setSelected(json.survey);
      await refresh();
    } else {
      notifyToast("error", json.error || "Action failed");
    }
  }

  const columns: DataColumn<CrmSiteSurvey>[] = [
    { key: "code", label: "Survey ID", sortValue: (r) => r.survey_code, exportValue: (r) => r.survey_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.survey_code}</span> },
    { key: "deal", label: "Deal & Customer", exportValue: (r) => `${dealName(r.deal_id)} (${accountName(r.customer_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{dealName(r.deal_id)}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)} · {r.site_location}</div></div> },
    { key: "prio", label: "Type / Priority", exportValue: (r) => `${r.location_type} - ${r.priority}`, render: (r) => <div className="flex flex-col gap-1"><span className="text-xs">{r.location_type}</span><CrmBadge status={r.priority} /></div> },
    { key: "dates", label: "Requested / Scheduled", exportValue: (r) => r.requested_survey_date, render: (r) => <div className="text-xs"><div>Req: {formatDate(r.requested_survey_date)}</div><div className="text-slate-500">Sch: {formatDate(r.scheduled_survey_date)}</div></div> },
    { key: "eng", label: "Site Engineer", exportValue: (r) => userName(r.assigned_site_engineer), render: (r) => <span className="text-xs text-slate-700">{userName(r.assigned_site_engineer)}</span> },
    { key: "status", label: "Status", sortValue: (r) => r.status, exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    { key: "actions", label: "Edit", render: (r) => can("site_surveys", "edit") && <div onClick={(e) => e.stopPropagation()}><button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button></div> },
  ];

  const selectedReports = selected ? data.survey_reports.filter((r) => r.site_survey_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Site Survey & SSR Vetting"
        subtitle="SWELECT Site Survey SOP — Request, Allocation, Schedule, SSR Upload, Vetting & Approval"
        actions={can("site_surveys", "create") && <button type="button" onClick={openNew} className="btn-primary text-xs"><Plus className="h-4 w-4" />Request Site Survey</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Survey ID, Deal, Customer, Site Location..."
        searchFilter={(r, q) => r.survey_code.toLowerCase().includes(q) || r.site_location.toLowerCase().includes(q) || dealName(r.deal_id).toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Site Surveys"
        exportFilename="swelect-site-surveys"
        canExport={can("site_surveys", "export")}
        filters={<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Statuses</option><option value="PENDING_ONLY">Pending Only</option>{SITE_SURVEY_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>}
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Manage Survey · ${editing.survey_code}` : "Raise Site Survey"} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Related Deal" required>
              <select required className={crmInputCls} value={form.deal_id || ""} onChange={(e) => setForm({ ...form, deal_id: e.target.value })}>
                <option value="">Select Deal...</option>
                {data.deals.map((d) => <option key={d.id} value={d.id}>{d.deal_code} · {d.deal_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Site Location" required><input required className={crmInputCls} value={form.site_location || ""} onChange={(e) => setForm({ ...form, site_location: e.target.value })} /></CrmField>
            <CrmField label="Local / Outstation">
              <select className={crmInputCls} value={form.location_type || "Local"} onChange={(e) => setForm({ ...form, location_type: e.target.value as "Local" | "Outstation" })}><option>Local</option><option>Outstation</option></select>
            </CrmField>
            <CrmField label="Priority">
              <select className={crmInputCls} value={form.priority || "Normal"} onChange={(e) => setForm({ ...form, priority: e.target.value as CrmSiteSurvey["priority"] })}><option>Low</option><option>Normal</option><option>High</option><option>Urgent</option></select>
            </CrmField>
            <CrmField label="Scheduled Survey Date"><input type="date" className={crmInputCls} value={form.scheduled_survey_date || ""} onChange={(e) => setForm({ ...form, scheduled_survey_date: e.target.value })} /></CrmField>
            <CrmField label="Assigned Site Engineer">
              <select className={crmInputCls} value={form.assigned_site_engineer || ""} onChange={(e) => setForm({ ...form, assigned_site_engineer: e.target.value || undefined })}>
                <option value="">Awaiting Allocation</option>
                {data.employees.filter((e) => e.status === "Active").map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </CrmField>
            {editing && (
              <CrmField label="Status">
                <select className={crmInputCls} value={form.status || "Requested"} onChange={(e) => setForm({ ...form, status: e.target.value as CrmSiteSurvey["status"] })}>{SITE_SURVEY_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              </CrmField>
            )}
          </div>
          <CrmField label="Instructions"><textarea rows={2} className={crmInputCls} value={form.site_survey_instructions || ""} onChange={(e) => setForm({ ...form, site_survey_instructions: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Survey"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={ssrModal} onClose={() => setSsrModal(false)} title={`Submit SSR Report · ${selected?.survey_code}`} size="lg">
        <form onSubmit={handleSubmitSsr} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Actual Survey Date" required><input type="date" required className={crmInputCls} value={ssrForm.actual_survey_date} onChange={(e) => setSsrForm({ ...ssrForm, actual_survey_date: e.target.value })} /></CrmField>
            <CrmField label="Assessed Capacity (MW)" required><input type="number" step="0.01" required className={crmInputCls} value={ssrForm.assessed_capacity_mw} onChange={(e) => setSsrForm({ ...ssrForm, assessed_capacity_mw: Number(e.target.value) })} /></CrmField>
            <CrmField label="Roof / Land Condition" required><input required className={crmInputCls} value={ssrForm.roof_or_land_condition} onChange={(e) => setSsrForm({ ...ssrForm, roof_or_land_condition: e.target.value })} /></CrmField>
            <CrmField label="Evacuation Voltage"><input className={crmInputCls} value={ssrForm.evacuation_voltage} onChange={(e) => setSsrForm({ ...ssrForm, evacuation_voltage: e.target.value })} /></CrmField>
          </div>
          <CrmField label="Technical Remarks" required><textarea rows={2} required className={crmInputCls} value={ssrForm.technical_remarks} onChange={(e) => setSsrForm({ ...ssrForm, technical_remarks: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setSsrModal(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">{saving ? "Submitting..." : "Submit SSR"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.survey_code} · ${accountName(selected.customer_id)}` : ""} subtitle={selected ? `${dealName(selected.deal_id)} · ${selected.site_location}` : ""}>
        {selected && (
          <>
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <CrmBadge status={selected.status} />
              {can("site_surveys", "edit") && <button type="button" onClick={() => setSsrModal(true)} className="btn-primary text-xs"><ClipboardCheck className="h-3.5 w-3.5" />Submit SSR Report</button>}
            </div>
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700"><Compass className="h-3.5 w-3.5 text-blue-600" />Survey Reports &amp; Vetting ({selectedReports.length})</h4>
              {selectedReports.map((rep) => (
                <div key={rep.id} className="mb-3 space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-xs">
                  <div className="flex justify-between"><span className="font-bold">Assessed: {formatMW(rep.assessed_capacity_mw)}</span><CrmBadge status={rep.approval_status} /></div>
                  <div className="text-slate-600"><strong>Roof/Land:</strong> {rep.roof_or_land_condition || "—"}</div>
                  <div className="text-slate-600"><strong>Remarks:</strong> {rep.technical_remarks || "—"}</div>
                  {can("site_surveys", "approve") && rep.approval_status !== "Approved" && (
                    <div className="flex gap-2 pt-2">
                      {rep.approval_status === "Pending Vetting" && <button type="button" onClick={() => handleVetApprove(rep.id, "Vetted")} className="flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-800"><ShieldCheck className="h-3.5 w-3.5" />Vet</button>}
                      <button type="button" onClick={() => handleVetApprove(rep.id, "Approved")} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 font-semibold text-white"><CheckCircle2 className="h-3.5 w-3.5" />Approve SSR</button>
                      <button type="button" onClick={() => handleVetApprove(rep.id, "Rejected")} className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 font-semibold text-red-700">Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <CrmAttachmentManager module="site_surveys" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
