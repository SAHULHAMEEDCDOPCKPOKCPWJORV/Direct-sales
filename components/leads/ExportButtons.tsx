"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet, Upload } from "lucide-react";
import Link from "next/link";
import { toast } from "@/components/ui/Toaster";

export function ExportButtons({ query }: { query: string }) {
  const [busy, setBusy] = useState(false);
  const pdf = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/leads/export?format=json&${query}`);
      if (!res.ok) throw new Error(await res.text());
      const { rows } = (await res.json()) as { rows: Record<string, string>[] };
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      doc.setFillColor(11, 29, 63);
      doc.rect(0, 0, doc.internal.pageSize.getWidth(), 56, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.text("SOLAR BUSINESS & PROJECT MANAGEMENT SYSTEM", 32, 26);
      doc.setFontSize(10);
      doc.text(`Lead Register  |  ${rows.length} leads  |  Generated ${new Date().toLocaleString("en-IN")}`, 32, 44);
      const cols = ["Lead ID", "Company Name", "Contact Person", "Contact Number", "Email", "Company Type", "Project Type", "Proposed Capacity", "Lead Status", "Handling Incharge", "Created Date", "Last Follow-up"];
      autoTable(doc, {
        startY: 70,
        head: [["S.No", ...cols]],
        body: rows.map((r, i) => [String(i + 1), ...cols.map((c) => r[c] ?? "")]),
        styles: { fontSize: 7, cellPadding: 3 },
        headStyles: { fillColor: [37, 99, 235] },
        alternateRowStyles: { fillColor: [241, 245, 249] },
        didDrawPage: () => {
          doc.setFontSize(8);
          doc.setTextColor(100);
          doc.text(`Page ${doc.getNumberOfPages()}`, doc.internal.pageSize.getWidth() - 60, doc.internal.pageSize.getHeight() - 16);
        },
      });
      doc.save(`lead-register-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch (e) {
      toast(`PDF export failed: ${(e as Error).message}`, "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/api/leads/export?format=xlsx&${query}`} className="btn-secondary"><FileSpreadsheet size={16} className="text-emerald-600" />Excel</a>
      <button onClick={pdf} disabled={busy} className="btn-secondary"><FileDown size={16} className="text-red-600" />{busy ? "Preparing..." : "PDF"}</button>
      <Link href="/leads/import" className="btn-secondary"><Upload size={16} />Import</Link>
    </div>
  );
}
