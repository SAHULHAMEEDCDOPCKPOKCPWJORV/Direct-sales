import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { ClassBadge, Field, PageHeader, StatusBadge, fmtCap, fmtDate, fmtDateTime } from "@/components/ui";
import { db } from "@/lib/supabase";
import { isUuid } from "@/lib/validation";

export default async function CustomerView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [cust, opps, leads, history] = await Promise.all([
    db().from("customers").select("*, sales:employees!customers_assigned_sales_employee_id_fkey(full_name)").eq("id", id).maybeSingle(),
    db().from("opportunities").select("*").eq("customer_id", id).order("created_at", { ascending: false }),
    db().from("leads").select("id,lead_code,project_type,lead_status,created_at").eq("customer_id", id).order("created_at", { ascending: false }),
    db().from("activity_log").select("*").eq("customer_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  const c = cust.data;
  if (!c) notFound();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/customers" className="inline-flex items-center gap-1 pl-12 text-sm text-blue-700 hover:underline lg:pl-0"><ArrowLeft size={14} />Customers</Link>
      <PageHeader title={c.company_name} subtitle={`${c.customer_code} · customer since ${fmtDate(c.created_at)}`}>
        <Link href={`/customers/${id}/edit`} className="btn-secondary"><Pencil size={15} />Edit</Link>
      </PageHeader>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Customer details</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Customer ID" value={<span className="font-mono">{c.customer_code}</span>} />
            <Field label="Contact Person" value={c.contact_person} />
            <Field label="Contact Number" value={c.contact_number} />
            <Field label="Email" value={c.email} />
            <Field label="Company Type" value={c.company_type} />
            <Field label="Customer Category" value={c.customer_category} />
            <Field label="Assigned Sales Employee" value={(c.sales as { full_name: string } | null)?.full_name} />
            <Field label="State" value={c.state} />
            <Field label="District" value={c.district} />
            <div className="sm:col-span-2 lg:col-span-3 grid gap-4 sm:grid-cols-2">
              <Field label="Billing Address" value={`${c.billing_address ?? ""}${c.billing_pin_code ? ` - ${c.billing_pin_code}` : ""}`} />
              <Field label="Site Address" value={`${c.site_address ?? ""}${c.site_pin_code ? ` - ${c.site_pin_code}` : ""}`} />
            </div>
          </dl>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Source leads</h2>
          <ul className="space-y-2 text-sm">
            {leads.data?.map((l) => (
              <li key={l.id} className="flex items-center justify-between">
                <Link className="font-mono text-xs text-blue-700 hover:underline" href={`/leads/${l.id}`}>{l.lead_code}</Link>
                <span className="text-xs text-slate-500">{l.project_type}</span><StatusBadge status={l.lead_status} />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="card">
        <h2 className="border-b border-slate-200 p-4 text-sm font-bold uppercase tracking-wide text-navy-900">Related projects &amp; opportunities</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr>{["Opportunity ID", "Title", "Project Type", "Capacity", "Classification", "Stage", "Created"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {opps.data?.map((o) => (
                <tr key={o.id}>
                  <td className="td font-mono text-xs">{o.opportunity_code}</td><td className="td">{o.title}</td><td className="td">{o.project_type}</td>
                  <td className="td">{fmtCap(o.proposed_capacity, o.capacity_unit)}</td><td className="td"><ClassBadge value={o.classification} /></td>
                  <td className="td">{o.stage}</td><td className="td">{fmtDate(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card p-5">
        <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Customer history</h2>
        <ol className="relative space-y-4 border-l border-slate-200 pl-4">
          {history.data?.map((a) => (
            <li key={a.id} className="text-sm">
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-600" />
              <p className="font-medium text-slate-800">{a.activity_type}</p>
              {a.description && <p className="text-slate-600">{a.description}</p>}
              <p className="text-xs text-slate-400">{fmtDateTime(a.created_at)} · {a.created_by}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
