"use client";

import React, { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmPageHeader } from "@/components/SwelectUi";
import { SWELECT_PROJECT_TYPES } from "@/lib/swelect-constants";
import { exportToCSV, exportToExcel, exportToPDF } from "@/lib/swelect-export";
import { formatDate, formatINR, isWithinDatePreset, type DateFilterPreset } from "@/lib/swelect-utils";

type ReportId =
  | "lead_gen" | "lead_conv" | "emp_perf" | "call_act"
  | "deal_pipe" | "site_survey" | "bom_pending" | "quotation"
  | "order_won_lost" | "project" | "invoice" | "collection";

const REPORT_DEFS: { id: ReportId; label: string }[] = [
  { id: "lead_gen", label: "Lead Generation Report" },
  { id: "lead_conv", label: "Lead Conversion Report" },
  { id: "emp_perf", label: "Employee Performance Report" },
  { id: "call_act", label: "Call Activity Report" },
  { id: "deal_pipe", label: "Deal Pipeline Report" },
  { id: "site_survey", label: "Site Survey Report" },
  { id: "bom_pending", label: "BOM Pending Report" },
  { id: "quotation", label: "Quotation Report" },
  { id: "order_won_lost", label: "Order Won / Lost Report" },
  { id: "project", label: "Project Report" },
  { id: "invoice", label: "Invoice Report" },
  { id: "collection", label: "Collection Report" },
];

export default function ReportsPage() {
  const { data, accountName, dealName, userName } = useSwelect();
  const [reportId, setReportId] = useState<ReportId>("lead_gen");
  const [period, setPeriod] = useState<DateFilterPreset>("all");
  const [empFilter, setEmpFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const reportData = useMemo(() => {
    if (!data) return null;
    const okDate = (d?: string | null) => isWithinDatePreset(d, period);
    const okEmp = (uid?: string | null) => empFilter === "ALL" || uid === empFilter;
    const okType = (pt?: string | null) => typeFilter === "ALL" || pt === typeFilter;

    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let chartData: { label: string; value: number }[] = [];

    switch (reportId) {
      case "lead_gen": {
        const list = data.leads.filter((l) => okDate(l.created_at) && okEmp(l.handling_incharge_id) && okType(l.project_type));
        headers = ["Lead ID", "Company", "Source", "Type", "MW", "Status", "Sales Exec", "Created"];
        rows = list.map((l) => [l.lead_code, l.company_name, l.lead_source, l.project_type, l.required_capacity_mw, l.lead_status, userName(l.handling_incharge_id), formatDate(l.created_at)]);
        const m = new Map<string, number>();
        list.forEach((l) => m.set(l.lead_source, (m.get(l.lead_source) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "lead_conv": {
        const list = data.leads.filter((l) => okDate(l.created_at) && okEmp(l.handling_incharge_id));
        headers = ["Lead ID", "Lead Name", "Status", "Interest", "Converted Deal", "Converted At"];
        rows = list.map((l) => [l.lead_code, l.lead_name || l.company_name, l.lead_status, l.interest_level, l.converted_deal_id ? dealName(l.converted_deal_id) : "Not Converted", formatDate(l.converted_at)]);
        const m = new Map<string, number>();
        list.forEach((l) => m.set(l.lead_status, (m.get(l.lead_status) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "emp_perf": {
        const emps = data.employees.filter((e) => e.status === "Active" && (empFilter === "ALL" || e.id === empFilter));
        headers = ["Emp ID", "Employee", "Role", "Leads", "Calls", "Deals", "Pipeline Value (₹)"];
        rows = emps.map((u) => {
          const lCount = data.leads.filter((l) => l.handling_incharge_id === u.id && okDate(l.created_at)).length;
          const cCount = data.calls.filter((c) => c.assigned_employee === u.id && okDate(c.call_date)).length;
          const dList = data.deals.filter((d) => d.sales_executive === u.id && okDate(d.enquiry_received_date));
          const val = dList.reduce((s, d) => s + Number(d.deal_value || 0), 0);
          return [u.emp_code, u.full_name, u.role_name, lCount, cCount, dList.length, formatINR(val)];
        });
        chartData = emps.map((u) => ({ label: u.full_name.split(" ")[0], value: data.deals.filter((d) => d.sales_executive === u.id).length })).filter((x) => x.value > 0);
        break;
      }
      case "call_act": {
        const list = data.calls.filter((c) => okDate(c.call_date) && okEmp(c.assigned_employee));
        headers = ["Date", "Customer", "Contact", "Purpose", "Outcome", "Follow-up", "Employee"];
        rows = list.map((c) => [formatDate(c.call_date), c.customer_name, c.contact_person, c.purpose_of_call, c.call_outcome, formatDate(c.next_follow_up_date), userName(c.assigned_employee)]);
        const m = new Map<string, number>();
        list.forEach((c) => m.set(c.call_outcome, (m.get(c.call_outcome) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "deal_pipe": {
        const list = data.deals.filter((d) => okDate(d.enquiry_received_date) && okEmp(d.sales_executive) && okType(d.project_type));
        headers = ["Deal ID", "Deal Name", "Customer", "Type", "MW", "Stage", "Deal Value", "Sales Exec"];
        rows = list.map((d) => [d.deal_code, d.deal_name, accountName(d.customer_id), d.project_type, d.required_capacity_mw, d.stage, formatINR(d.deal_value), userName(d.sales_executive)]);
        const m = new Map<string, number>();
        list.forEach((d) => m.set(d.stage, (m.get(d.stage) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "site_survey": {
        const list = data.site_surveys.filter((s) => okDate(s.requested_survey_date) && okEmp(s.assigned_site_engineer));
        headers = ["Survey ID", "Deal", "Site Location", "Type", "Priority", "Engineer", "Status"];
        rows = list.map((s) => [s.survey_code, dealName(s.deal_id), s.site_location, s.location_type, s.priority, userName(s.assigned_site_engineer), s.status]);
        const m = new Map<string, number>();
        list.forEach((s) => m.set(s.status, (m.get(s.status) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "bom_pending": {
        const list = data.boms.filter((b) => okDate(b.assigned_date) && okEmp(b.assigned_design_engineer));
        headers = ["BOM ID", "Deal", "MW", "Rev", "Designer", "Required By", "Status"];
        rows = list.map((b) => [b.bom_code, dealName(b.deal_id), b.project_capacity_mw, `Rev ${b.current_revision}`, userName(b.assigned_design_engineer), formatDate(b.required_completion_date), b.status]);
        const m = new Map<string, number>();
        list.forEach((b) => m.set(b.status, (m.get(b.status) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "quotation": {
        const list = data.quotations.filter((q) => okDate(q.quotation_date));
        headers = ["Quote No.", "Type", "Deal", "Version", "Total (₹)", "Validity", "Status"];
        rows = list.map((q) => [q.quotation_number, q.quotation_type, dealName(q.deal_id), `V${q.version}`, formatINR(q.total_quotation_value), formatDate(q.validity_date), q.approval_status]);
        const m = new Map<string, number>();
        list.forEach((q) => m.set(q.approval_status, (m.get(q.approval_status) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "order_won_lost": {
        const list = data.deals.filter((d) => ["Order Won", "Deal Lost", "Deal Dropped"].includes(d.stage) && okDate(d.enquiry_received_date) && okType(d.project_type));
        headers = ["Deal ID", "Deal Name", "Customer", "Stage", "MW", "Value", "Reason"];
        rows = list.map((d) => [d.deal_code, d.deal_name, accountName(d.customer_id), d.stage, d.required_capacity_mw, formatINR(d.deal_value), d.lost_reason || d.hold_or_drop_reason || "PO Won"]);
        chartData = [
          { label: "Order Won", value: list.filter((d) => d.stage === "Order Won").length },
          { label: "Deal Lost", value: list.filter((d) => d.stage === "Deal Lost").length },
          { label: "Dropped", value: list.filter((d) => d.stage === "Deal Dropped").length },
        ];
        break;
      }
      case "project": {
        const list = data.projects.filter((p) => okDate(p.start_date) && okEmp(p.project_manager) && okType(p.project_type));
        headers = ["Project ID", "Name", "Customer", "Type", "MW", "Value", "Progress", "Status"];
        rows = list.map((p) => [p.project_code, p.project_name, accountName(p.customer_id), p.project_type, p.capacity_mw, formatINR(p.project_value), `${p.progress_percent}%`, p.status]);
        chartData = list.map((p) => ({ label: p.project_code, value: p.progress_percent }));
        break;
      }
      case "invoice": {
        const list = data.invoices.filter((i) => okDate(i.invoice_date));
        headers = ["Invoice No.", "Customer", "Date", "Due Date", "Total (₹)", "Collected (₹)", "Status"];
        rows = list.map((i) => [i.invoice_number, accountName(i.customer_id), formatDate(i.invoice_date), formatDate(i.due_date), formatINR(i.total_amount), formatINR(i.amount_collected), i.status]);
        const m = new Map<string, number>();
        list.forEach((i) => m.set(i.status, (m.get(i.status) || 0) + 1));
        chartData = Array.from(m.entries()).map(([label, value]) => ({ label, value }));
        break;
      }
      case "collection": {
        const list = data.collections.filter((c) => okDate(c.payment_date));
        headers = ["Collection ID", "Customer", "Date", "Mode", "Reference", "Received (₹)", "Balance (₹)"];
        rows = list.map((c) => [c.collection_code, accountName(c.customer_id), formatDate(c.payment_date), c.payment_mode, c.transaction_reference, formatINR(c.amount_received), formatINR(c.balance_amount)]);
        chartData = list.map((c) => ({ label: c.collection_code, value: Math.round(c.amount_received / 100000) }));
        break;
      }
    }
    return { headers, rows, chartData };
  }, [data, reportId, period, empFilter, typeFilter, accountName, dealName, userName]);

  if (!data || !reportData) return null;
  const activeTitle = REPORT_DEFS.find((r) => r.id === reportId)?.label || "CRM Report";

  return (
    <div className="space-y-5">
      <CrmPageHeader
        title="Reports & Analytics"
        subtitle="Live database reporting across all SWELECT CRM modules — Daily, Weekly, Monthly, Quarterly & Annual exports"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => exportToExcel(`swelect-${reportId}`, activeTitle, reportData.headers, reportData.rows)} className="btn-secondary text-xs"><FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />Excel</button>
            <button type="button" onClick={() => exportToCSV(`swelect-${reportId}`, reportData.headers, reportData.rows)} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5 text-blue-600" />CSV</button>
            <button type="button" onClick={() => exportToPDF(`swelect-${reportId}`, activeTitle, reportData.headers, reportData.rows)} className="btn-secondary text-xs"><FileText className="h-3.5 w-3.5 text-red-600" />PDF</button>
            <button type="button" onClick={() => window.print()} className="btn-primary bg-navy-900 text-xs hover:bg-navy-800"><Printer className="h-3.5 w-3.5" />Print</button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 print:hidden">
        {REPORT_DEFS.map((r) => (
          <button key={r.id} type="button" onClick={() => setReportId(r.id)} className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${reportId === r.id ? "border-navy-900 bg-navy-900 text-white shadow-sm" : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"}`}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 print:hidden">
        <span className="text-xs font-bold uppercase text-slate-600">Filters:</span>
        <select value={period} onChange={(e) => setPeriod(e.target.value as DateFilterPreset)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
          <option value="all">Annual / All Records</option>
          <option value="today">Daily (Today)</option>
          <option value="this_week">Weekly (This Week)</option>
          <option value="this_month">Monthly (This Month)</option>
          <option value="last_month">Last Month</option>
          <option value="this_quarter">Quarterly (This Quarter)</option>
          <option value="this_year">Annual (This Year)</option>
        </select>
        <select value={empFilter} onChange={(e) => setEmpFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
          <option value="ALL">All Employees</option>
          {data.employees.filter((e) => e.status === "Active").map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
          <option value="ALL">All Project Types</option>
          {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>

      <div className="card p-5">
        <h3 className="mb-3 text-sm font-bold text-slate-900">{activeTitle} — Live Database Chart ({reportData.rows.length} Records)</h3>
        {reportData.chartData.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">No records match the selected filters.</div>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={reportData.chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead><tr className="border-b border-slate-200 bg-slate-50 uppercase text-slate-500">{reportData.headers.map((h) => <th key={h} className="whitespace-nowrap px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-100">
            {reportData.rows.map((r, i) => (
              <tr key={i} className="hover:bg-slate-50">{r.map((cell, ci) => <td key={ci} className="whitespace-nowrap px-4 py-3 text-slate-700">{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
