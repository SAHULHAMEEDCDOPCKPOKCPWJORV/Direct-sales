"use client";
import { FileDown } from "lucide-react";
import type { Datum } from "@/components/Charts";

type Data = { totalLeads: number; totalCapacityMWp: number; conversionRate: number; approvedProjects: number; awaitingApproval: number; perMonth: Datum[]; pipelineMWp: Datum[]; sections: { title: string; data: Datum[] }[] };

export function ReportPdf({ data }: { data: Data }) {
  const make = async () => {
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    doc.setFillColor(11, 29, 63); doc.rect(0, 0, W, 70, "F");
    doc.setTextColor(255); doc.setFontSize(15); doc.text("SOLAR BUSINESS & PROJECT MANAGEMENT SYSTEM", 36, 30);
    doc.setFontSize(10); doc.text(`Management Summary Report  |  ${new Date().toLocaleString("en-IN")}`, 36, 50);
    doc.setTextColor(30);
    autoTable(doc, { startY: 90, head: [["Key figure", "Value"]], body: [
      ["Active leads", String(data.totalLeads)], ["Proposed capacity (MWp)", String(data.totalCapacityMWp)],
      ["Lead conversion rate", `${data.conversionRate}%`], ["Awaiting project approval", String(data.awaitingApproval)],
      ["Approved EPC / IPP projects", String(data.approvedProjects)],
    ], headStyles: { fillColor: [37, 99, 235] }, theme: "striped" });
    const tables = [{ title: "New leads per month", data: data.perMonth }, { title: "Pipeline capacity by classification (MWp)", data: data.pipelineMWp }, ...data.sections];
    for (const t of tables) {
      const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
      autoTable(doc, { startY: y, head: [[t.title, "Count"]], body: t.data.map((d) => [d.name, String(d.value)]), headStyles: { fillColor: [11, 29, 63] }, theme: "grid", styles: { fontSize: 9 } });
    }
    doc.save(`management-report-${new Date().toISOString().slice(0, 10)}.pdf`);
  };
  return <button onClick={make} className="btn-secondary"><FileDown size={16} className="text-red-600" />PDF report</button>;
}
