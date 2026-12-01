"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Loader2, Save } from "lucide-react";
import { CAPACITY_UNITS, COMPANY_TYPES, INDIAN_STATES, LEAD_SOURCES, LEAD_STATUSES, PROJECT_TYPES } from "@/lib/constants";
import type { FormState } from "@/app/(app)/leads/actions";

type Opt = { id: string; full_name?: string; designation?: string | null; company_name?: string; partner_code?: string };

export function LeadForm({
  action, initial, employees, partners, createdBy, createdAt, leadCode, submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  initial?: Record<string, string>;
  employees: Opt[];
  partners: Opt[];
  createdBy: string;
  createdAt: string;
  leadCode: string;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(action, {});
  const v = { ...(initial ?? {}), ...(state.values ?? {}) };
  const err = state.errors ?? {};
  // key forces inputs to re-read defaultValue when the server returns values after a failed submit
  const k = JSON.stringify(state.values ?? {}).length;

  const input = (name: string, label: string, opts: { required?: boolean; type?: string; placeholder?: string; inputMode?: "numeric" | "tel" | "email" | "decimal"; maxLength?: number } = {}) => (
    <div>
      <label className="label" htmlFor={name}>{label}{opts.required && <span className="text-red-500"> *</span>}</label>
      <input key={k} id={name} name={name} type={opts.type ?? "text"} defaultValue={v[name] ?? ""} placeholder={opts.placeholder}
        inputMode={opts.inputMode} maxLength={opts.maxLength} step={opts.type === "number" ? "any" : undefined}
        className={`input ${err[name as keyof typeof err] ? "border-red-400" : ""}`} aria-invalid={!!err[name as keyof typeof err]} />
      {err[name as keyof typeof err] && <p className="mt-1 text-xs text-red-600">{err[name as keyof typeof err]}</p>}
    </div>
  );
  const select = (name: string, label: string, options: readonly string[] | { value: string; label: string }[], required = false, placeholder = "Select...") => (
    <div>
      <label className="label" htmlFor={name}>{label}{required && <span className="text-red-500"> *</span>}</label>
      <select key={k} id={name} name={name} defaultValue={v[name] ?? ""} className={`input ${err[name as keyof typeof err] ? "border-red-400" : ""}`}>
        <option value="">{placeholder}</option>
        {options.map((o) => typeof o === "string"
          ? <option key={o} value={o}>{o}</option>
          : <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {err[name as keyof typeof err] && <p className="mt-1 text-xs text-red-600">{err[name as keyof typeof err]}</p>}
    </div>
  );

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{state.message}</div>}

      <section className="card p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Lead identification</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div><span className="label">Lead ID</span><p className="input bg-slate-50 font-mono text-slate-600">{leadCode}</p></div>
          <div><span className="label">Created By</span><p className="input truncate bg-slate-50 text-slate-600">{createdBy}</p></div>
          <div><span className="label">Created Date</span><p className="input bg-slate-50 text-slate-600">{createdAt}</p></div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Company &amp; contact</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {input("company_name", "Company Name", { required: true })}
          {input("contact_person", "Contact Person Name", { required: true })}
          {input("contact_number", "Contact Number", { required: true, type: "tel", inputMode: "tel", placeholder: "98400 00000" })}
          {input("email", "Email Address", { required: true, type: "email", inputMode: "email" })}
          {select("company_type", "Company Type", COMPANY_TYPES, true)}
          {input("pin_code", "PIN Code", { required: true, inputMode: "numeric", maxLength: 6, placeholder: "600001" })}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label" htmlFor="company_address">Company Address<span className="text-red-500"> *</span></label>
            <textarea key={k} id="company_address" name="company_address" rows={2} defaultValue={v.company_address ?? ""} className={`input ${err.company_address ? "border-red-400" : ""}`} />
            {err.company_address && <p className="mt-1 text-xs text-red-600">{err.company_address}</p>}
          </div>
          {select("state", "State", INDIAN_STATES)}
          {input("district", "District")}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Opportunity</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {select("lead_source", "Lead Source", LEAD_SOURCES, true)}
          {select("project_type", "Project Type", PROJECT_TYPES, true)}
          <div>
            <label className="label" htmlFor="proposed_capacity">Proposed Solar Capacity</label>
            <div className="flex gap-2">
              <input key={k} id="proposed_capacity" name="proposed_capacity" type="number" min="0" step="any" defaultValue={v.proposed_capacity ?? ""} className={`input ${err.proposed_capacity ? "border-red-400" : ""}`} />
              <select key={k + 1} name="capacity_unit" defaultValue={v.capacity_unit ?? "kWp"} className="input w-24">
                {CAPACITY_UNITS.map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
            {err.proposed_capacity && <p className="mt-1 text-xs text-red-600">{err.proposed_capacity}</p>}
          </div>
          {select("lead_status", "Lead Status", LEAD_STATUSES.filter((s) => s !== "Converted" || v.lead_status === "Converted"), true, "Select...")}
          {select("handling_incharge_id", "Handling Incharge", employees.map((e) => ({ value: e.id, label: `${e.full_name}${e.designation ? ` (${e.designation})` : ""}` })), false, "Unassigned")}
          {select("channel_partner_id", "Channel Partner (if any)", partners.map((p) => ({ value: p.id, label: `${p.company_name} (${p.partner_code})` })), false, "None")}
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label" htmlFor="remarks">Remarks</label>
            <textarea key={k} id="remarks" name="remarks" rows={3} defaultValue={v.remarks ?? ""} className="input" />
          </div>
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <Link href="/leads" className="btn-secondary">Cancel</Link>
        <button type="submit" disabled={pending} className="btn-primary px-6">
          {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} {submitLabel}
        </button>
      </div>
    </form>
  );
}
