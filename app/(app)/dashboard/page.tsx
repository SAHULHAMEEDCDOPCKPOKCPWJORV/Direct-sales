import Link from "next/link";
import { Plus } from "lucide-react";
import { DbError, PageHeader, StatCard, fmtDateTime } from "@/components/ui";
import { HBar, TimeBar } from "@/components/Charts";
import { leadStats } from "@/lib/data/leads";
import { analytics } from "@/lib/data/analytics";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";

export default async function Dashboard() {
  const session = await requireSession();
  try {
    const [stats, a, activity] = await Promise.all([
      leadStats(), analytics(),
      db().from("activity_log").select("id,activity_type,description,created_by,created_at,lead_id").order("created_at", { ascending: false }).limit(8),
    ]);
    return (
      <div className="space-y-6">
        <PageHeader title={`Welcome, ${session.name.split(" ")[0]}`} subtitle="Business overview from lead to commissioning.">
          <Link href="/leads/new" className="btn-primary"><Plus size={16} />Create New Lead</Link>
        </PageHeader>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total Leads" value={stats.total} tone="navy" href="/leads" />
          <StatCard label="New Leads" value={stats.new} tone="blue" href="/leads?status=New#register" />
          <StatCard label="Follow-up Pending" value={stats.followUp} tone="amber" href="/leads?status=Follow-up#register" />
          <StatCard label="Qualified" value={stats.qualified} tone="violet" href="/leads?status=Qualified#register" />
          <StatCard label="Converted" value={stats.converted} tone="green" href="/leads?status=Converted#register" />
          <StatCard label="Lost" value={stats.lost} tone="red" href="/leads?status=Lost#register" />
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <StatCard label="Pipeline capacity (MWp)" value={a.totalCapacityMWp.toLocaleString("en-IN")} tone="amber" />
          <StatCard label="Lead conversion rate" value={`${a.conversionRate}%`} tone="green" />
          <StatCard label="Awaiting project approval" value={a.awaitingApproval} tone="sky" href="/sales-pipeline" />
          <StatCard label="Approved EPC / IPP projects" value={a.approvedProjects} tone="navy" href="/projects/epc" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">New leads per month</h2><TimeBar data={a.perMonth} /></section>
          <section className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">Leads by status</h2><HBar data={a.byStatus} /></section>
          <section className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">Leads by project type</h2><HBar data={a.byProjectType} /></section>
          <section className="card p-5">
            <h2 className="mb-3 text-sm font-bold text-navy-900">Recent activity</h2>
            <ul className="divide-y divide-slate-100 text-sm">
              {activity.data?.map((x) => (
                <li key={x.id} className="py-2">
                  <Link href={x.lead_id ? `/leads/${x.lead_id}` : "#"} className="font-medium text-slate-800 hover:underline">{x.activity_type}</Link>
                  <span className="text-slate-600">: {x.description}</span>
                  <p className="text-xs text-slate-400">{fmtDateTime(x.created_at)} · {x.created_by}</p>
                </li>
              ))}
              {!activity.data?.length && <p className="text-slate-500">No activity yet.</p>}
            </ul>
          </section>
        </div>
      </div>
    );
  } catch (e) {
    return <DbError message={(e as Error).message} />;
  }
}
