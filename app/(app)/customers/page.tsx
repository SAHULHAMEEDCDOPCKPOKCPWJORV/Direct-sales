"use client";

import React, { useState } from "react";
import { Building2, Edit3, Plus } from "lucide-react";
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
import { INDIAN_STATES } from "@/lib/constants";
import { formatDate, formatINR, formatINRCompact } from "@/lib/swelect-utils";
import type { CrmAccount } from "@/lib/swelect-types";

export default function AccountsPage() {
  const { data, user, can, refresh, notifyToast, userName, navigateWithFilter } = useSwelect();
  const [stateFilter, setStateFilter] = useState("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmAccount | null>(null);
  const [form, setForm] = useState<Partial<CrmAccount>>({ customer_category: "New", company_type: "Industrial" });
  const [selected, setSelected] = useState<CrmAccount | null>(null);
  const [saving, setSaving] = useState(false);

  if (!data) return null;

  const filtered = data.customers.filter((a) =>
    stateFilter === "ALL" ? true : a.state === stateFilter
  );

  function openNew() {
    setEditing(null);
    setForm({ customer_category: "New", company_type: "Industrial", assigned_sales_employee_id: user?.id });
    setModalOpen(true);
  }

  function openEdit(acc: CrmAccount) {
    setEditing(acc);
    setForm({ ...acc });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/customers/${editing.id}` : "/api/crm/customers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          sap_sync_status: form.sap_bp_number ? "Manual Reference" : "Not Synced",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save Account");
      notifyToast("success", `Saved Account ${json.record.customer_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmAccount>[] = [
    {
      key: "code",
      label: "Account ID",
      sortValue: (r) => r.customer_code,
      exportValue: (r) => r.customer_code,
      render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.customer_code}</span>,
    },
    {
      key: "company",
      label: "Company & Category",
      sortValue: (r) => r.company_name,
      exportValue: (r) => r.company_name,
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-900">{r.company_name}</div>
          <div className="text-xs text-slate-500">{r.customer_category} {r.industry ? `· ${r.industry}` : ""}</div>
        </div>
      ),
    },
    {
      key: "contact",
      label: "Primary Contact",
      exportValue: (r) => `${r.contact_person} (${r.contact_number})`,
      render: (r) => (
        <div className="text-xs">
          <div className="font-medium text-slate-800">{r.contact_person}</div>
          <div className="text-slate-500">{r.contact_number}</div>
        </div>
      ),
    },
    {
      key: "gst",
      label: "GST / SAP BP",
      exportValue: (r) => r.gst_number || "",
      render: (r) => (
        <div className="text-xs">
          <div className="font-mono text-slate-700">{r.gst_number || "—"}</div>
          <div className="text-[11px] text-slate-400">SAP: {r.sap_bp_number || "Not Synced"}</div>
        </div>
      ),
    },
    {
      key: "state",
      label: "State",
      exportValue: (r) => r.state || "",
      render: (r) => <span className="text-xs text-slate-600">{r.state || "—"}</span>,
    },
    {
      key: "val",
      label: "Business Value",
      align: "right",
      sortValue: (r) => r.total_business_value,
      exportValue: (r) => r.total_business_value,
      render: (r) => <span className="font-semibold text-slate-900">{formatINRCompact(r.total_business_value)}</span>,
    },
    {
      key: "mgr",
      label: "Account Manager",
      exportValue: (r) => userName(r.assigned_sales_employee_id),
      render: (r) => <span className="text-xs text-slate-600">{userName(r.assigned_sales_employee_id)}</span>,
    },
    {
      key: "actions",
      label: "Actions",
      render: (r) =>
        can("accounts", "edit") && (
          <div onClick={(e) => e.stopPropagation()}>
            <button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700">
              <Edit3 className="h-3.5 w-3.5" />
            </button>
          </div>
        ),
    },
  ];

  const relContacts = selected ? data.contacts.filter((c) => c.customer_id === selected.id) : [];
  const relDeals = selected ? data.deals.filter((d) => d.customer_id === selected.id) : [];
  const relProjects = selected ? data.projects.filter((p) => p.customer_id === selected.id) : [];
  const relCalls = selected ? data.calls.filter((c) => c.customer_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Accounts (Customer Master)"
        subtitle="Centralized SWELECT customer database — GST/PAN, SAP Business Partners, multi-contacts, deals & projects"
        actions={
          can("accounts", "create") && (
            <button type="button" onClick={openNew} className="btn-primary text-xs">
              <Plus className="h-4 w-4" />
              New Account
            </button>
          )
        }
      />

      <CrmDataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search Account ID, company, GST, contact, SAP BP..."
        searchFilter={(r, q) =>
          r.customer_code.toLowerCase().includes(q) ||
          r.company_name.toLowerCase().includes(q) ||
          r.contact_person.toLowerCase().includes(q) ||
          (r.gst_number || "").toLowerCase().includes(q) ||
          (r.sap_bp_number || "").toLowerCase().includes(q)
        }
        onRowClick={(r) => setSelected(r)}
        exportTitle="SWELECT CRM - Accounts Master"
        exportFilename="swelect-accounts"
        canExport={can("accounts", "export")}
        filters={
          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
            <option value="ALL">All States</option>
            {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
          </select>
        }
      />

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Account · ${editing.customer_code}` : "Create Account"} size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Company Name" required>
              <input required className={crmInputCls} value={form.company_name || ""} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
            </CrmField>
            <CrmField label="Category" required>
              <input required className={crmInputCls} value={form.customer_category || "New"} onChange={(e) => setForm({ ...form, customer_category: e.target.value })} />
            </CrmField>
            <CrmField label="Industry">
              <input className={crmInputCls} value={form.industry || ""} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </CrmField>
            <CrmField label="Primary Contact Person" required>
              <input required className={crmInputCls} value={form.contact_person || ""} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            </CrmField>
            <CrmField label="Mobile Number" required>
              <input required className={crmInputCls} value={form.contact_number || ""} onChange={(e) => setForm({ ...form, contact_number: e.target.value })} />
            </CrmField>
            <CrmField label="Email">
              <input type="email" className={crmInputCls} value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </CrmField>
            <CrmField label="GST Number">
              <input className={crmInputCls} value={form.gst_number || ""} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} />
            </CrmField>
            <CrmField label="PAN Number">
              <input className={crmInputCls} value={form.pan_number || ""} onChange={(e) => setForm({ ...form, pan_number: e.target.value })} />
            </CrmField>
            <CrmField label="SAP Business Partner No.">
              <input className={crmInputCls} placeholder="e.g. BP-20004512" value={form.sap_bp_number || ""} onChange={(e) => setForm({ ...form, sap_bp_number: e.target.value })} />
            </CrmField>
            <CrmField label="Billing Address">
              <input className={crmInputCls} value={form.billing_address || ""} onChange={(e) => setForm({ ...form, billing_address: e.target.value })} />
            </CrmField>
            <CrmField label="Site Address">
              <input className={crmInputCls} value={form.site_address || ""} onChange={(e) => setForm({ ...form, site_address: e.target.value })} />
            </CrmField>
            <CrmField label="State">
              <select className={crmInputCls} value={form.state || ""} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                <option value="">Select State</option>
                {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </CrmField>
            <CrmField label="Assigned Account Manager">
              <select className={crmInputCls} value={form.assigned_sales_employee_id || ""} onChange={(e) => setForm({ ...form, assigned_sales_employee_id: e.target.value })}>
                {data.employees.filter((u) => u.status === "Active").map((u) => (
                  <option key={u.id} value={u.id}>{u.full_name}</option>
                ))}
              </select>
            </CrmField>
            <CrmField label="Total Business Value (₹)">
              <input type="number" className={crmInputCls} value={form.total_business_value ?? 0} onChange={(e) => setForm({ ...form, total_business_value: Number(e.target.value) })} />
            </CrmField>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Account"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmSlideOver
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.customer_code} · ${selected.company_name}` : ""}
        subtitle={selected ? `${selected.customer_category} · GST: ${selected.gst_number || "N/A"}` : ""}
      >
        {selected && (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div><span className="text-slate-400">Account Manager:</span> <strong>{userName(selected.assigned_sales_employee_id)}</strong></div>
              <div><span className="text-slate-400">Business Value:</span> <strong>{formatINR(selected.total_business_value)}</strong></div>
              <div><span className="text-slate-400">SAP BP No:</span> <strong>{selected.sap_bp_number || "Not Synced"}</strong></div>
              <div><span className="text-slate-400">PAN:</span> <strong>{selected.pan_number || "—"}</strong></div>
              <div className="col-span-2"><span className="text-slate-400">Billing:</span> {selected.billing_address || "—"}</div>
              <div className="col-span-2"><span className="text-slate-400">Site:</span> {selected.site_address || "—"}</div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-blue-600" />
                  Contacts ({relContacts.length})
                </h4>
                <button type="button" onClick={() => navigateWithFilter("/contacts")} className="text-xs font-semibold text-blue-700 hover:underline">Manage Contacts →</button>
              </div>
              {relContacts.map((c) => (
                <div key={c.id} className="mb-1.5 flex justify-between rounded-lg border border-slate-200 p-2.5 text-xs">
                  <div>
                    <span className="font-semibold">{c.contact_name}</span> · {c.designation}
                    <div className="text-slate-500">{c.mobile} · {c.email}</div>
                  </div>
                  <CrmBadge status={c.contact_type} />
                </div>
              ))}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Associated Deals ({relDeals.length})</h4>
              {relDeals.map((d) => (
                <div key={d.id} onClick={() => navigateWithFilter("/deals")} className="mb-1.5 flex cursor-pointer justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-blue-50/40">
                  <div><span className="mr-1.5 font-mono font-bold text-blue-700">{d.deal_code}</span><span className="font-semibold">{d.deal_name}</span></div>
                  <CrmBadge status={d.stage} />
                </div>
              ))}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Associated Projects ({relProjects.length})</h4>
              {relProjects.map((p) => (
                <div key={p.id} onClick={() => navigateWithFilter("/projects")} className="mb-1.5 flex cursor-pointer justify-between rounded-lg border border-slate-200 p-2.5 text-xs hover:bg-blue-50/40">
                  <div><span className="mr-1.5 font-mono font-bold text-blue-700">{p.project_code}</span><span className="font-semibold">{p.project_name}</span></div>
                  <CrmBadge status={p.status} />
                </div>
              ))}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Interaction History ({relCalls.length})</h4>
              {relCalls.map((c) => (
                <div key={c.id} className="mb-1.5 rounded-lg border border-slate-200 p-2.5 text-xs">
                  <div className="flex justify-between font-semibold"><span>{c.purpose_of_call}</span><span>{formatDate(c.call_date)}</span></div>
                  <div className="mt-0.5 text-slate-500">{c.remarks}</div>
                </div>
              ))}
            </div>

            <CrmAttachmentManager module="accounts" recordId={selected.id} />
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
