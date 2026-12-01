import ExcelJS from "exceljs";
import { getSession } from "@/lib/auth";
import { analytics } from "@/lib/data/analytics";
import { xlsxResponse } from "@/lib/excel";

export async function GET() {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const a = await analytics();
  const wb = new ExcelJS.Workbook();
  const add = (name: string, rows: { name: string; value: number }[], h = "Count") => {
    const ws = wb.addWorksheet(name.slice(0, 31));
    ws.columns = [{ header: name, key: "name", width: 40 }, { header: h, key: "value", width: 14 }];
    ws.addRows(rows);
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B1D3F" } };
  };
  add("Summary", [
    { name: "Active leads", value: a.totalLeads }, { name: "Proposed capacity (MWp)", value: a.totalCapacityMWp },
    { name: "Lead conversion rate (%)", value: a.conversionRate }, { name: "Awaiting project approval", value: a.awaitingApproval },
    { name: "Approved EPC / IPP projects", value: a.approvedProjects },
  ], "Value");
  add("Leads per month", a.perMonth); add("By status", a.byStatus); add("By source", a.bySource);
  add("By project type", a.byProjectType); add("By company type", a.byCompanyType); add("By state", a.byState);
  add("By incharge", a.byIncharge); add("Pipeline MWp", a.pipelineMWp, "MWp");
  return xlsxResponse(Buffer.from(await wb.xlsx.writeBuffer()), `management-summary-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
