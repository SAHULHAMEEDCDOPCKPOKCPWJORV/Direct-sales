"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, Edit3, FileSpreadsheet, Mail, PhoneCall, Plus, Trash2, Upload } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import {
  CrmAttachmentManager,
  CrmBadge,
  CrmDataTable,
  CrmField,
  CrmModal,
  CrmPageHeader,
  CrmSectionAccordion,
  CrmSlideOver,
  CrmStatusStrip,
  crmInputCls,
  type DataColumn,
} from "@/components/SwelectUi";
import { INDIAN_STATES } from "@/lib/constants";
import {
  CALL_OUTCOMES,
  INTEREST_LEVELS,
  SWELECT_LEAD_SOURCES,
  SWELECT_LEAD_STATUSES,
  SWELECT_PROJECT_TYPES,
} from "@/lib/swelect-constants";
import { formatDate, formatMW, todayISO } from "@/lib/swelect-utils";
import type { CrmLead } from "@/lib/swelect-types";

export default function LeadsPage() {
  const {
    data,
    user,
    can,
    refresh,
    notifyToast,
    askConfirm,
    drillFilter,
    clearDrillFilter,
    userName,
    navigateWithFilter,
  } = useSwelect();

  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");
  const [interestFilter, setInterestFilter] = useState("ALL");
  const [capUnit, setCapUnit] = useState<"MWp" | "kWp">("MWp");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmLead | null>(null);
  const [form, setForm] = useState<Partial<CrmLead>>({
    country: "India",
    lead_source: "Website",
    project_type: "Rooftop",
    installation_type: "Rooftop",
    lead_status: "Lead Recorded",
    interest_level: "Warm",
  });
  const [selected, setSelected] = useState<CrmLead | null>(null);
  const [saving, setSaving] = useState(false);
  const [callForm, setCallForm] = useState({
    purpose_of_call: "",
    call_outcome: "Call Picked",
    remarks: "",
    next_follow_up_date: "",
  });
  const [emailForm, setEmailForm] = useState({
    to: "",
    subject: "",
    message: "",
  });
  const [sendingEmail, setSendingEmail] = useState(false);

  useEffect(() => {
    if (selected) {
      setEmailForm({
        to: selected.email || "",
        subject: `SWELECT Energy Systems Limited — Solar Enquiry (${selected.lead_code})`,
        message: `Dear ${selected.contact_person || selected.company_name},\n\nThank you for connecting with SWELECT Energy Systems Limited regarding your ${selected.project_type} solar requirement (${selected.required_capacity_mw} MWp).\n\nRegards,\n${user?.full_name || "SWELECT Direct Sales"}`,
      });
    }
  }, [selected, user]);

  useEffect(() => {
    if (drillFilter.status) {
      setStatusFilter(drillFilter.status);
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const leads = useMemo(() => {
    if (!data) return [];
    return data.leads.filter((l) => {
      if (statusFilter !== "ALL" && l.lead_status !== statusFilter) return false;
      if (sourceFilter !== "ALL" && l.lead_source !== sourceFilter) return false;
      if (interestFilter !== "ALL" && l.interest_level !== interestFilter) return false;
      return true;
    });
  }, [data, statusFilter, sourceFilter, interestFilter]);

  if (!data) return null;

  function openNew() {
    setEditing(null);
    setCapUnit("MWp");
    setForm({
      country: "India",
      lead_source: "Website",
      project_type: "Rooftop",
      installation_type: "Rooftop",
      lead_status: "Lead Recorded",
      interest_level: "Warm",
      handling_incharge_id: user?.id,
    });
    setModalOpen(true);
  }

  function openEdit(l: CrmLead) {
    setEditing(l);
    setCapUnit("MWp");
    setForm({ ...l });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        lead_name: form.lead_name?.trim() || `${form.company_name || "Solar"} Enquiry`,
        capacity_unit: capUnit,
      };
      const res = await fetch(editing ? `/api/crm/leads/${editing.id}` : "/api/crm/leads", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save Lead");
      notifyToast("success", `Saved Lead ${json.record.lead_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed to save Lead");
    } finally {
      setSaving(false);
    }
  }

  function handleConvert(lead: CrmLead) {
    askConfirm({
      title: `Convert ${lead.lead_code} to Deal?`,
      message: `Marks "${lead.lead_name || lead.company_name}" as Lead Won, maps or creates Account "${lead.company_name}" (preventing duplicates), creates Contact "${lead.contact_person}", and creates Deal in Enquiry Received.`,
      confirmLabel: "Convert to Deal",
      onConfirm: async () => {
        const res = await fetch(`/api/leads/${lead.id}/convert`, { method: "POST" });
        const json = await res.json();
        if (!res.ok) {
          notifyToast("error", json.error || "Conversion failed");
          return;
        }
        notifyToast(
          "success",
          `Converted to Deal ${json.deal.deal_code} (${json.reusedExisting ? "linked existing Account" : "created new Account"})`
        );
        setSelected(null);
        await refresh();
      },
    });
  }

  function handleDelete(lead: CrmLead) {
    askConfirm({
      title: `Archive Lead ${lead.lead_code}?`,
      message: `Archive "${lead.lead_name || lead.company_name}"? Audit history is preserved.`,
      confirmLabel: "Archive",
      danger: true,
      onConfirm: async () => {
        const res = await fetch(`/api/crm/leads/${lead.id}`, { method: "DELETE" });
        if (res.ok) {
          notifyToast("info", `Lead ${lead.lead_code} archived.`);
          setSelected(null);
          await refresh();
        }
      },
    });
  }

  async function handleQuickCall(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const res = await fetch("/api/crm/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: selected.company_name,
        lead_id: selected.id,
        contact_person: selected.contact_person,
        purpose_of_call: callForm.purpose_of_call,
        call_outcome: callForm.call_outcome,
        remarks: callForm.remarks,
        next_follow_up_date: callForm.next_follow_up_date || undefined,
        assigned_employee: selected.handling_incharge_id || user?.id,
      }),
    });
    if (res.ok) {
      notifyToast("success", "Call logged & Lead status synced.");
      setCallForm({ purpose_of_call: "", call_outcome: "Call Picked", remarks: "", next_follow_up_date: "" });
      await refresh();
    }
  }

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSendingEmail(true);
    try {
      const res = await fetch(`/api/leads/${selected.id}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(emailForm),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to send email");
      if (json.deliveryMode === "sent") {
        notifyToast("success", `Email sent directly to ${json.to}`);
      } else {
        notifyToast("success", `Email logged — opening mail composer for ${json.to}`);
        if (json.mailtoUrl) {
          window.location.href = json.mailtoUrl;
        }
      }
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setSendingEmail(false);
    }
  }

  const columns: DataColumn<CrmLead>[] = [
    {
      key: "code",
      label: "Lead ID",
      sortValue: (r) => r.lead_code,
      exportValue: (r) => r.lead_code,
      render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.lead_code}</span>,
    },
    {
      key: "name",
      label: "Lead & Company",
      sortValue: (r) => r.lead_name || r.company_name,
      exportValue: (r) => `${r.lead_name || r.company_name} (${r.company_name})`,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.lead_name || r.company_name}</div>
          <div className="text-xs text-slate-500">{r.company_name} · {r.contact_person} ({r.contact_number})</div>
        </div>
      ),
    },
    {
      key: "proj",
      label: "Type / MW",
      sortValue: (r) => r.required_capacity_mw,
      exportValue: (r) => `${r.project_type} - ${r.required_capacity_mw} MW`,
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800">{r.project_type}</div>
          <div className="text-slate-500">{formatMW(r.required_capacity_mw)}</div>
        </div>
      ),
    },
    {
      key: "source",
      label: "Source",
      exportValue: (r) => r.lead_source,
      render: (r) => <span className="text-xs text-slate-600">{r.lead_source}</span>,
    },
    {
      key: "interest",
      label: "Interest",
      exportValue: (r) => r.interest_level,
      render: (r) => <CrmBadge status={r.interest_level || "Warm"} />,
    },
    {
      key: "status",
      label: "Status",
      sortValue: (r) => r.lead_status,
      exportValue: (r) => r.lead_status,
      render: (r) => <CrmBadge status={r.lead_status} />,
    },
    {
      key: "exec",
      label: "Assigned To",
      exportValue: (r) => userName(r.handling_incharge_id),
      render: (r) => <span className="text-xs text-slate-700">{userName(r.handling_incharge_id)}</span>,
    },
    {
      key: "follow",
      label: "Next Follow-up",
      sortValue: (r) => r.next_follow_up_date || "9999",
      exportValue: (r) => r.next_follow_up_date || "",
      render: (r) => <span className="text-xs text-slate-600">{formatDate(r.next_follow_up_date)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {r.email && (
            <button type="button" onClick={() => setSelected(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700" title={`Email ${r.email}`}>
              <Mail className="h-3.5 w-3.5" />
            </button>
          )}
          {can("leads", "edit") && (
            <button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700" title="Edit">
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          )}
          {can("leads", "edit") && !r.converted_deal_id && (r.lead_status === "Relevant" || r.lead_status === "Qualified" || r.lead_status === "Lead Won") && (
            <button type="button" onClick={() => handleConvert(r)} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700">
              <ArrowRightLeft className="h-3 w-3" />
              Convert
            </button>
          )}
          {can("leads", "delete") && (
            <button type="button" onClick={() => handleDelete(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const selectedCalls = selected ? data.calls.filter((c) => c.lead_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Leads Management"
        subtitle="Capture solar enquiries, prevent duplicates, log customer calls & convert qualified leads into Accounts, Contacts & Deals"
        actions={
          <>
            <Link href="/leads/import" className="btn-secondary text-xs">
              <Upload className="h-3.5 w-3.5" />
              Import Excel
            </Link>
            <a href="/api/leads/export?format=xlsx" className="btn-secondary text-xs">
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
              Server Export
            </a>
            {can("leads", "create") && (
              <button type="button" onClick={openNew} className="btn-primary text-xs">
                <Plus className="h-4 w-4" />
                New Lead
              </button>
            )}
          </>
        }
      />

      <CrmStatusStrip
        activeKey={statusFilter}
        onSelect={setStatusFilter}
        items={[
          { key: "ALL", label: "All Leads", count: data.leads.length },
          ...SWELECT_LEAD_STATUSES.map((st) => ({
            key: st,
            label: st,
            count: data.leads.filter((l) => l.lead_status === st).length,
          })),
        ]}
      />

      <CrmDataTable
        rows={leads}
        columns={columns}
        searchPlaceholder="Search Lead ID, company, contact, mobile, city..."
        searchFilter={(r, q) =>
          r.lead_code.toLowerCase().includes(q) ||
          (r.lead_name || "").toLowerCase().includes(q) ||
          r.company_name.toLowerCase().includes(q) ||
          r.contact_person.toLowerCase().includes(q) ||
          r.contact_number.toLowerCase().includes(q) ||
          (r.city || "").toLowerCase().includes(q)
        }
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Leads"
        exportFilename="swelect-leads"
        canExport={can("leads", "export")}
        emptyTitle="No leads yet"
        emptyDescription="Capture your first solar enquiry or import a batch from Excel."
        emptyActions={
          <>
            {can("leads", "create") && (
              <button type="button" onClick={openNew} className="btn-primary text-xs">
                <Plus className="h-4 w-4" /> Create Lead
              </button>
            )}
            <Link href="/leads/import" className="btn-secondary text-xs">
              <Upload className="h-3.5 w-3.5" /> Import Excel
            </Link>
          </>
        }
        filters={
          <>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="ALL">All Statuses</option>
              {SWELECT_LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="ALL">All Sources</option>
              {SWELECT_LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select value={interestFilter} onChange={(e) => setInterestFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="ALL">All Interest</option>
              {INTEREST_LEVELS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </>
        }
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Lead · ${editing.lead_code}` : "Quick Lead Capture"} subtitle="Enter the 6 core fields below — additional technical & location fields are optional." size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
            </CrmField>
            <CrmField label="Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            </CrmField>
            <CrmField label="Mobile Number" required hint="10-digit Indian mobile">
              <input required className={crmInputCls} value={form.contact_number || ""} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} />
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => setForm({ ...form, project_type: e.target.value, installation_type: e.target.value === "Ground Mount" ? "Ground Mount" : "Rooftop" })}>
                {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </CrmField>
            <CrmField label="Required Capacity" required hint="Auto-normalizes kWp to MWp">
              <div className="flex gap-2">
                <input type="number" step="0.01" min="0" required className={crmInputCls} value={form.required_capacity_mw ?? ""} onChange={(e) => setForm({ ...form, required_capacity_mw: Number(e.target.value) })} />
                <select className="w-24 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold" value={capUnit} onChange={(e) => setCapUnit(e.target.value as "MWp" | "kWp")}>
                  <option value="MWp">MWp</option>
                  <option value="kWp">kWp</option>
                </select>
              </div>
            </CrmField>
            <CrmField label="Lead Source" required>
              <select className={crmInputCls} value={form.lead_source || "Website"} onChange={(e) => setForm({ ...form, lead_source: e.target.value })}>
                {SWELECT_LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </CrmField>
          </div>

          <CrmSectionAccordion title="Additional Details (Location, Status, Assignment & Follow-up)" subtitle="Optional — auto-filled if left blank" defaultOpen={Boolean(editing)}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <CrmField label="Lead Title / Name">
                <input className={crmInputCls} placeholder="Auto-generated from company" value={form.lead_name || ""} onChange={(e) => setForm({ ...form, lead_name: e.target.value })} />
              </CrmField>
              <CrmField label="Email">
                <input type="email" className={crmInputCls} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </CrmField>
              <CrmField label="Alternative Number">
                <input className={crmInputCls} value={form.alternative_number || ""} onChange={(e) => setForm({ ...form, alternative_number: e.target.value })} />
              </CrmField>
              <CrmField label="Designation">
                <input className={crmInputCls} value={form.designation || ""} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              </CrmField>
              <CrmField label="City">
                <input className={crmInputCls} value={form.city || ""} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </CrmField>
              <CrmField label="District">
                <input className={crmInputCls} value={form.district || ""} onChange={(e) => setForm({ ...form, district: e.target.value })} />
              </CrmField>
              <CrmField label="State">
                <select className={crmInputCls} value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                  <option value="">Select State</option>
                  {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </CrmField>
              <CrmField label="PIN Code" hint="6 digits">
                <input className={crmInputCls} value={form.pin_code || ""} onChange={(e) => setForm({ ...form, pin_code: e.target.value })} />
              </CrmField>
              <CrmField label="Address">
                <input className={crmInputCls} value={form.company_address || ""} onChange={(e) => setForm({ ...form, company_address: e.target.value })} />
              </CrmField>
              <CrmField label="Assigned Sales Executive">
                <select className={crmInputCls} value={form.handling_incharge_id || ""} onChange={(e) => setForm({ ...form, handling_incharge_id: e.target.value })}>
                  {data.employees.filter((e) => e.status === "Active").map((e) => (
                    <option key={e.id} value={e.id}>{e.full_name} ({e.role_name})</option>
                  ))}
                </select>
              </CrmField>
              <CrmField label="Lead Status">
                <select className={crmInputCls} value={form.lead_status || "Lead Recorded"} onChange={(e) => setForm({ ...form, lead_status: e.target.value })}>
                  {SWELECT_LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </CrmField>
              <CrmField label="Interest Level">
                <select className={crmInputCls} value={form.interest_level || "Warm"} onChange={(e) => setForm({ ...form, interest_level: e.target.value as CrmLead["interest_level"] })}>
                  {INTEREST_LEVELS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </CrmField>
              <CrmField label="Next Follow-up Date" hint={form.lead_status === "Contact in Future" ? "Auto-creates reminder & activity" : undefined}>
                <input type="date" className={crmInputCls} value={form.next_follow_up_date || ""} onChange={(e) => setForm({ ...form, next_follow_up_date: e.target.value })} />
              </CrmField>
              {form.lead_status === "Unreachable" && (
                <CrmField label="Unreachable Reason">
                  <input className={crmInputCls} placeholder="e.g. Switched off / No answer" value={form.unreachable_reason || ""} onChange={(e) => setForm({ ...form, unreachable_reason: e.target.value })} />
                </CrmField>
              )}
              <div className="sm:col-span-3">
                <CrmField label="Enquiry Description">
                  <textarea rows={2} className={crmInputCls} value={form.remarks || ""} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
                </CrmField>
              </div>
            </div>
          </CrmSectionAccordion>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Lead"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.lead_code} · ${selected.lead_name || selected.company_name}` : ""}
        subtitle={selected ? `${selected.company_name} · ${selected.city || ""}, ${selected.state || ""}` : ""}
      >
        {selected && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <CrmBadge status={selected.lead_status} />
                <CrmBadge status={selected.interest_level || "Warm"} />
                <span className="text-xs font-semibold text-slate-600">{formatMW(selected.required_capacity_mw)} · {selected.project_type}</span>
              </div>
              {can("leads", "edit") && !selected.converted_deal_id && (selected.lead_status === "Relevant" || selected.lead_status === "Qualified" || selected.lead_status === "Lead Won") && (
                <button type="button" onClick={() => handleConvert(selected)} className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Convert to Deal
                </button>
              )}
              {selected.converted_deal_id && (
                <button type="button" onClick={() => navigateWithFilter("/deals")} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                  View Deal →
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">Contact:</span> <strong>{selected.contact_person}</strong></div>
              <div><span className="text-slate-400">Mobile:</span> <strong>{selected.contact_number}</strong></div>
              <div><span className="text-slate-400">Email:</span> {selected.email ? <a href={`mailto:${selected.email}`} className="font-semibold text-blue-700 hover:underline">{selected.email}</a> : <strong>—</strong>}</div>
              <div><span className="text-slate-400">Source:</span> <strong>{selected.lead_source}</strong></div>
              <div><span className="text-slate-400">Sales Exec:</span> <strong>{userName(selected.handling_incharge_id)}</strong></div>
              <div><span className="text-slate-400">Follow-up:</span> <strong>{formatDate(selected.next_follow_up_date)}</strong></div>
              <div className="col-span-2"><span className="text-slate-400">Remarks:</span> {selected.remarks || "—"}</div>
            </div>

            {can("calls", "create") && (
              <form onSubmit={handleQuickCall} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                  <PhoneCall className="h-4 w-4 text-blue-600" />
                  Log Customer Call &amp; Sync Status
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input required placeholder="Purpose of call..." className={crmInputCls} value={callForm.purpose_of_call} onChange={(e) => setCallForm({ ...callForm, purpose_of_call: e.target.value })} />
                  <select className={crmInputCls} value={callForm.call_outcome} onChange={(e) => setCallForm({ ...callForm, call_outcome: e.target.value })}>
                    {CALL_OUTCOMES.map((o) => <option key={o}>{o}</option>)}
                  </select>
                  <input placeholder="Remarks..." className={crmInputCls} value={callForm.remarks} onChange={(e) => setCallForm({ ...callForm, remarks: e.target.value })} />
                  <input type="date" className={crmInputCls} value={callForm.next_follow_up_date || todayISO()} onChange={(e) => setCallForm({ ...callForm, next_follow_up_date: e.target.value })} />
                </div>
                <button type="submit" className="rounded-lg bg-navy-900 px-3.5 py-1.5 text-xs font-semibold text-white">Save Call Log</button>
              </form>
            )}

            {can("calls", "create") && (
              <form onSubmit={handleSendEmail} className="space-y-3 rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-700">
                    <Mail className="h-4 w-4 text-amber-600" />
                    Send Email to Lead
                  </div>
                  {selected.email && (
                    <a
                      href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(emailForm.subject)}&body=${encodeURIComponent(emailForm.message)}`}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      Open in Mail App →
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    placeholder="Lead email address..."
                    className={crmInputCls}
                    value={emailForm.to}
                    onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })}
                  />
                  <input
                    required
                    placeholder="Email subject..."
                    className={crmInputCls}
                    value={emailForm.subject}
                    onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })}
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Write message to send to this lead..."
                  className={crmInputCls}
                  value={emailForm.message}
                  onChange={(e) => setEmailForm({ ...emailForm, message: e.target.value })}
                />
                <button type="submit" disabled={sendingEmail} className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-navy-950 hover:bg-amber-400 disabled:opacity-60">
                  {sendingEmail ? "Sending..." : "Send & Log Email"}
                </button>
              </form>
            )}

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Call History ({selectedCalls.length})</h4>
              {selectedCalls.map((c) => (
                <div key={c.id} className="mb-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-900">{c.purpose_of_call}</span>
                    <CrmBadge status={c.call_outcome} />
                  </div>
                  <p className="mt-1 text-slate-600">{c.remarks}</p>
                  <div className="mt-1 text-[11px] text-slate-400">{formatDate(c.call_date)} at {c.call_time} · {userName(c.assigned_employee)}</div>
                </div>
              ))}
            </div>

            <CrmAttachmentManager module="leads" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
