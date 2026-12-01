import { PageHeader } from "@/components/ui";
import { LeadForm } from "@/components/leads/LeadForm";
import { requireSession } from "@/lib/auth";
import { activeEmployees, partnerOptions } from "@/lib/data/leads";
import { createLead } from "../actions";

export default async function NewLeadPage() {
  const session = await requireSession();
  const [employees, partners] = await Promise.all([activeEmployees(), partnerOptions()]);
  const now = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Create New Lead" subtitle="Saving a lead also creates its INITIAL LEAD / PROJECT OPPORTUNITY record." />
      <LeadForm action={createLead} employees={employees} partners={partners} createdBy={`${session.name} (${session.email})`}
        createdAt={now} leadCode="Generated on save" submitLabel="Create Lead" initial={{ lead_status: "New", capacity_unit: "kWp" }} />
    </div>
  );
}
