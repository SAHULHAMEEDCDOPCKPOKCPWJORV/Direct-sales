import Link from "next/link";
import { notFound } from "next/navigation";
import { DbError, Empty, PageHeader, fmtCap, fmtDate } from "@/components/ui";
import { OPPORTUNITY_CLASSES } from "@/lib/constants";
import { db, isSupabaseConfigured } from "@/lib/supabase";

const KINDS = {
  epc: { title: "Solar EPC Projects", cls: OPPORTUNITY_CLASSES.EPC },
  ipp: { title: "IPP Projects", cls: OPPORTUNITY_CLASSES.IPP },
} as const;

export default async function Projects({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const k = KINDS[kind as keyof typeof KINDS];
  if (!k) notFound();
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-6">
        <PageHeader title={k.title} subtitle="Approved projects only." />
        <Empty>Open the Projects module in Local Preview Mode, or configure Supabase in .env.local.</Empty>
      </div>
    );
  }
  const { data, error } = await db().from("opportunities")
    .select("*, customer:customers!opportunities_customer_id_fkey(id,customer_code,company_name)")
    .eq("classification", k.cls).order("approved_at", { ascending: false });
  if (error) return <DbError message={error.message} />;
  const totalCap = data.reduce((s, o) => s + (o.proposed_capacity ? Number(o.proposed_capacity) * (o.capacity_unit === "MWp" ? 1000 : 1) : 0), 0);
  return (
    <div className="space-y-6">
      <PageHeader title={k.title} subtitle="Approved projects only. Opportunities are approved from the Sales Pipeline after conversion." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="card border-l-4 border-l-blue-600 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Projects</p><p className="mt-2 text-3xl font-bold text-navy-900">{data.length}</p></div>
        <div className="card border-l-4 border-l-amber-500 p-4"><p className="text-xs font-semibold uppercase text-slate-500">Total capacity</p><p className="mt-2 text-3xl font-bold text-navy-900">{(totalCap / 1000).toLocaleString("en-IN", { maximumFractionDigits: 2 })} MWp</p></div>
      </div>
      <section className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50"><tr>{["Project ID", "Title", "Customer", "Project Type", "Capacity", "Est. Value (INR)", "Approved By", "Approved On"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((o) => {
              const c = o.customer as { id: string; customer_code: string; company_name: string } | null;
              return (
                <tr key={o.id}>
                  <td className="td font-mono text-xs">{o.opportunity_code}</td>
                  <td className="td"><Link className="text-blue-700 hover:underline" href={`/leads/${o.lead_id}`}>{o.title}</Link></td>
                  <td className="td">{c ? <Link className="hover:underline" href={`/customers/${c.id}`}>{c.company_name}</Link> : "-"}</td>
                  <td className="td">{o.project_type}</td>
                  <td className="td">{fmtCap(o.proposed_capacity, o.capacity_unit)}</td>
                  <td className="td text-right">{o.estimated_value ? Number(o.estimated_value).toLocaleString("en-IN") : "-"}</td>
                  <td className="td">{o.approved_by}</td>
                  <td className="td">{fmtDate(o.approved_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!data.length && <Empty>No approved {k.title.toLowerCase()} yet.</Empty>}
      </section>
    </div>
  );
}
