import { getSession } from "@/lib/auth";
import { toXlsx, xlsxResponse } from "@/lib/excel";
import { IMPORT_COLUMNS } from "@/lib/importColumns";

export async function GET() {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const example = {
    company_name: "Sample Industries Pvt Ltd", contact_person: "R. Kumar", contact_number: "9840012345", email: "kumar@sample.com",
    company_address: "12, SIDCO Industrial Estate, Guindy, Chennai", pin_code: "600032", company_type: "Industrial",
    lead_source: "Direct Sales", project_type: "Rooftop Solar", proposed_capacity: 500, capacity_unit: "kWp",
    state: "Tamil Nadu", district: "Chennai", lead_status: "New", handling_incharge_email: "", remarks: "Delete this sample row",
  };
  const buf = await toXlsx("Leads", IMPORT_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: 22 })), [example]);
  return xlsxResponse(buf, "lead-import-template.xlsx");
}
