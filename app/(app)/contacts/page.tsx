"use client";

import React, { useState } from "react";
import { Edit3, Plus, Trash2 } from "lucide-react";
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
import type { CrmContact } from "@/lib/swelect-types";

export default function ContactsPage() {
  const { data, user, can, refresh, notifyToast, askConfirm, accountName, userName } = useSwelect();
  const [accountFilter, setAccountFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmContact | null>(null);
  const [form, setForm] = useState<Partial<CrmContact>>({ contact_type: "Primary Decision Maker" });
  const [saving, setSaving] = useState(false);

  if (!data) return null;

  const filtered = data.contacts.filter((c) =>
    accountFilter === "ALL" ? true : c.customer_id === accountFilter
  );

  function openNew() {
    setEditing(null);
    setForm({
      customer_id: data?.customers[0]?.id || "",
      contact_type: "Primary Decision Maker",
      assigned_employee: user?.id,
      is_primary: false,
    });
    setModalOpen(true);
  }

  function openEdit(c: CrmContact) {
    setEditing(c);
    setForm({ ...c });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/contacts/${editing.id}` : "/api/crm/contacts", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save contact");
      notifyToast("success", `Saved Contact ${json.record.contact_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(c: CrmContact) {
    askConfirm({
      title: `Archive Contact ${c.contact_name}?`,
      message: "Remove this contact from active customer contacts?",
      confirmLabel: "Archive",
      danger: true,
      onConfirm: async () => {
        const res = await fetch(`/api/crm/contacts/${c.id}`, { method: "DELETE" });
        if (res.ok) {
          notifyToast("info", "Contact archived.");
          await refresh();
        }
      },
    });
  }

  const columns: DataColumn<CrmContact>[] = [
    { key: "code", label: "Contact ID", sortValue: (r) => r.contact_code, exportValue: (r) => r.contact_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.contact_code}</span> },
    {
      key: "name",
      label: "Contact Name",
      sortValue: (r) => r.contact_name,
      exportValue: (r) => r.contact_name,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">
            {r.contact_name}
            {r.is_primary && <span className="ml-2 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">Primary</span>}
          </div>
          <div className="text-xs text-slate-500">{r.designation || "—"} {r.department ? `· ${r.department}` : ""}</div>
        </div>
      ),
    },
    { key: "account", label: "Account Name", sortValue: (r) => accountName(r.customer_id), exportValue: (r) => accountName(r.customer_id), render: (r) => <span className="text-xs font-medium text-slate-800">{accountName(r.customer_id)}</span> },
    { key: "comm", label: "Mobile & Email", exportValue: (r) => `${r.mobile} / ${r.email || ""}`, render: (r) => <div className="text-xs"><div className="font-medium text-slate-800">{r.mobile}</div><div className="text-slate-500">{r.email || "—"}</div></div> },
    { key: "type", label: "Contact Type", exportValue: (r) => r.contact_type, render: (r) => <CrmBadge status={r.contact_type} /> },
    { key: "loc", label: "Location", exportValue: (r) => r.location || "", render: (r) => <span className="text-xs text-slate-600">{r.location || "—"}</span> },
    { key: "emp", label: "Assigned Employee", exportValue: (r) => userName(r.assigned_employee), render: (r) => <span className="text-xs text-slate-600">{userName(r.assigned_employee)}</span> },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1">
          {can("contacts", "edit") && <button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button>}
          {can("contacts", "delete") && <button type="button" onClick={() => handleDelete(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Contacts Directory"
        subtitle="Manage multiple decision makers, technical evaluators & finance contacts per Account"
        actions={can("contacts", "create") && <button type="button" onClick={openNew} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Contact</button>}
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search contact name, mobile, email, account..."
        searchFilter={(r, q) => r.contact_name.toLowerCase().includes(q) || r.mobile.toLowerCase().includes(q) || (r.email || "").toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
        exportTitle="SWELECT CRM - Contacts"
        exportFilename="swelect-contacts"
        canExport={can("contacts", "export")}
        filters={
          <select value={accountFilter} onChange={(e) => setAccountFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
            <option value="ALL">All Accounts</option>
            {data.customers.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
          </select>
        }
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit Contact" : "New Contact"} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Account" required>
              <select required className={crmInputCls} value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">Select Account...</option>
                {data.customers.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Contact Name" required><input required className={crmInputCls} value={form.contact_name || ""} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></CrmField>
            <CrmField label="Designation"><input className={crmInputCls} value={form.designation || ""} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></CrmField>
            <CrmField label="Mobile" required><input required className={crmInputCls} value={form.mobile || ""} onChange={(e) => setForm({ ...form, mobile: e.target.value })} /></CrmField>
            <CrmField label="Email"><input type="email" className={crmInputCls} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></CrmField>
            <CrmField label="Department"><input className={crmInputCls} value={form.department || ""} onChange={(e) => setForm({ ...form, department: e.target.value })} /></CrmField>
            <CrmField label="Location"><input className={crmInputCls} value={form.location || ""} onChange={(e) => setForm({ ...form, location: e.target.value })} /></CrmField>
            <CrmField label="Contact Type">
              <select className={crmInputCls} value={form.contact_type || "Primary Decision Maker"} onChange={(e) => setForm({ ...form, contact_type: e.target.value })}>
                <option>Primary Decision Maker</option>
                <option>Technical Evaluator</option>
                <option>Finance / Commercial</option>
                <option>Site Coordinator</option>
              </select>
            </CrmField>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Contact"}</button>
          </div>
        </form>
      </CrmModal>
    </div>
  );
}
