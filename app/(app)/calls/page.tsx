"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar as CalendarIcon, CheckCircle2, Mail, PhoneCall, Plus } from "lucide-react";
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
import { ACTIVITY_TYPES, CALL_OUTCOMES } from "@/lib/swelect-constants";
import { formatDate, todayISO } from "@/lib/swelect-utils";
import type { CrmActivity, CrmCall } from "@/lib/swelect-types";

type TabType = "today" | "upcoming" | "overdue" | "calls" | "all" | "calendar";

export default function CallsActivitiesPage() {
  const { data, user, can, refresh, notifyToast, drillFilter, clearDrillFilter, userName } = useSwelect();
  const [tab, setTab] = useState<TabType>("today");
  const [empFilter, setEmpFilter] = useState("ALL");
  const [callModal, setCallModal] = useState(false);
  const [actModal, setActModal] = useState(false);
  const [emailModal, setEmailModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [callForm, setCallForm] = useState<Partial<CrmCall>>({ call_date: todayISO(), call_time: "10:30", call_outcome: "Call Picked" });
  const [actForm, setActForm] = useState<Partial<CrmActivity>>({ activity_type: "Follow-ups", due_date: todayISO(), priority: "Medium", status: "Pending" });
  const [emailForm, setEmailForm] = useState<{ to: string; cc: string; subject: string; message: string; customer_id: string; lead_id: string; deal_id: string }>({
    to: "",
    cc: "",
    subject: "",
    message: "",
    customer_id: "",
    lead_id: "",
    deal_id: "",
  });

  useEffect(() => {
    if (drillFilter.tab) {
      setTab(drillFilter.tab as TabType);
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const today = todayISO();

  const filteredActivities = useMemo(() => {
    if (!data) return [];
    return data.activities.filter((a) => {
      if (empFilter !== "ALL" && a.assigned_employee !== empFilter) return false;
      if (tab === "today") return a.due_date === today && a.status !== "Completed";
      if (tab === "upcoming") return a.due_date > today && a.status !== "Completed";
      if (tab === "overdue") return a.status === "Overdue" || (a.status === "Pending" && a.due_date < today);
      return true;
    });
  }, [data, empFilter, tab, today]);

  const filteredCalls = useMemo(() => {
    if (!data) return [];
    return data.calls.filter((c) => (empFilter === "ALL" ? true : c.assigned_employee === empFilter));
  }, [data, empFilter]);

  if (!data) return null;

  async function saveCall(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/crm/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...callForm, assigned_employee: callForm.assigned_employee || user?.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", "Call logged & follow-up synchronized.");
      setCallModal(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function saveActivity(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/crm/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...actForm, assigned_employee: actForm.assigned_employee || user?.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", "Activity scheduled.");
      setActModal(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function sendEmail(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const cust = data?.customers.find((c) => c.id === emailForm.customer_id);
      const res = await fetch("/api/mail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          to: emailForm.to,
          cc: emailForm.cc || undefined,
          subject: emailForm.subject,
          message: emailForm.message,
          customer_id: emailForm.customer_id || undefined,
          lead_id: emailForm.lead_id || undefined,
          deal_id: emailForm.deal_id || undefined,
          customer_name: cust?.company_name,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || "Email dispatch failed");
      notifyToast("success", `Email sent to ${emailForm.to} and logged to timeline.`);
      setEmailModal(false);
      setEmailForm({ to: "", cc: "", subject: "", message: "", customer_id: "", lead_id: "", deal_id: "" });
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Email dispatch failed");
    } finally {
      setSaving(false);
    }
  }

  async function markComplete(act: CrmActivity) {
    const res = await fetch(`/api/crm/activities/${act.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Completed", completed_at: new Date().toISOString() }),
    });
    if (res.ok) {
      notifyToast("success", "Activity completed.");
      await refresh();
    }
  }

  const activityCols: DataColumn<CrmActivity>[] = [
    { key: "type", label: "Type", exportValue: (r) => r.activity_type, render: (r) => <CrmBadge status={r.activity_type} /> },
    { key: "sub", label: "Subject", exportValue: (r) => r.subject, render: (r) => <div><div className="font-semibold text-slate-900">{r.subject}</div><div className="text-xs text-slate-500">{r.description || "—"}</div></div> },
    { key: "due", label: "Due Date", sortValue: (r) => r.due_date, exportValue: (r) => r.due_date, render: (r) => <span className={`text-xs font-medium ${r.due_date < today && r.status !== "Completed" ? "font-bold text-red-600" : "text-slate-700"}`}>{formatDate(r.due_date)} {r.due_time || ""}</span> },
    { key: "prio", label: "Priority", exportValue: (r) => r.priority, render: (r) => <CrmBadge status={r.priority} /> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.due_date < today && r.status === "Pending" ? "Overdue" : r.status} /> },
    { key: "emp", label: "Assigned To", exportValue: (r) => userName(r.assigned_employee), render: (r) => <span className="text-xs text-slate-600">{userName(r.assigned_employee)}</span> },
    {
      key: "done",
      label: "Action",
      render: (r) =>
        r.status !== "Completed" && can("calls", "edit") ? (
          <button type="button" onClick={() => markComplete(r)} className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Done
          </button>
        ) : <span className="text-xs text-slate-400">—</span>,
    },
  ];

  const callCols: DataColumn<CrmCall>[] = [
    { key: "date", label: "Date & Time", sortValue: (r) => r.call_date, exportValue: (r) => `${r.call_date} ${r.call_time}`, render: (r) => <div className="text-xs"><div className="font-semibold text-slate-800">{formatDate(r.call_date)}</div><div className="text-slate-400">{r.call_time}</div></div> },
    { key: "cust", label: "Customer & Contact", exportValue: (r) => r.customer_name, render: (r) => <div><div className="font-semibold text-slate-900">{r.customer_name}</div><div className="text-xs text-slate-500">{r.contact_person}</div></div> },
    { key: "purpose", label: "Purpose & Remarks", exportValue: (r) => r.purpose_of_call, render: (r) => <div className="max-w-sm text-xs"><div className="font-medium text-slate-800">{r.purpose_of_call}</div><div className="text-slate-500">{r.remarks || "—"}</div></div> },
    { key: "out", label: "Outcome", exportValue: (r) => r.call_outcome, render: (r) => <CrmBadge status={r.call_outcome} /> },
    { key: "follow", label: "Next Follow-up", exportValue: (r) => r.next_follow_up_date || "", render: (r) => <span className="text-xs text-slate-600">{formatDate(r.next_follow_up_date)}</span> },
    { key: "emp", label: "Employee", exportValue: (r) => userName(r.assigned_employee), render: (r) => <span className="text-xs text-slate-600">{userName(r.assigned_employee)}</span> },
  ];

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const calendarCells = Array.from({ length: firstDay + daysInMonth }, (_, i) => (i < firstDay ? null : i - firstDay + 1));

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Calls & Activities"
        subtitle="Today, Upcoming & Overdue follow-ups, call logs, employee schedules & monthly calendar"
        actions={
          can("calls", "create") && (
            <>
              <button type="button" onClick={() => { setCallForm({ call_date: todayISO(), call_time: "10:30", call_outcome: "Call Picked", assigned_employee: user?.id }); setCallModal(true); }} className="btn-secondary text-xs">
                <PhoneCall className="h-3.5 w-3.5 text-blue-700" />Log Call
              </button>
              <button type="button" onClick={() => setEmailModal(true)} className="btn-secondary text-xs">
                <Mail className="h-3.5 w-3.5 text-emerald-700" />Send Email
              </button>
              <button type="button" onClick={() => { setActForm({ activity_type: "Follow-ups", due_date: todayISO(), priority: "Medium", status: "Pending", assigned_employee: user?.id }); setActModal(true); }} className="btn-primary text-xs">
                <Plus className="h-4 w-4" />Schedule Activity
              </button>
            </>
          )
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "today", label: "Today's Follow-ups" },
              { id: "upcoming", label: "Upcoming" },
              { id: "overdue", label: "Overdue" },
              { id: "calls", label: "Call Logs" },
              { id: "all", label: "All Activities" },
              { id: "calendar", label: "Calendar View" },
            ] as { id: TabType; label: string }[]
          ).map((t) => (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tab === t.id ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
              {t.label}
            </button>
          ))}
        </div>
        <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
          <option value="ALL">All Employees</option>
          {data.employees.filter((e) => e.status === "Active").map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
        </select>
      </div>

      {tab === "calls" ? (
        <CrmDataTable rows={filteredCalls} columns={callCols} searchPlaceholder="Search customer, contact, purpose..." searchFilter={(r, q) => r.customer_name.toLowerCase().includes(q) || r.contact_person.toLowerCase().includes(q) || r.purpose_of_call.toLowerCase().includes(q)} exportTitle="SWELECT CRM - Call Logs" exportFilename="swelect-calls" canExport={can("calls", "export")} />
      ) : tab === "calendar" ? (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <CalendarIcon className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">{now.toLocaleDateString("en-IN", { month: "long", year: "numeric" })} — Activity Calendar</h3>
          </div>
          <div className="mb-2 grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-slate-500">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`e-${idx}`} className="h-24 rounded-lg bg-slate-50/50" />;
              const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const dayActs = data.activities.filter((a) => a.due_date === dateStr && (empFilter === "ALL" || a.assigned_employee === empFilter));
              return (
                <div key={dateStr} className={`h-24 overflow-y-auto rounded-lg border p-1.5 text-left ${dateStr === today ? "border-blue-500 bg-blue-50/40" : "border-slate-200 bg-white"}`}>
                  <div className={`mb-1 text-[11px] font-bold ${dateStr === today ? "text-blue-700" : "text-slate-600"}`}>{day}</div>
                  {dayActs.map((a) => (
                    <div key={a.id} className={`mb-0.5 truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${a.status === "Completed" ? "bg-emerald-100 text-emerald-800" : a.due_date < today ? "bg-red-100 text-red-800" : "bg-blue-100 text-blue-800"}`}>
                      {a.subject}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <CrmDataTable rows={filteredActivities} columns={activityCols} searchPlaceholder="Search subject, description..." searchFilter={(r, q) => r.subject.toLowerCase().includes(q) || (r.description || "").toLowerCase().includes(q)} exportTitle="SWELECT CRM - Activities" exportFilename="swelect-activities" canExport={can("calls", "export")} />
      )}

      <CrmModal open={callModal} onClose={() => setCallModal(false)} title="Log Customer Call" size="lg">
        <form onSubmit={saveCall} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Customer Name" required><input required className={crmInputCls} value={callForm.customer_name || ""} onChange={(e) => setCallForm({ ...callForm, customer_name: e.target.value })} /></CrmField>
            <CrmField label="Contact Person" required><input required className={crmInputCls} value={callForm.contact_person || ""} onChange={(e) => setCallForm({ ...callForm, contact_person: e.target.value })} /></CrmField>
            <CrmField label="Purpose of Call" required><input required className={crmInputCls} value={callForm.purpose_of_call || ""} onChange={(e) => setCallForm({ ...callForm, purpose_of_call: e.target.value })} /></CrmField>
            <CrmField label="Call Outcome" required>
              <select className={crmInputCls} value={callForm.call_outcome || "Call Picked"} onChange={(e) => setCallForm({ ...callForm, call_outcome: e.target.value as CrmCall["call_outcome"] })}>
                {CALL_OUTCOMES.map((o) => <option key={o}>{o}</option>)}
              </select>
            </CrmField>
            <CrmField label="Call Date"><input type="date" className={crmInputCls} value={callForm.call_date || today} onChange={(e) => setCallForm({ ...callForm, call_date: e.target.value })} /></CrmField>
            <CrmField label="Next Follow-up Date"><input type="date" className={crmInputCls} value={callForm.next_follow_up_date || ""} onChange={(e) => setCallForm({ ...callForm, next_follow_up_date: e.target.value })} /></CrmField>
          </div>
          <CrmField label="Remarks"><textarea rows={2} className={crmInputCls} value={callForm.remarks || ""} onChange={(e) => setCallForm({ ...callForm, remarks: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setCallModal(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Log Call"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={actModal} onClose={() => setActModal(false)} title="Schedule Activity / Follow-up" size="lg">
        <form onSubmit={saveActivity} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Activity Type" required>
              <select className={crmInputCls} value={actForm.activity_type || "Follow-ups"} onChange={(e) => setActForm({ ...actForm, activity_type: e.target.value as CrmActivity["activity_type"] })}>
                {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </CrmField>
            <CrmField label="Subject" required><input required className={crmInputCls} value={actForm.subject || ""} onChange={(e) => setActForm({ ...actForm, subject: e.target.value })} /></CrmField>
            <CrmField label="Due Date" required><input type="date" required className={crmInputCls} value={actForm.due_date || today} onChange={(e) => setActForm({ ...actForm, due_date: e.target.value })} /></CrmField>
            <CrmField label="Priority">
              <select className={crmInputCls} value={actForm.priority || "Medium"} onChange={(e) => setActForm({ ...actForm, priority: e.target.value as CrmActivity["priority"] })}>
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
            </CrmField>
          </div>
          <CrmField label="Description"><textarea rows={2} className={crmInputCls} value={actForm.description || ""} onChange={(e) => setActForm({ ...actForm, description: e.target.value })} /></CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setActModal(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Activity"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={emailModal} onClose={() => setEmailModal(false)} title="Send Customer / Deal Email" size="lg">
        <form onSubmit={sendEmail} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Related Lead (auto-fills email)">
              <select
                className={crmInputCls}
                value={emailForm.lead_id}
                onChange={(e) => {
                  const ld = data.leads.find((l) => l.id === e.target.value);
                  setEmailForm({
                    ...emailForm,
                    lead_id: e.target.value,
                    to: ld?.email || emailForm.to,
                    subject: emailForm.subject || (ld ? `Follow-up: ${ld.lead_name || ld.company_name}` : ""),
                  });
                }}
              >
                <option value="">-- Optional Lead --</option>
                {data.leads.map((l) => (
                  <option key={l.id} value={l.id}>{l.lead_code} · {l.company_name}</option>
                ))}
              </select>
            </CrmField>
            <CrmField label="Related Account">
              <select
                className={crmInputCls}
                value={emailForm.customer_id}
                onChange={(e) => {
                  const cus = data.customers.find((c) => c.id === e.target.value);
                  setEmailForm({
                    ...emailForm,
                    customer_id: e.target.value,
                    to: cus?.email || emailForm.to,
                  });
                }}
              >
                <option value="">-- Optional Account --</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.customer_code} · {c.company_name}</option>
                ))}
              </select>
            </CrmField>
            <CrmField label="To Email(s)" required>
              <input required type="text" className={crmInputCls} placeholder="recipient@company.com (comma separated)" value={emailForm.to} onChange={(e) => setEmailForm({ ...emailForm, to: e.target.value })} />
            </CrmField>
            <CrmField label="CC (optional)">
              <input type="text" className={crmInputCls} placeholder="cc@company.com" value={emailForm.cc} onChange={(e) => setEmailForm({ ...emailForm, cc: e.target.value })} />
            </CrmField>
          </div>
          <CrmField label="Subject" required>
            <input required className={crmInputCls} value={emailForm.subject} onChange={(e) => setEmailForm({ ...emailForm, subject: e.target.value })} />
          </CrmField>
          <CrmField label="Message" required>
            <textarea required rows={5} className={crmInputCls} value={emailForm.message} onChange={(e) => setEmailForm({ ...emailForm, message: e.target.value })} />
          </CrmField>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setEmailModal(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">
              <Mail className="h-4 w-4" />{saving ? "Sending..." : "Send Email"}
            </button>
          </div>
        </form>
      </CrmModal>
    </div>
  );
}
