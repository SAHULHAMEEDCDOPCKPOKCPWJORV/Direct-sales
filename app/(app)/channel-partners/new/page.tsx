import { PageHeader } from "@/components/ui";
import { activeEmployees } from "@/lib/data/leads";
import { PartnerForm } from "./PartnerForm";

export default async function NewPartner() {
  const employees = await activeEmployees();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Register Channel Partner" subtitle="Partner ID is generated automatically." />
      <PartnerForm employees={employees} />
    </div>
  );
}
