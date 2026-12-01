import { notFound } from "next/navigation";
import { PageHeader, fmtDateTime } from "@/components/ui";
import { LeadForm } from "@/components/leads/LeadForm";
import { activeEmployees, getLead, partnerOptions } from "@/lib/data/leads";
import { isUuid } from "@/lib/validation";
import { updateLead } from "../../actions";

export default async function EditLeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [lead, employees, partners] = await Promise.all([getLead(id), activeEmployees(), partnerOptions()]);
  if (!lead) notFound();
  const initial = Object.fromEntries(Object.entries(lead).map(([k, v]) => [k, v == null || typeof v === "object" ? "" : String(v)]));
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Edit Lead ${lead.lead_code}`} subtitle={lead.company_name} />
      <LeadForm action={updateLead.bind(null, id)} initial={initial} employees={employees} partners={partners}
        createdBy={lead.created_by} createdAt={fmtDateTime(lead.created_at)} leadCode={lead.lead_code} submitLabel="Save Changes" />
    </div>
  );
}
