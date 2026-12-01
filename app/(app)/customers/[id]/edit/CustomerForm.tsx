"use client";
import { useActionState } from "react";
import Link from "next/link";
import { COMPANY_TYPES, CUSTOMER_CATEGORIES, INDIAN_STATES } from "@/lib/constants";
import type { CustState } from "../../actions";

export function CustomerForm({ action, initial, employees, id }: { action: (p: CustState, fd: FormData) => Promise<CustState>; initial: Record<string, string>; employees: { id: string; full_name: string }[]; id: string }) {
  const [state, act, pending] = useActionState<CustState, FormData>(action, {});
  const e = state.errors ?? {};
  const inp = (k: string, label: string, area = false) => (
    <div className={area ? "sm:col-span-2" : ""}>
      <label className="label">{label}</label>
      {area ? <textarea name={k} defaultValue={initial[k]} rows={2} className="input" /> : <input name={k} defaultValue={initial[k]} className={`input ${e[k] ? "border-red-400" : ""}`} />}
      {e[k] && <p className="mt-1 text-xs text-red-600">{e[k]}</p>}
    </div>
  );
  const sel = (k: string, label: string, opts: { v: string; l: string }[]) => (
    <div><label className="label">{label}</label>
      <select name={k} defaultValue={initial[k]} className="input"><option value="">Select...</option>{opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></div>
  );
  return (
    <form action={act} className="card grid gap-4 p-6 sm:grid-cols-2">
      {state.message && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{state.message}</p>}
      {inp("company_name", "Company Name *")}{inp("contact_person", "Contact Person")}
      {inp("contact_number", "Contact Number")}{inp("email", "Email")}
      {sel("company_type", "Company Type", COMPANY_TYPES.map((v) => ({ v, l: v })))}
      {sel("customer_category", "Customer Category", CUSTOMER_CATEGORIES.map((v) => ({ v, l: v })))}
      {sel("assigned_sales_employee_id", "Assigned Sales Employee", employees.map((x) => ({ v: x.id, l: x.full_name })))}
      {sel("state", "State", INDIAN_STATES.map((v) => ({ v, l: v })))}
      {inp("district", "District")}<div />
      {inp("billing_address", "Billing Address", true)}{inp("billing_pin_code", "Billing PIN Code")}<div />
      {inp("site_address", "Site Address", true)}{inp("site_pin_code", "Site PIN Code")}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Link href={`/customers/${id}`} className="btn-secondary">Cancel</Link>
        <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Save Changes"}</button>
      </div>
    </form>
  );
}
