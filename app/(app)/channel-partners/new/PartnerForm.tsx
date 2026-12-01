"use client";
import { useActionState } from "react";
import Link from "next/link";
import { PARTNER_STATUSES, PARTNER_TYPES } from "@/lib/constants";
import { createPartner, type PState } from "../actions";

export function PartnerForm({ employees }: { employees: { id: string; full_name: string }[] }) {
  const [state, act, pending] = useActionState<PState, FormData>(createPartner, {});
  const v = state.values ?? {}, e = state.errors ?? {};
  const k = JSON.stringify(v).length;
  const inp = (n: string, l: string, type = "text") => (
    <div><label className="label">{l}</label><input key={k} name={n} type={type} defaultValue={v[n] ?? (n === "registration_date" ? new Date().toISOString().slice(0, 10) : "")} className={`input ${e[n] ? "border-red-400" : ""}`} />{e[n] && <p className="mt-1 text-xs text-red-600">{e[n]}</p>}</div>
  );
  const sel = (n: string, l: string, opts: { v: string; l: string }[], def = "") => (
    <div><label className="label">{l}</label><select key={k} name={n} defaultValue={v[n] ?? def} className="input"><option value="">Select...</option>{opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></div>
  );
  return (
    <form action={act} className="card grid gap-4 p-6 sm:grid-cols-2">
      {state.message && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 sm:col-span-2">{state.message}</p>}
      {inp("company_name", "Company Name *")}{inp("partner_name", "Partner Name *")}
      {inp("contact_person", "Contact Person")}{inp("phone", "Phone Number *", "tel")}
      {inp("email", "Email", "email")}{inp("pin_code", "PIN Code")}
      <div className="sm:col-span-2"><label className="label">Address</label><textarea key={k} name="address" rows={2} defaultValue={v.address} className="input" /></div>
      {sel("partner_type", "Partner Type", PARTNER_TYPES.map((x) => ({ v: x, l: x })))}{inp("territory", "Territory")}
      {sel("assigned_manager_id", "Assigned Manager", employees.map((x) => ({ v: x.id, l: x.full_name })))}
      {inp("registration_date", "Registration Date", "date")}
      {sel("partner_status", "Partner Status", PARTNER_STATUSES.map((x) => ({ v: x, l: x })), "Active")}<div />
      <div className="sm:col-span-2"><label className="label">Commission Agreement</label><textarea key={k} name="commission_agreement" rows={3} defaultValue={v.commission_agreement} className="input" placeholder="e.g. 3% of order value, paid within 30 days of customer payment" /></div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Link href="/channel-partners" className="btn-secondary">Cancel</Link>
        <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Register Partner"}</button>
      </div>
    </form>
  );
}
