import Link from "next/link";
import { Search } from "lucide-react";
import { DbError, Empty, PageHeader, StatCard, fmtDate } from "@/components/ui";
import { CUSTOMER_CATEGORIES } from "@/lib/constants";
import { db } from "@/lib/supabase";

type Q = { q?: string; category?: string; page?: string };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Q> }) {
  const p = await searchParams;
  const size = 20, page = Math.max(1, Number(p.page) || 1);
  let q = db().from("customers")
    .select("id,customer_code,company_name,contact_person,contact_number,email,company_type,customer_category,state,district,created_at,sales:employees!customers_assigned_sales_employee_id_fkey(full_name),opportunities(count)", { count: "exact" });
  if (p.q) {
    const t = p.q.replace(/[,()*%\\]/g, " ").trim();
    if (t) q = q.or(["customer_code", "company_name", "contact_person", "email", "contact_number"].map((c) => `${c}.ilike.*${t}*`).join(","));
  }
  if (p.category) q = q.eq("customer_category", p.category);
  const [{ data, count, error }, total] = await Promise.all([
    q.order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1),
    db().from("customers").select("id", { count: "exact", head: true }),
  ]);
  if (error) return <DbError message={error.message} />;
  const pages = Math.max(1, Math.ceil((count ?? 0) / size));
  const qs = (pg: number) => `/customers?${new URLSearchParams({ ...(p.q ? { q: p.q } : {}), ...(p.category ? { category: p.category } : {}), page: String(pg) })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Customer Management" subtitle="Customers are created when a lead is converted. The same company is never created twice." />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4"><StatCard label="Total Customers" value={total.count ?? 0} tone="navy" /></div>
      <section className="card">
        <form className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 p-4">
          <div className="relative min-w-64 flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input name="q" defaultValue={p.q} placeholder="Search customer ID, company, contact, email..." className="input pl-9" /></div>
          <select name="category" defaultValue={p.category ?? ""} className="input w-56"><option value="">All categories</option>{CUSTOMER_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          <button className="btn-primary">Apply</button><Link href="/customers" className="btn-secondary">Reset</Link>
        </form>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50"><tr>
              {["Customer ID", "Company Name", "Contact", "Company Type", "Category", "Location", "Sales Employee", "Projects", "Since"].map((h) => <th key={h} className="th">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data?.map((c) => {
                const sales = c.sales as unknown as { full_name: string } | null;
                const opp = c.opportunities as unknown as { count: number }[];
                return (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="td font-mono text-xs"><Link className="font-semibold text-blue-700 hover:underline" href={`/customers/${c.id}`}>{c.customer_code}</Link></td>
                    <td className="td font-medium text-slate-900">{c.company_name}</td>
                    <td className="td"><div>{c.contact_person}</div><div className="text-xs text-slate-500">{c.contact_number} · {c.email}</div></td>
                    <td className="td">{c.company_type}</td>
                    <td className="td">{c.customer_category}</td>
                    <td className="td">{[c.district, c.state].filter(Boolean).join(", ")}</td>
                    <td className="td">{sales?.full_name ?? "-"}</td>
                    <td className="td text-center">{opp?.[0]?.count ?? 0}</td>
                    <td className="td">{fmtDate(c.created_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!data?.length && <Empty>No customers yet. Convert a lead from the Lead Register to create one.</Empty>}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 p-4 text-sm text-slate-600">
          Page {page} of {pages}
          {page > 1 && <Link href={qs(page - 1)} className="btn-secondary px-3 py-1">Prev</Link>}
          {page < pages && <Link href={qs(page + 1)} className="btn-secondary px-3 py-1">Next</Link>}
        </div>
      </section>
    </div>
  );
}
