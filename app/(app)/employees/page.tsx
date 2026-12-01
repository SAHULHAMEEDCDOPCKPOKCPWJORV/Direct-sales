import { DbError, PageHeader } from "@/components/ui";
import { db } from "@/lib/supabase";
import { toggleEmployee } from "./actions";
import { AddEmployee } from "./AddEmployee";

export default async function Employees() {
  const { data, error } = await db().from("employees").select("*, leads:leads!leads_handling_incharge_id_fkey(count)").order("full_name");
  if (error) return <DbError message={error.message} />;
  return (
    <div className="space-y-6">
      <PageHeader title="Employee Management" subtitle="Employees appear in the Handling Incharge and owner dropdowns. With real logins enabled, only Active employees can sign in.">
        <AddEmployee />
      </PageHeader>
      <section className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50"><tr>{["Emp ID", "Name", "Email", "Phone", "Department", "Designation", "Role", "Leads Handled", "Status", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((e) => (
              <tr key={e.id}>
                <td className="td font-mono text-xs">{e.emp_code}</td><td className="td font-medium">{e.full_name}</td><td className="td">{e.email}</td>
                <td className="td">{e.phone}</td><td className="td">{e.department}</td><td className="td">{e.designation}</td><td className="td">{e.role}</td>
                <td className="td text-center">{(e.leads as { count: number }[])?.[0]?.count ?? 0}</td>
                <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs ${e.status === "Active" ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-600"}`}>{e.status}</span></td>
                <td className="td text-right">
                  <form action={toggleEmployee.bind(null, e.id, e.status !== "Active")}>
                    <button className="text-xs font-medium text-blue-700 hover:underline">{e.status === "Active" ? "Deactivate" : "Activate"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
