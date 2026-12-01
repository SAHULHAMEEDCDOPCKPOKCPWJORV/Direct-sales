import { PageHeader } from "@/components/ui";
import { ImportForm } from "./ImportForm";

export default function ImportPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Import Leads from Excel" subtitle="Each imported lead gets its own Lead ID and INITIAL LEAD / PROJECT OPPORTUNITY record." />
      <div className="card space-y-4 p-6">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
          <li><a href="/api/leads/template" className="font-medium text-blue-700 hover:underline">Download the Excel template</a>.</li>
          <li>Fill one lead per row. Dropdown columns must use the same values as the Create Lead form.</li>
          <li>Upload the file. All rows are checked first; nothing is saved unless every row is valid.</li>
        </ol>
        <ImportForm />
      </div>
    </div>
  );
}
