import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ClassBadge, Field, PageHeader, StatusBadge, fmtCap, fmtDate, fmtDateTime } from "@/components/ui";
import { LeadActions } from "@/components/leads/LeadActions";
import { getLead } from "@/lib/data/leads";
import { db } from "@/lib/supabase";
import { isUuid } from "@/lib/validation";

export default async function LeadView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [lead, opp, followUps, activity] = await Promise.all([
    getLead(id),
    db().from("opportunities").select("*").eq("lead_id", id).maybeSingle(),
    db().from("lead_follow_ups").select("*").eq("lead_id", id).order("created_at", { ascending: false }),
    db().from("activity_log").select("*").eq("lead_id", id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!lead) notFound();
  const o = opp.data;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Link href="/leads" className="inline-flex items-center gap-1 pl-12 text-sm text-blue-700 hover:underline lg:pl-0"><ArrowLeft size={14} />Lead Management</Link>
      <PageHeader title={lead.company_name} subtitle={`${lead.lead_code} · created ${fmtDateTime(lead.created_at)} by ${lead.created_by}`}>
        <StatusBadge status={lead.lead_status} />
        {lead.is_archived && <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs text-white">Archived</span>}
      </PageHeader>
      <div className="card p-4"><LeadActions lead={lead} variant="buttons" afterDelete="/leads" /></div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Lead details</h2>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Lead ID" value={<span className="font-mono">{lead.lead_code}</span>} />
            <Field label="Contact Person" value={lead.contact_person} />
            <Field label="Contact Number" value={lead.contact_number} />
            <Field
              label="Email"
              value={
                lead.email ? (
                  <a href={`mailto:${lead.email}`} className="text-blue-700 hover:underline">
                    {lead.email}
                  </a>
                ) : undefined
              }
            />
            <Field label="Company Type" value={lead.company_type} />
            <Field label="Lead Source" value={lead.lead_source} />
            <Field label="Project Type" value={lead.project_type} />
            <Field label="Proposed Capacity" value={fmtCap(lead.proposed_capacity, lead.capacity_unit)} />
            <Field label="Handling Incharge" value={lead.incharge?.full_name} />
            <Field label="State" value={lead.state} />
            <Field label="District" value={lead.district} />
            <Field label="PIN Code" value={lead.pin_code} />
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Company Address" value={lead.company_address} /></div>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Remarks" value={lead.remarks} /></div>
            {lead.lost_reason && <Field label="Lost Reason" value={lead.lost_reason} />}
            <Field label="Last Follow-up" value={fmtDateTime(lead.last_follow_up_at)} />
            <Field label="Next Follow-up" value={fmtDate(lead.next_follow_up_date)} />
            <Field label="Last Updated" value={fmtDateTime(lead.updated_at)} />
          </dl>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Business opportunity</h2>
          {o ? (
            <dl className="space-y-3">
              <Field label="Opportunity ID" value={<span className="font-mono">{o.opportunity_code}</span>} />
              <Field label="Classification" value={<ClassBadge value={o.classification} />} />
              <Field label="Stage" value={o.stage} />
              <Field label="Title" value={o.title} />
              {lead.customer && <Field label="Customer" value={<Link className="text-blue-700 hover:underline" href={`/customers/${lead.customer.id}`}>{lead.customer.customer_code} · {lead.customer.company_name}</Link>} />}
              <p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                Project execution starts only after conversion and approval as an EPC or IPP project in the Sales Pipeline.
              </p>
            </dl>
          ) : <p className="text-sm text-slate-500">No opportunity record found.</p>}
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">Follow-ups ({followUps.data?.length ?? 0})</h2>
          <ul className="space-y-3">
            {followUps.data?.map((f) => (
              <li key={f.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex justify-between text-xs text-slate-500"><span>{fmtDate(f.follow_up_date)} · {f.mode}</span><span>{f.created_by}</span></div>
                <p className="mt-1 text-slate-800">{f.notes}</p>
                {f.next_follow_up_date && <p className="mt-1 text-xs text-amber-700">Next follow-up: {fmtDate(f.next_follow_up_date)}</p>}
              </li>
            ))}
            {!followUps.data?.length && <p className="text-sm text-slate-500">No follow-ups recorded yet.</p>}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 text-sm font-bold uppercase tracking-wide text-navy-900">History</h2>
          <ol className="relative space-y-4 border-l border-slate-200 pl-4">
            {activity.data?.map((a) => (
              <li key={a.id} className="text-sm">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-blue-600" />
                <p className="font-medium text-slate-800">{a.activity_type}{a.old_value && a.new_value ? `: ${a.old_value} → ${a.new_value}` : ""}</p>
                {a.description && <p className="text-slate-600">{a.description}</p>}
                <p className="text-xs text-slate-400">{fmtDateTime(a.created_at)} · {a.created_by}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
