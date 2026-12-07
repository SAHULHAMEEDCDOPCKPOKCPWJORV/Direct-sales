import Link from "next/link";
import { Plus } from "lucide-react";
import { DbError, Empty, PageHeader, StatCard, fmtDate } from "@/components/ui";
import { db, isSupabaseConfigured } from "@/lib/supabase";

export default async function PartnersPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Channel Partner Management" subtitle="Dealers, distributors and integrators who bring in business." />
        <Empty>Channel Partners require live Supabase configuration in .env.local.</Empty>
      </div>
    );
  }
  const { data, error } = await db().from("channel_partners")
    .select("*, manager:employees!channel_partners_assigned_manager_id_fkey(full_name), leads(count)")
    .order("created_at", { ascending: false });
  if (error) return <DbError message={error.message} />;
  const active = data.filter((p) => p.partner_status === "Active").length;
  return (
    <div className="space-y-6">
      <PageHeader title="Channel Partner Management" subtitle="Dealers, distributors and integrators who bring in business.">
        <Link href="/channel-partners/new" className="btn-primary"><Plus size={16} />Register Partner</Link>
      </PageHeader>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total Partners" value={data.length} tone="navy" />
        <StatCard label="Active Partners" value={active} tone="green" />
      </div>
      <section className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50"><tr>{["Partner ID", "Company Name", "Partner Name", "Contact", "Partner Type", "Territory", "Assigned Manager", "Leads", "Registered", "Status"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="td font-mono text-xs">{p.partner_code}</td>
                <td className="td font-medium">{p.company_name}</td>
                <td className="td">{p.partner_name}</td>
                <td className="td"><div>{p.contact_person}</div><div className="text-xs text-slate-500">{p.phone} · {p.email}</div></td>
                <td className="td">{p.partner_type}</td>
                <td className="td">{p.territory}</td>
                <td className="td">{(p.manager as { full_name: string } | null)?.full_name ?? "-"}</td>
                <td className="td text-center">{(p.leads as { count: number }[])?.[0]?.count ?? 0}</td>
                <td className="td">{fmtDate(p.registration_date)}</td>
                <td className="td">{p.partner_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data.length && <Empty>No channel partners registered yet.</Empty>}
      </section>
      <p className="text-xs text-slate-500">The rest of the Channel Partner specification (from &quot;Partner...&quot; onward) has not been received yet; this module will be extended when it arrives.</p>
    </div>
  );
}
