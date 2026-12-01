import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/supabase";
import { activeEmployees } from "@/lib/data/leads";
import { isUuid } from "@/lib/validation";
import { updateCustomer } from "../../actions";
import { CustomerForm } from "./CustomerForm";

export default async function EditCustomer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [{ data: c }, employees] = await Promise.all([db().from("customers").select("*").eq("id", id).maybeSingle(), activeEmployees()]);
  if (!c) notFound();
  const initial = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v == null ? "" : String(v)]));
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={`Edit ${c.customer_code}`} subtitle={c.company_name} />
      <CustomerForm action={updateCustomer.bind(null, id)} initial={initial} employees={employees} id={id} />
    </div>
  );
}
