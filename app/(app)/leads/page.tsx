import Link from "next/link";
import { Plus } from "lucide-react";
import { DbError, PageHeader, StatCard, StatusBadge, fmtDateTime } from "@/components/ui";
import { LeadRegister } from "@/components/leads/LeadRegister";
import { activeEmployees, leadRegister, leadStats, type RegisterQuery } from "@/lib/data/leads";
import { db } from "@/lib/supabase";

export default async function LeadsPage({ searchParams }: { searchParams: Promise<RegisterQuery & { highlight?: string }> }) {
  const params = await searchParams;
  try {
    const [stats, reg, employees, recent] = await Promise.all([
      leadStats(),
      leadRegister(params),
      activeEmployees(),
      db().from("leads").select("id,lead_code,company_name,lead_status,created_at,created_by").eq("is_archived", false).order("created_at", { ascending: false }).limit(5),
    ]);
    return (
      <div className="space-y-6">
        <PageHeader title="Lead Management" subtitle="The first stage of the business process: register, follow up, qualify and convert leads.">
          <Link href="/leads/new" className="btn-primary"><Plus size={16} />Create New Lead</Link>
        </PageHeader>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Total Leads" value={stats.total} tone="navy" href="/leads#register" />
          <StatCard label="New Leads" value={stats.new} tone="blue" href="/leads?status=New#register" />
          <StatCard label="Follow-up Pending" value={stats.followUp} tone="amber" href="/leads?status=Follow-up#register" />
          <StatCard label="Qualified Leads" value={stats.qualified} tone="violet" href="/leads?status=Qualified#register" />
          <StatCard label="Converted Leads" value={stats.converted} tone="green" href="/leads?status=Converted#register" />
          <StatCard label="Lost Leads" value={stats.lost} tone="red" href="/leads?status=Lost#register" />
        </div>

        <section className="card p-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-navy-900">Recent Leads</h2>
          {recent.data?.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.data.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <Link href={`/leads/${l.id}`} className="flex items-center gap-3 hover:underline">
                    <span className="font-mono text-xs text-blue-700">{l.lead_code}</span>
                    <span className="font-medium text-slate-800">{l.company_name}</span>
                  </Link>
                  <span className="flex items-center gap-3 text-xs text-slate-500"><StatusBadge status={l.lead_status} />{fmtDateTime(l.created_at)} by {l.created_by}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No leads yet. Click Create New Lead to register the first one.</p>}
        </section>

        <LeadRegister {...reg} params={params} employees={employees} />
      </div>
    );
  } catch (e) {
    return <DbError message={(e as Error).message} />;
  }
}
