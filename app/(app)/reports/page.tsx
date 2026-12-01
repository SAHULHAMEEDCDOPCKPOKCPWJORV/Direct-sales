import { FileSpreadsheet } from "lucide-react";
import { DbError, PageHeader } from "@/components/ui";
import { HBar, TimeBar } from "@/components/Charts";
import { analytics } from "@/lib/data/analytics";
import { ReportPdf } from "./ReportPdf";

export default async function Reports() {
  try {
    const a = await analytics();
    const sections = [
      { title: "Leads by status", data: a.byStatus },
      { title: "Leads by source", data: a.bySource },
      { title: "Leads by project type", data: a.byProjectType },
      { title: "Leads by company type", data: a.byCompanyType },
      { title: "Top states", data: a.byState },
      { title: "Leads by handling incharge", data: a.byIncharge },
    ];
    return (
      <div className="space-y-6">
        <PageHeader title="Reports & Analytics" subtitle="Live figures from the database. Download as Excel or PDF.">
          <a href="/api/reports/summary" className="btn-secondary"><FileSpreadsheet size={16} className="text-emerald-600" />Excel summary</a>
          <a href="/api/leads/export?format=xlsx" className="btn-secondary"><FileSpreadsheet size={16} className="text-emerald-600" />Full lead register</a>
          <ReportPdf data={{ ...a, sections }} />
        </PageHeader>
        <section className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">New leads per month (last 6 months)</h2><TimeBar data={a.perMonth} /></section>
        <section className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">Pipeline capacity by classification (MWp)</h2><HBar data={a.pipelineMWp} unit="MWp" /></section>
        <div className="grid gap-6 lg:grid-cols-2">
          {sections.map((s) => <section key={s.title} className="card p-5"><h2 className="mb-3 text-sm font-bold text-navy-900">{s.title}</h2><HBar data={s.data} /></section>)}
        </div>
      </div>
    );
  } catch (e) {
    return <DbError message={(e as Error).message} />;
  }
}
