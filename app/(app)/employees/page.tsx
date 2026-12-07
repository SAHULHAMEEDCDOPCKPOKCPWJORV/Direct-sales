"use client";

import React, { useState } from "react";
import { Edit3, Plus, ShieldCheck } from "lucide-react";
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
import { ROLES, ROLE_PERMISSIONS } from "@/lib/rbac";
import type { CrmUser, ModuleName, RoleCode } from "@/lib/swelect-types";

export default function EmployeesPage() {
  const { data, can, refresh, notifyToast } = useSwelect();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmUser | null>(null);
  const [form, setForm] = useState<{
    full_name: string;
    email: string;
    phone: string;
    password?: string;
    role_code: RoleCode;
    department: string;
    designation: string;
    region: string;
    status: "Active" | "Inactive";
  }>({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    role_code: "SALES_EXECUTIVE",
    department: "Direct Sales",
    designation: "Sales Executive",
    region: "Corporate HQ",
    status: "Active",
  });
  const [saving, setSaving] = useState(false);
  const [matrixRole, setMatrixRole] = useState<RoleCode>("SALES_EXECUTIVE");

  if (!data) return null;

  function openNew() {
    setEditing(null);
    setForm({ full_name: "", email: "", phone: "", password: "", role_code: "SALES_EXECUTIVE", department: "Direct Sales", designation: "Sales Executive", region: "Corporate HQ", status: "Active" });
    setModalOpen(true);
  }

  function openEdit(u: CrmUser) {
    setEditing(u);
    setForm({ full_name: u.full_name, email: u.email, phone: u.phone, password: "", role_code: u.role_code, department: u.department, designation: u.designation, region: u.region, status: u.status });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/users/${editing.id}` : "/api/users", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed");
      notifyToast("success", `Saved employee ${json.user.full_name}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  const columns: DataColumn<CrmUser>[] = [
    { key: "code", label: "Emp ID", sortValue: (r) => r.emp_code, exportValue: (r) => r.emp_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.emp_code}</span> },
    { key: "name", label: "Employee", sortValue: (r) => r.full_name, exportValue: (r) => `${r.full_name} (${r.email})`, render: (r) => <div><div className="font-semibold text-slate-900">{r.full_name}</div><div className="text-xs text-slate-500">{r.email} · {r.phone}</div></div> },
    { key: "role", label: "RBAC Role", sortValue: (r) => r.role_name, exportValue: (r) => r.role_name, render: (r) => <CrmBadge status={r.role_name} /> },
    { key: "dept", label: "Department & Region", exportValue: (r) => `${r.department} - ${r.region}`, render: (r) => <div className="text-xs"><div className="font-medium">{r.department}</div><div className="text-slate-400">{r.region}</div></div> },
    { key: "status", label: "Status", exportValue: (r) => r.status, render: (r) => <CrmBadge status={r.status} /> },
    { key: "actions", label: "Edit", render: (r) => can("users", "edit") && <button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button> },
  ];

  const modulesList: ModuleName[] = [
    "dashboard", "leads", "accounts", "contacts", "channel_partners", "calls", "deals",
    "site_surveys", "boms", "quotations", "orders", "projects", "milestones",
    "invoices", "collections", "reports", "notifications", "users", "settings",
  ];

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="User Management & RBAC (13 SWELECT Roles)"
        subtitle="Manage employees, assign enterprise roles & inspect backend-enforced permissions"
        actions={can("users", "create") && <button type="button" onClick={openNew} className="btn-primary text-xs"><Plus className="h-4 w-4" />Add Employee</button>}
      />

      <CrmDataTable
        rows={data.employees}
        columns={columns}
        searchPlaceholder="Search employee name, ID, email, role, department..."
        searchFilter={(r, q) => r.full_name.toLowerCase().includes(q) || r.emp_code.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || r.role_name.toLowerCase().includes(q)}
        exportTitle="SWELECT CRM - Employees"
        exportFilename="swelect-employees"
      />

      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">Backend-Enforced Role Permission Matrix</h3>
          </div>
          <select value={matrixRole} onChange={(e) => setMatrixRole(e.target.value as RoleCode)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold">
            {ROLES.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3 lg:grid-cols-6">
          {modulesList.map((mod) => {
            const perms = ROLE_PERMISSIONS[matrixRole]?.[mod] || [];
            return (
              <div key={mod} className={`rounded-lg border p-3 ${perms.length > 0 ? "border-blue-200 bg-blue-50/40" : "border-slate-200 bg-slate-50 opacity-60"}`}>
                <div className="font-bold capitalize text-slate-900">{mod.replace("_", " ")}</div>
                <div className="mt-1 text-[11px] text-slate-600">{perms.length > 0 ? perms.join(", ") : "No Access"}</div>
              </div>
            );
          })}
        </div>
      </div>

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Employee · ${editing.emp_code}` : "Add Employee"} size="lg">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CrmField label="Full Name" required><input required className={crmInputCls} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></CrmField>
            <CrmField label="Corporate Email" required hint="Use @swelectes.com corporate account"><input type="email" required disabled={Boolean(editing)} placeholder="name@swelectes.com" className={crmInputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></CrmField>
            {!editing && (
              <CrmField label="Initial Login Password" hint="Min 8 chars — provisions Supabase Auth login">
                <input type="password" minLength={8} className={crmInputCls} placeholder="Leave blank if Auth user already exists" value={form.password || ""} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              </CrmField>
            )}
            <CrmField label="Phone"><input className={crmInputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></CrmField>
            <CrmField label="Role" required><select className={crmInputCls} value={form.role_code} onChange={(e) => setForm({ ...form, role_code: e.target.value as RoleCode })}>{ROLES.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></CrmField>
            <CrmField label="Department" required><input required className={crmInputCls} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></CrmField>
            <CrmField label="Designation"><input className={crmInputCls} value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} /></CrmField>
            <CrmField label="Region"><input className={crmInputCls} value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></CrmField>
            <CrmField label="Status"><select className={crmInputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as "Active" | "Inactive" })}><option>Active</option><option>Inactive</option></select></CrmField>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Employee"}</button>
          </div>
        </form>
      </CrmModal>
    </div>
  );
}
