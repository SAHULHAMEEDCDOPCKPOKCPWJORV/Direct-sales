"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  IndianRupee,
  PhoneCall,
  TrendingUp,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import { CrmBadge, CrmPageHeader } from "@/components/SwelectUi";
import { ACTIVE_PIPELINE_STAGES, BOM_STATUSES, SITE_SURVEY_STATUSES, SWELECT_LEAD_STATUSES } from "@/lib/swelect-constants";
import {
  formatDate,
  formatINRCompact,
  formatMW,
  isWithinDatePreset,
  type DateFilterPreset,
} from "@/lib/swelect-utils";

const CHART_COLORS = ["#1D4ED8", "#0284C7", "#16A34A", "#F59E0B", "#EA580C", "#DC2626", "#64748B", "#0B1D3F"];

export default function DashboardPage() {
  const { data, user, can, setQuickCreate, navigateWithFilter, userName } = useSwelect();
  const [datePreset, setDatePreset] = useState<DateFilterPreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [trendGranularity, setTrendGranularity] = useState<"daily" | "weekly" | "monthly">("monthly");

  const filtered = useMemo(() => {
    if (!data) return null;
    const matchDate = (d?: string | null) =>
      isWithinDatePreset(d, datePreset, customStart, customEnd);
    return {
      leads: data.leads.filter((l) => matchDate(l.created_at)),
      deals: data.deals.filter((d) => matchDate(d.enquiry_received_date || d.created_at)),
      surveys: data.site_surveys.filter((s) => matchDate(s.requested_survey_date || s.created_at)),
      boms: data.boms.filter((b) => matchDate(b.assigned_date || b.created_at)),
      quotations: data.quotations.filter((q) => matchDate(q.quotation_date || q.created_at)),
      orders: data.orders.filter((o) => matchDate(o.po_date || o.created_at)),
      invoices: data.invoices.filter((i) => matchDate(i.invoice_date || i.created_at)),
      collections: data.collections.filter((c) => matchDate(c.payment_date || c.created_at)),
    };
  }, [data, datePreset, customStart, customEnd]);

  const kpis = useMemo(() => {
    if (!data || !filtered) return null;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const newLeadsThisMonth = data.leads.filter((l) => new Date(l.created_at) >= monthStart).length;
    const contactEstablished = filtered.leads.filter((l) => l.lead_status === "Connection Established" || l.lead_status === "Contacted").length;
    const relevantLeads = filtered.leads.filter((l) => l.lead_status === "Relevant" || l.lead_status === "Qualified").length;
    const activeDeals = filtered.deals.filter((d) => !["Order Won", "Deal Lost", "Deal Dropped", "Enquiry Transferred"].includes(d.stage));
    const surveysPending = filtered.surveys.filter((s) => !["Approved", "Completed"].includes(s.status)).length;
    const bomsPending = filtered.boms.filter((b) => !["Approved", "Closed"].includes(b.status)).length;
    const quotesSubmitted = filtered.quotations.filter((q) => ["Submitted to Customer", "Approved", "Accepted"].includes(q.approval_status)).length;
    const ordersWonDeals = filtered.deals.filter((d) => d.stage === "Order Won");
    const ordersLostDeals = filtered.deals.filter((d) => d.stage === "Deal Lost");
    const totalPipelineValue = activeDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
    const totalOrderValue =
      filtered.orders.length > 0
        ? filtered.orders.reduce((s, o) => s + Number(o.order_value || 0), 0)
        : ordersWonDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);

    return {
      totalLeads: filtered.leads.length,
      newLeadsThisMonth,
      contactEstablished,
      relevantLeads,
      totalActiveDeals: activeDeals.length,
      surveysPending,
      bomsPending,
      quotesSubmitted,
      ordersWon: Math.max(ordersWonDeals.length, filtered.orders.length),
      ordersLost: ordersLostDeals.length,
      totalPipelineValue,
      totalOrderValue,
    };
  }, [data, filtered]);

  const charts = useMemo(() => {
    if (!data || !filtered) return null;

    const leadTrendMap = new Map<string, number>();
    for (const l of filtered.leads) {
      const dt = new Date(l.created_at);
      if (Number.isNaN(dt.getTime())) continue;
      let label = "";
      if (trendGranularity === "daily") label = dt.toISOString().slice(5, 10);
      else if (trendGranularity === "weekly") {
        const ws = new Date(dt);
        ws.setDate(dt.getDate() - dt.getDay());
        label = `Wk ${ws.toISOString().slice(5, 10)}`;
      } else label = dt.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      leadTrendMap.set(label, (leadTrendMap.get(label) || 0) + 1);
    }
    const leadTrend = Array.from(leadTrendMap.entries()).map(([period, leads]) => ({ period, leads }));

    const funnelCounts = SWELECT_LEAD_STATUSES.map((st) => ({
      stage: st,
      count: filtered.leads.filter((l) => l.lead_status === st).length,
    }));

    const dealPipeline = ACTIVE_PIPELINE_STAGES.map((stage) => {
      const list = filtered.deals.filter((d) => d.stage === stage);
      return {
        stage: stage.replace("Design / BOM Preparation", "Design/BOM").replace("Budgetary Quotation", "Budget Quote").replace("Firm Quotation", "Firm Quote"),
        fullStage: stage,
        deals: list.length,
        valueCr: Number((list.reduce((s, d) => s + Number(d.deal_value || 0), 0) / 10000000).toFixed(2)),
      };
    });

    const typeMap = new Map<string, { count: number; mw: number }>();
    for (const d of filtered.deals) {
      const key = d.project_type || d.installation_type || "Rooftop";
      const cur = typeMap.get(key) || { count: 0, mw: 0 };
      cur.count += 1;
      cur.mw += Number(d.required_capacity_mw || 0);
      typeMap.set(key, cur);
    }
    const projectTypeDist = Array.from(typeMap.entries()).map(([name, val]) => ({
      name,
      count: val.count,
      mw: Number(val.mw.toFixed(2)),
    }));

    const capacityAnalysis = [
      { bucket: "Leads", mw: Number(filtered.leads.reduce((s, l) => s + Number(l.required_capacity_mw || 0), 0).toFixed(2)) },
      { bucket: "Active Deals", mw: Number(filtered.deals.filter((d) => !["Deal Lost", "Deal Dropped"].includes(d.stage)).reduce((s, d) => s + Number(d.required_capacity_mw || 0), 0).toFixed(2)) },
      { bucket: "Orders Won", mw: Number(filtered.orders.reduce((s, o) => s + Number(o.capacity_mw || 0), 0).toFixed(2)) },
      { bucket: "Active Projects", mw: Number(data.projects.reduce((s, p) => s + Number(p.capacity_mw || 0), 0).toFixed(2)) },
    ];

    const empMap = new Map<string, { name: string; pipelineCr: number; deals: number; leads: number }>();
    for (const u of data.employees) {
      if (["SALES_HEAD", "SALES_MANAGER", "SALES_EXECUTIVE", "ASSISTANT_MANAGER"].includes(u.role_code)) {
        empMap.set(u.id, { name: u.full_name.split(" ")[0], pipelineCr: 0, deals: 0, leads: 0 });
      }
    }
    for (const l of filtered.leads) {
      if (l.handling_incharge_id && empMap.has(l.handling_incharge_id)) empMap.get(l.handling_incharge_id)!.leads += 1;
    }
    for (const d of filtered.deals) {
      if (d.sales_executive && empMap.has(d.sales_executive)) {
        const entry = empMap.get(d.sales_executive)!;
        entry.deals += 1;
        entry.pipelineCr = Number((entry.pipelineCr + Number(d.deal_value || 0) / 10000000).toFixed(2));
      }
    }
    const salesPerformance = Array.from(empMap.values());

    const surveyStatus = SITE_SURVEY_STATUSES.map((st) => ({
      status: st,
      count: filtered.surveys.filter((s) => s.status === st).length,
    })).filter((x) => x.count > 0);

    const bomStatus = BOM_STATUSES.map((st) => ({
      status: st,
      count: filtered.boms.filter((b) => b.status === st).length,
    })).filter((x) => x.count > 0);

    const quoteVsOrder = [
      {
        name: "Budgetary Quotes",
        valueCr: Number((filtered.quotations.filter((q) => q.quotation_type === "Budgetary Quotation").reduce((s, q) => s + Number(q.total_quotation_value || 0), 0) / 10000000).toFixed(2)),
      },
      {
        name: "Firm / Revised",
        valueCr: Number((filtered.quotations.filter((q) => q.quotation_type !== "Budgetary Quotation").reduce((s, q) => s + Number(q.total_quotation_value || 0), 0) / 10000000).toFixed(2)),
      },
      {
        name: "Orders Won",
        valueCr: Number((filtered.orders.reduce((s, o) => s + Number(o.order_value || 0), 0) / 10000000).toFixed(2)),
      },
    ];

    const revMap = new Map<string, { month: string; invoicedCr: number; collectedCr: number }>();
    for (const inv of filtered.invoices) {
      const m = new Date(inv.invoice_date).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      const cur = revMap.get(m) || { month: m, invoicedCr: 0, collectedCr: 0 };
      cur.invoicedCr = Number((cur.invoicedCr + Number(inv.total_amount || 0) / 10000000).toFixed(2));
      revMap.set(m, cur);
    }
    for (const col of filtered.collections) {
      const m = new Date(col.payment_date).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      const cur = revMap.get(m) || { month: m, invoicedCr: 0, collectedCr: 0 };
      cur.collectedCr = Number((cur.collectedCr + Number(col.amount_received || 0) / 10000000).toFixed(2));
      revMap.set(m, cur);
    }
    const revenueVsCollections = Array.from(revMap.values());

    const todayStr = new Date().toISOString().slice(0, 10);
    const pendingFollowups = data.activities.filter((a) => a.status === "Pending" && a.due_date >= todayStr);
    const overdueTasks = data.activities.filter((a) => a.status === "Overdue" || (a.status === "Pending" && a.due_date < todayStr));
    const overdueSurveys = data.site_surveys.filter((s) => !["Approved", "Completed"].includes(s.status) && s.scheduled_survey_date && s.scheduled_survey_date < todayStr);
    const overdueMilestones = data.milestones.filter((m) => m.status !== "Completed" && m.planned_end_date < todayStr);
    const overdueInvoices = data.invoices.filter((i) => i.status !== "Paid" && (i.status === "Overdue" || i.due_date < todayStr));

    const overdueAlerts: { id: string; title: string; detail: string; kind: string; path: string; filter?: Record<string, string> }[] = [
      ...overdueTasks.map((t) => ({
        id: `t-${t.id}`,
        title: t.subject,
        detail: `Task overdue since ${formatDate(t.due_date)} · ${userName(t.assigned_employee)}`,
        kind: "Task",
        path: "/calls",
        filter: { tab: "overdue" },
      })),
      ...overdueSurveys.map((s) => ({
        id: `s-${s.id}`,
        title: `${s.survey_code} · ${s.site_location}`,
        detail: `Survey scheduled ${formatDate(s.scheduled_survey_date)} · ${userName(s.assigned_site_engineer)}`,
        kind: "Survey",
        path: "/site-surveys",
        filter: { pending: "true" },
      })),
      ...overdueMilestones.map((m) => ({
        id: `m-${m.id}`,
        title: `${m.milestone_code} · ${m.milestone_name}`,
        detail: `Milestone due ${formatDate(m.planned_end_date)} (${m.completion_percentage}%)`,
        kind: "Milestone",
        path: "/milestones",
      })),
      ...overdueInvoices.map((i) => ({
        id: `i-${i.id}`,
        title: `${i.invoice_number}`,
        detail: `Invoice due ${formatDate(i.due_date)} · Bal ${formatINRCompact(Math.max(0, i.total_amount - i.amount_collected))}`,
        kind: "Invoice",
        path: "/invoices",
      })),
    ];

    return {
      leadTrend,
      funnelCounts,
      dealPipeline,
      projectTypeDist,
      capacityAnalysis,
      salesPerformance,
      surveyStatus,
      bomStatus,
      quoteVsOrder,
      revenueVsCollections,
      pendingFollowups,
      overdueTasks,
      overdueAlerts,
    };
  }, [data, filtered, trendGranularity, userName]);

  if (!data || !filtered || !kpis || !charts) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading SWELECT CRM Command Center...</div>;
  }

  const kpiCards: {
    label: string;
    value: string | number;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    path: string;
    filter?: Record<string, string>;
  }[] = [
    { label: "Total Leads", value: kpis.totalLeads, icon: Users, color: "text-blue-700 bg-blue-50", path: "/leads" },
    { label: "New Leads This Month", value: kpis.newLeadsThisMonth, icon: TrendingUp, color: "text-sky-700 bg-sky-50", path: "/leads" },
    { label: "Contact Established", value: kpis.contactEstablished, icon: PhoneCall, color: "text-indigo-700 bg-indigo-50", path: "/leads", filter: { status: "Connection Established" } },
    { label: "Relevant Leads", value: kpis.relevantLeads, icon: UserCheck, color: "text-emerald-700 bg-emerald-50", path: "/leads", filter: { status: "Relevant" } },
    { label: "Total Active Deals", value: kpis.totalActiveDeals, icon: Briefcase, color: "text-blue-700 bg-blue-50", path: "/deals" },
    { label: "Site Surveys Pending", value: kpis.surveysPending, icon: Compass, color: "text-amber-700 bg-amber-50", path: "/site-surveys", filter: { pending: "true" } },
    { label: "BOM Pending", value: kpis.bomsPending, icon: ClipboardCheck, color: "text-orange-700 bg-orange-50", path: "/boms", filter: { pending: "true" } },
    { label: "Quotations Submitted", value: kpis.quotesSubmitted, icon: FileSpreadsheet, color: "text-blue-700 bg-blue-50", path: "/quotations" },
    { label: "Orders Won", value: kpis.ordersWon, icon: CheckCircle2, color: "text-emerald-700 bg-emerald-50", path: "/orders" },
    { label: "Orders Lost", value: kpis.ordersLost, icon: XCircle, color: "text-red-700 bg-red-50", path: "/deals", filter: { stage: "Deal Lost" } },
    { label: "Total Pipeline Value", value: formatINRCompact(kpis.totalPipelineValue), icon: IndianRupee, color: "text-navy-900 bg-slate-100", path: "/deals" },
    { label: "Total Order Value", value: formatINRCompact(kpis.totalOrderValue), icon: IndianRupee, color: "text-emerald-700 bg-emerald-50", path: "/orders" },
  ];

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title={`Management Command Center — ${user?.full_name.split(" ")[0] || "Executive"}`}
        subtitle="Real-time SWELECT Energy Systems Limited Direct Sales, Engineering & Project Execution Overview"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">All Dates (Live DB)</option>
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="this_quarter">This Quarter</option>
              <option value="this_year">This Year</option>
              <option value="custom">Custom Date</option>
            </select>
            {datePreset === "custom" && (
              <div className="flex items-center gap-1.5">
                <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" />
                <span className="text-xs text-slate-400">to</span>
                <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs" />
              </div>
            )}
          </div>
        }
      />

      {/* Empty Onboarding Banner when workspace has 0 records */}
      {data.leads.length === 0 && data.deals.length === 0 && data.projects.length === 0 && (
        <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-[#061229] to-[#12285a] p-5 text-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <span className="inline-block rounded-full bg-[#f5a524]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#fbbf4a]">
                Ready for Live Operations
              </span>
              <h2 className="mt-1.5 text-lg font-bold">Welcome to SWELECT CRM</h2>
              <p className="mt-0.5 text-xs text-blue-100/80">
                Your centralized Supabase database is clean. Start by capturing your first enquiry, importing leads from Excel, or configuring company settings.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {can("leads", "create") && (
                <button
                  type="button"
                  onClick={() => setQuickCreate("lead")}
                  className="rounded-lg bg-[#f5a524] px-3.5 py-2 text-xs font-bold text-[#061229] hover:bg-[#fbbf4a]"
                >
                  + Create First Lead
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateWithFilter("/leads/import")}
                className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Import from Excel
              </button>
              {can("settings", "view") && (
                <button
                  type="button"
                  onClick={() => navigateWithFilter("/settings")}
                  className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Configure Settings
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 12 Clickable KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <button
              key={k.label}
              type="button"
              onClick={() => navigateWithFilter(k.path, k.filter)}
              className="group rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-sm transition hover:border-blue-400 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${k.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 transition group-hover:text-blue-600" />
              </div>
              <div className="mt-3 text-xl font-bold tracking-tight tabular-nums text-slate-900">{k.value}</div>
              <div className="mt-0.5 truncate text-[11px] font-medium text-slate-500">{k.label}</div>
            </button>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard
          title="1. Lead Generation Trend"
          subtitle="Daily, Weekly & Monthly enquiry velocity"
          right={
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(["daily", "weekly", "monthly"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setTrendGranularity(g)}
                  className={`rounded-md px-2.5 py-1 capitalize ${
                    trendGranularity === g ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={charts.leadTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="leads" stroke="#1D4ED8" strokeWidth={2.5} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="2. Lead Conversion Funnel" subtitle="Click any stage bar to drill down into Leads">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={charts.funnelCounts} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="stage" width={130} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="count"
                radius={[0, 6, 6, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const st = (entry as unknown as { payload?: { stage?: string } })?.payload?.stage;
                  if (st) navigateWithFilter("/leads", { status: st });
                }}
              >
                {charts.funnelCounts.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <ChartCard title="3. Deal Pipeline by Stage (₹ Cr)" subtitle="Active commercial pipeline across stages" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={250}>
            <ComposedChart data={charts.dealPipeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="stage" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                yAxisId="left"
                dataKey="valueCr"
                name="Value (₹ Cr)"
                fill="#1D4ED8"
                radius={[6, 6, 0, 0]}
                className="cursor-pointer"
                onClick={(entry) => {
                  const st = (entry as unknown as { payload?: { fullStage?: string } })?.payload?.fullStage;
                  if (st) navigateWithFilter("/deals", { stage: st });
                }}
              />
              <Line yAxisId="right" type="monotone" dataKey="deals" name="Deals" stroke="#EA580C" strokeWidth={2} />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="4. Project Type Distribution" subtitle="Rooftop vs Ground Mount mix">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie
                data={charts.projectTypeDist}
                dataKey="count"
                nameKey="name"
                innerRadius={52}
                outerRadius={82}
                paddingAngle={3}
                onClick={(entry) => navigateWithFilter("/deals", { project_type: String(entry.name) })}
              >
                {charts.projectTypeDist.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} className="cursor-pointer" />
                ))}
              </Pie>
              <Tooltip formatter={(v, _n, p) => [`${v} Deals (${p.payload.mw} MW)`, p.payload.name]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Row 3 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard title="5. Capacity Analysis (MW)" subtitle="Solar MW progression from Leads to Execution">
          <ResponsiveContainer width="100%" height={235}>
            <BarChart data={charts.capacityAnalysis}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(val) => [`${val} MW`, "Capacity"]} />
              <Bar dataKey="mw" fill="#0284C7" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="6. Sales Performance by Employee" subtitle="Pipeline value (₹ Cr) & active Lead/Deal load">
          <ResponsiveContainer width="100%" height={235}>
            <BarChart data={charts.salesPerformance}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="pipelineCr" name="Pipeline (₹ Cr)" fill="#0B1D3F" radius={[4, 4, 0, 0]} />
              <Bar dataKey="leads" name="Leads" fill="#16A34A" radius={[4, 4, 0, 0]} />
              <Bar dataKey="deals" name="Deals" fill="#F59E0B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Row 4 */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        <ChartCard title="7. Site Survey Status" subtitle="Engineering survey queue">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={charts.surveyStatus}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#F59E0B" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={() => navigateWithFilter("/site-surveys")} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="8. BOM Preparation Status" subtitle="Design & BOM workflow">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={charts.bomStatus}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 10 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#0284C7" radius={[4, 4, 0, 0]} className="cursor-pointer" onClick={() => navigateWithFilter("/boms")} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="9. Quotation vs Order Won" subtitle="Commercial conversion (₹ Cr)">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={charts.quoteVsOrder}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Bar dataKey="valueCr" name="Value (₹ Cr)" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="10. Monthly Revenue & Collections" subtitle="Invoiced vs Collected (₹ Cr)">
          <ResponsiveContainer width="100%" height={210}>
            <BarChart data={charts.revenueVsCollections}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="invoicedCr" name="Invoiced (₹ Cr)" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="collectedCr" name="Collected (₹ Cr)" fill="#16A34A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Row 5: Pending Follow-ups & Overdue Tasks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">
                11. Pending Follow-up Activities ({charts.pendingFollowups.length})
              </h3>
            </div>
            <button type="button" onClick={() => navigateWithFilter("/calls", { tab: "upcoming" })} className="text-xs font-semibold text-blue-700 hover:underline">
              View All →
            </button>
          </div>
          {charts.pendingFollowups.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">No pending follow-ups.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {charts.pendingFollowups.slice(0, 5).map((act) => (
                <div key={act.id} onClick={() => navigateWithFilter("/calls")} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900">{act.subject}</div>
                    <div className="text-[11px] text-slate-500">
                      {act.activity_type} · {userName(act.assigned_employee)} · Due {formatDate(act.due_date)}
                    </div>
                  </div>
                  <CrmBadge status={act.priority} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <h3 className="text-sm font-bold text-slate-900">
                12. Overdue Tasks, Surveys, Milestones &amp; Invoices ({charts.overdueAlerts.length})
              </h3>
            </div>
            <button type="button" onClick={() => navigateWithFilter("/calls", { tab: "overdue" })} className="text-xs font-semibold text-red-600 hover:underline">
              View Queue →
            </button>
          </div>
          {charts.overdueAlerts.length === 0 ? (
            <p className="py-6 text-center text-xs font-medium text-emerald-600">All tasks, surveys, milestones &amp; invoices are on schedule!</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {charts.overdueAlerts.slice(0, 6).map((alert) => (
                <div key={alert.id} onClick={() => navigateWithFilter(alert.path, alert.filter)} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-red-50/40">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-900">
                      <span className="mr-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">{alert.kind}</span>
                      {alert.title}
                    </div>
                    <div className="text-[11px] font-medium text-red-600">{alert.detail}</div>
                  </div>
                  <CrmBadge status="Overdue" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-navy-900 p-4 text-xs text-white">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <span className="text-slate-300">Active Pipeline Capacity:</span>{" "}
            <strong className="text-amber-300">
              {formatMW(filtered.deals.filter((d) => !["Deal Lost", "Deal Dropped"].includes(d.stage)).reduce((s, d) => s + Number(d.required_capacity_mw || 0), 0))}
            </strong>
          </div>
          <div>
            <span className="text-slate-300">Projects Under Execution:</span>{" "}
            <strong className="text-emerald-300">
              {data.projects.length} ({formatMW(data.projects.reduce((s, p) => s + Number(p.capacity_mw || 0), 0))})
            </strong>
          </div>
          <div>
            <span className="text-slate-300">Total Collections:</span>{" "}
            <strong className="text-blue-200">
              {formatINRCompact(filtered.collections.reduce((s, c) => s + Number(c.amount_received || 0), 0))}
            </strong>
          </div>
        </div>
        <span className="text-slate-400">SWELECT Direct Sales SOP · Live Database</span>
      </div>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  right,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}
