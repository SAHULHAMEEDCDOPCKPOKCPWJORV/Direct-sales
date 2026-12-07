"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Edit3,
  FileSpreadsheet,
  FolderKanban,
  Kanban,
  List,
  PhoneCall,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useSwelect } from "@/components/SwelectContext";
import {
  CrmAttachmentManager,
  CrmBadge,
  CrmDataTable,
  CrmField,
  CrmModal,
  CrmPageHeader,
  CrmSectionAccordion,
  CrmSlideOver,
  crmInputCls,
  type DataColumn,
} from "@/components/SwelectUi";
import { DEAL_STAGES, DEAL_TRANSITIONS, SWELECT_PROJECT_TYPES } from "@/lib/swelect-constants";
import { formatDate, formatDateTime, formatINRCompact, formatMW, todayISO } from "@/lib/swelect-utils";
import type { CrmDeal, DealStage } from "@/lib/swelect-types";

export default function DealsPage() {
  const {
    data,
    user,
    can,
    refresh,
    notifyToast,
    askConfirm,
    drillFilter,
    clearDrillFilter,
    accountName,
    userName,
    navigateWithFilter,
  } = useSwelect();

  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [searchQ, setSearchQ] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CrmDeal | null>(null);
  const [form, setForm] = useState<Partial<CrmDeal>>({
    project_type: "Rooftop",
    installation_type: "Rooftop",
    stage: "Enquiry Received",
    enquiry_received_date: todayISO(),
  });
  const [selected, setSelected] = useState<CrmDeal | null>(null);
  const [drawerTab, setDrawerTab] = useState<"journey" | "eng" | "commercial" | "history">("journey");
  const [transitionModal, setTransitionModal] = useState<{ deal: CrmDeal; toStage: DealStage } | null>(null);
  const [reasonInput, setReasonInput] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (drillFilter.stage) {
      setStageFilter(drillFilter.stage);
      setViewMode("table");
      clearDrillFilter();
    } else if (drillFilter.project_type) {
      setTypeFilter(drillFilter.project_type);
      clearDrillFilter();
    } else if (drillFilter.search) {
      setSearchQ(drillFilter.search);
      clearDrillFilter();
    }
  }, [drillFilter, clearDrillFilter]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = searchQ.trim().toLowerCase();
    return data.deals.filter((d) => {
      if (stageFilter !== "ALL" && d.stage !== stageFilter) return false;
      if (typeFilter !== "ALL" && d.project_type !== typeFilter) return false;
      if (q) {
        return (
          d.deal_code.toLowerCase().includes(q) ||
          d.deal_name.toLowerCase().includes(q) ||
          accountName(d.customer_id).toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, stageFilter, typeFilter, searchQ, accountName]);

  if (!data) return null;

  function openNew() {
    setEditing(null);
    setForm({
      customer_id: data?.customers[0]?.id || "",
      project_type: "Rooftop",
      installation_type: "Rooftop",
      stage: "Enquiry Received",
      enquiry_received_date: todayISO(),
      sales_executive: user?.id,
    });
    setModalOpen(true);
  }

  function openEdit(d: CrmDeal) {
    setEditing(d);
    setForm({ ...d });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/deals/${editing.id}` : "/api/crm/deals", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          sap_sync_status: form.sap_inquiry_number ? "Manual Reference" : "Not Synced",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save Deal");
      notifyToast("success", `Saved Deal ${json.record.deal_code}`);
      setModalOpen(false);
      await refresh();
    } catch (err) {
      notifyToast("error", err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  async function executeStageChange(deal: CrmDeal, toStage: DealStage, reason?: string) {
    const payload: Record<string, unknown> = { stage: toStage };
    if (toStage === "Project on Hold" || toStage === "Deal Dropped") payload.hold_or_drop_reason = reason;
    else if (toStage === "Deal Lost") payload.lost_reason = reason;
    else if (reason) payload.stage_change_reason = reason;

    const res = await fetch(`/api/crm/deals/${deal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      notifyToast("error", json.error || "Stage transition blocked");
      return;
    }
    notifyToast("success", `${deal.deal_code} moved to ${toStage}`);
    setTransitionModal(null);
    setReasonInput("");
    if (selected?.id === deal.id) setSelected(json.record);
    await refresh();
  }

  function requestStageChange(deal: CrmDeal, toStage: DealStage) {
    if (toStage === deal.stage) return;
    if (toStage === "Project on Hold" || toStage === "Deal Dropped" || toStage === "Deal Lost") {
      setReasonInput("");
      setTransitionModal({ deal, toStage });
      return;
    }
    if (toStage === "Order Won") {
      askConfirm({
        title: `Mark ${deal.deal_code} as Order Won?`,
        message: `Confirm Order Won for "${deal.deal_name}" (${formatINRCompact(deal.deal_value)})? This enables Project Creation.`,
        confirmLabel: "Confirm Order Won",
        onConfirm: () => executeStageChange(deal, toStage, "Confirmed Order Won"),
      });
      return;
    }
    executeStageChange(deal, toStage);
  }

  function handleDelete(deal: CrmDeal) {
    askConfirm({
      title: `Archive Deal ${deal.deal_code}?`,
      message: `Soft-delete "${deal.deal_name}"?`,
      confirmLabel: "Archive",
      danger: true,
      onConfirm: async () => {
        const res = await fetch(`/api/crm/deals/${deal.id}`, { method: "DELETE" });
        if (res.ok) {
          notifyToast("info", `Deal ${deal.deal_code} archived.`);
          setSelected(null);
          await refresh();
        }
      },
    });
  }

  async function raiseSurveyFromDeal(deal: CrmDeal) {
    const acc = data?.customers.find((a) => a.id === deal.customer_id);
    const res = await fetch("/api/crm/site_surveys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deal_id: deal.id,
        customer_id: deal.customer_id,
        site_location: acc?.site_address || acc?.state || "Customer Site",
        location_type: acc?.state === "Tamil Nadu" ? "Local" : "Outstation",
        priority: "High",
        site_survey_instructions: `Site survey raised from ${deal.deal_code} (${deal.required_capacity_mw} MW).`,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      notifyToast("error", json.error || "Failed to raise site survey");
      return;
    }
    notifyToast("success", `Site Survey ${json.record.survey_code} raised!`);
    await refresh();
  }

  const columns: DataColumn<CrmDeal>[] = [
    { key: "code", label: "Deal ID", sortValue: (r) => r.deal_code, exportValue: (r) => r.deal_code, render: (r) => <span className="font-mono text-xs font-bold text-blue-700">{r.deal_code}</span> },
    { key: "name", label: "Deal & Account", sortValue: (r) => r.deal_name, exportValue: (r) => `${r.deal_name} (${accountName(r.customer_id)})`, render: (r) => <div><div className="font-semibold text-slate-900">{r.deal_name}</div><div className="text-xs text-slate-500">{accountName(r.customer_id)}</div></div> },
    { key: "type", label: "Type / MW", sortValue: (r) => r.required_capacity_mw, exportValue: (r) => `${r.project_type} (${r.required_capacity_mw} MW)`, render: (r) => <div className="text-xs"><div className="font-medium text-slate-800">{r.project_type}</div><div className="text-slate-500">{formatMW(r.required_capacity_mw)}</div></div> },
    { key: "val", label: "Deal Value", align: "right", sortValue: (r) => r.deal_value, exportValue: (r) => r.deal_value, render: (r) => <span className="font-semibold text-slate-900">{formatINRCompact(r.deal_value)}</span> },
    { key: "stage", label: "Pipeline Stage", sortValue: (r) => r.stage, exportValue: (r) => r.stage, render: (r) => <CrmBadge status={r.stage} /> },
    { key: "exec", label: "Sales Executive", exportValue: (r) => userName(r.sales_executive), render: (r) => <span className="text-xs text-slate-600">{userName(r.sales_executive)}</span> },
    {
      key: "actions",
      label: "Actions",
      render: (r) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {can("deals", "edit") && <button type="button" onClick={() => openEdit(r)} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Edit3 className="h-3.5 w-3.5" /></button>}
          {can("deals", "delete") && <button type="button" onClick={() => handleDelete(r)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-3.5 w-3.5" /></button>}
        </div>
      ),
    },
  ];

  const selHistory = selected ? data.deal_stage_history.filter((h) => h.deal_id === selected.id) : [];
  const selSurveys = selected ? data.site_surveys.filter((s) => s.deal_id === selected.id) : [];
  const selBoms = selected ? data.boms.filter((b) => b.deal_id === selected.id) : [];
  const selQuotes = selected ? data.quotations.filter((q) => q.deal_id === selected.id) : [];
  const selOrders = selected ? data.orders.filter((o) => o.deal_id === selected.id) : [];
  const selProjects = selected ? data.projects.filter((p) => p.deal_id === selected.id) : [];
  const selCalls = selected ? data.calls.filter((c) => c.deal_id === selected.id) : [];

  const journeyStepIdx = selected
    ? selProjects.length > 0
      ? 5
      : selected.stage === "Order Won" || selOrders.length > 0
      ? 4
      : selQuotes.length > 0 || ["Budgetary Quotation", "Firm Quotation", "Negotiation"].includes(selected.stage)
      ? 3
      : selBoms.length > 0 || selected.stage === "Design / BOM Preparation"
      ? 2
      : selSurveys.length > 0 || ["Site Survey", "Site Survey Completed"].includes(selected.stage)
      ? 1
      : 0
    : 0;

  return (
    <div className="space-y-4">
      <CrmPageHeader
        title="Deals Pipeline"
        subtitle="12-Stage Visual Kanban Board & Controlled Workflow Transitions"
        actions={
          <>
            <div className="flex rounded-lg border border-slate-300 bg-white p-0.5">
              <button type="button" onClick={() => setViewMode("kanban")} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${viewMode === "kanban" ? "bg-navy-900 text-white" : "text-slate-600"}`}>
                <Kanban className="h-3.5 w-3.5" />Kanban
              </button>
              <button type="button" onClick={() => setViewMode("table")} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${viewMode === "table" ? "bg-navy-900 text-white" : "text-slate-600"}`}>
                <List className="h-3.5 w-3.5" />List View
              </button>
            </div>
            {can("deals", "create") && (
              <button type="button" onClick={openNew} className="btn-primary text-xs">
                <Plus className="h-4 w-4" />New Deal
              </button>
            )}
          </>
        }
      />

      {viewMode === "kanban" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <input type="text" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Filter Kanban deals..." className="min-w-[240px] max-w-sm flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs" />
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
              <option value="ALL">All Project Types</option>
              {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
            </select>
          </div>
          <div className="flex gap-3.5 overflow-x-auto pb-4">
            {DEAL_STAGES.map((stage) => {
              const stageDeals = filtered.filter((d) => d.stage === stage);
              const val = stageDeals.reduce((s, d) => s + Number(d.deal_value || 0), 0);
              return (
                <div
                  key={stage}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const id = e.dataTransfer.getData("text/deal-id");
                    const deal = data.deals.find((x) => x.id === id);
                    if (deal && can("deals", "edit")) requestStageChange(deal, stage);
                  }}
                  className="flex max-h-[70vh] w-72 shrink-0 flex-col rounded-xl border border-slate-200 bg-slate-100/90"
                >
                  <div className="rounded-t-xl border-b border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-slate-900">{stage}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">{stageDeals.length}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-blue-700">{formatINRCompact(val)}</div>
                  </div>
                  <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
                    {stageDeals.map((deal) => (
                      <div
                        key={deal.id}
                        draggable={can("deals", "edit")}
                        onDragStart={(e) => e.dataTransfer.setData("text/deal-id", deal.id)}
                        onClick={() => setSelected(deal)}
                        className="cursor-pointer rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-blue-500 hover:shadow-md"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono font-bold text-blue-700">{deal.deal_code}</span>
                          <span className="font-semibold text-slate-600">{formatMW(deal.required_capacity_mw)}</span>
                        </div>
                        <div className="mt-1 line-clamp-2 text-xs font-bold text-slate-900">{deal.deal_name}</div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500">{accountName(deal.customer_id)}</div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                          <span className="font-bold text-emerald-700">{formatINRCompact(deal.deal_value)}</span>
                          <span className="max-w-[110px] truncate text-slate-400">{userName(deal.sales_executive)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <CrmDataTable
          rows={filtered}
          columns={columns}
          searchPlaceholder="Search Deal ID, deal name, customer..."
          searchFilter={(r, q) => r.deal_code.toLowerCase().includes(q) || r.deal_name.toLowerCase().includes(q) || accountName(r.customer_id).toLowerCase().includes(q)}
          onRowClick={(r) => { setSelected(r); setDrawerTab("journey"); }}
          exportTitle="SWELECT CRM - Deals"
          exportFilename="swelect-deals"
          canExport={can("deals", "export")}
          emptyTitle="No deals in pipeline"
          emptyDescription="Convert a qualified Lead or create a new Deal directly."
          emptyActions={can("deals", "create") && <button type="button" onClick={openNew} className="btn-primary text-xs"><Plus className="h-4 w-4" />New Deal</button>}
          filters={<select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"><option value="ALL">All Stages</option>{DEAL_STAGES.map((s) => <option key={s}>{s}</option>)}</select>}
        />
      )}

      <CrmModal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit Deal · ${editing.deal_code}` : "Create New Deal"} subtitle="Enter the core 5 deal fields — additional SAP & requirement notes are optional." size="xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <CrmField label="Deal Name" required><input required className={crmInputCls} value={form.deal_name || ""} onChange={(e) => setForm({ ...form, deal_name: e.target.value })} /></CrmField>
            <CrmField label="Account" required>
              <select required className={crmInputCls} value={form.customer_id || ""} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
                <option value="">Select Account...</option>
                {data.customers.map((a) => <option key={a.id} value={a.id}>{a.company_name}</option>)}
              </select>
            </CrmField>
            <CrmField label="Project Type" required>
              <select className={crmInputCls} value={form.project_type || "Rooftop"} onChange={(e) => setForm({ ...form, project_type: e.target.value, installation_type: e.target.value === "Ground Mount" ? "Ground Mount" : "Rooftop" })}>
                {SWELECT_PROJECT_TYPES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </CrmField>
            <CrmField label="Required Capacity (MW)" required><input type="number" step="0.01" min="0" required className={crmInputCls} value={form.required_capacity_mw ?? ""} onChange={(e) => setForm({ ...form, required_capacity_mw: Number(e.target.value) })} /></CrmField>
            <CrmField label="Deal Value (₹)" required><input type="number" min="0" required className={crmInputCls} value={form.deal_value ?? ""} onChange={(e) => setForm({ ...form, deal_value: Number(e.target.value) })} /></CrmField>
            <CrmField label="Sales Executive">
              <select className={crmInputCls} value={form.sales_executive || ""} onChange={(e) => setForm({ ...form, sales_executive: e.target.value })}>
                {data.employees.filter((u) => u.status === "Active").map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </CrmField>
          </div>
          <CrmSectionAccordion title="Additional Details (SAP Inquiry, Closing Date & Requirements)" defaultOpen={Boolean(editing)}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <CrmField label="SAP Inquiry Number"><input className={crmInputCls} value={form.sap_inquiry_number || ""} onChange={(e) => setForm({ ...form, sap_inquiry_number: e.target.value })} /></CrmField>
              <CrmField label="Expected Closing Date"><input type="date" className={crmInputCls} value={form.expected_closing_date || ""} onChange={(e) => setForm({ ...form, expected_closing_date: e.target.value })} /></CrmField>
              <CrmField label="Delay Reason (if any)"><input className={crmInputCls} value={form.delay_reason || ""} onChange={(e) => setForm({ ...form, delay_reason: e.target.value })} /></CrmField>
              <div className="sm:col-span-3">
                <CrmField label="Customer Requirements"><textarea rows={2} className={crmInputCls} value={form.customer_requirements || ""} onChange={(e) => setForm({ ...form, customer_requirements: e.target.value })} /></CrmField>
              </div>
            </div>
          </CrmSectionAccordion>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg bg-slate-100 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? "Saving..." : "Save Deal"}</button>
          </div>
        </form>
      </CrmModal>

      <CrmModal open={Boolean(transitionModal)} onClose={() => setTransitionModal(null)} title={`Reason Required — ${transitionModal?.toStage}`} size="md">
        {transitionModal && (
          <form onSubmit={(e) => { e.preventDefault(); executeStageChange(transitionModal.deal, transitionModal.toStage, reasonInput); }} className="space-y-4">
            <CrmField label="Reason" required><textarea required rows={3} className={crmInputCls} value={reasonInput} onChange={(e) => setReasonInput(e.target.value)} /></CrmField>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTransitionModal(null)} className="rounded-lg bg-slate-100 px-4 py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-danger text-xs">Confirm Stage Update</button>
            </div>
          </form>
        )}
      </CrmModal>

      <CrmSlideOver open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `${selected.deal_code} · ${selected.deal_name}` : ""} subtitle={selected ? `${accountName(selected.customer_id)} · ${formatMW(selected.required_capacity_mw)} · ${formatINRCompact(selected.deal_value)}` : ""}>
        {selected && (
          <>
            {/* Guided Solar EPC Journey Stepper */}
            <div className="rounded-xl border border-blue-200 bg-gradient-to-br from-slate-50 to-blue-50/40 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-navy-900">Guided EPC Lifecycle</span>
                <div className="flex items-center gap-2">
                  <CrmBadge status={selected.stage} />
                  {can("deals", "edit") && (
                    <select value={selected.stage} onChange={(e) => requestStageChange(selected, e.target.value as DealStage)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold">
                      <option value={selected.stage}>{selected.stage} (Current)</option>
                      {(user?.role_code === "SUPER_ADMIN" ? DEAL_STAGES.filter((s) => s !== selected.stage) : DEAL_TRANSITIONS[selected.stage] || []).map((st) => <option key={st} value={st}>→ {st}</option>)}
                    </select>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-6 gap-1.5 text-center text-[10px] font-semibold">
                {["Enquiry", "Survey", "BOM", "Quotation", "Order Won", "Project"].map((stepLabel, idx) => {
                  const done = idx < journeyStepIdx;
                  const cur = idx === journeyStepIdx;
                  return (
                    <div key={stepLabel} className={`rounded-lg border px-1.5 py-2 ${done ? "border-emerald-200 bg-emerald-50 text-emerald-800" : cur ? "border-blue-400 bg-blue-600 text-white shadow-sm" : "border-slate-200 bg-white text-slate-400"}`}>
                      <div className="flex justify-center">{done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span>{idx + 1}</span>}</div>
                      <div className="mt-1 truncate">{stepLabel}</div>
                    </div>
                  );
                })}
              </div>

              {/* Single Smart Recommended Next Action */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-blue-200/60 pt-3">
                <span className="text-xs text-slate-600">
                  {selSurveys.length === 0 ? "Next: Request a Site Survey (auto-fills site & customer)." : selBoms.length === 0 ? "Next: Assign Design & BOM preparation." : selQuotes.length === 0 ? "Next: Generate Budgetary or Firm Quotation." : selOrders.length === 0 ? "Next: Record Customer PO & mark Order Won." : selProjects.length === 0 ? "Next: Launch Project Execution & Milestones." : "Deal is active in Project Execution."}
                </span>
                {selSurveys.length === 0 && can("site_surveys", "create") ? (
                  <button type="button" onClick={() => raiseSurveyFromDeal(selected)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#f5a524] px-3 py-1.5 text-xs font-bold text-[#061229] hover:bg-[#fbbf4a]">
                    <Compass className="h-3.5 w-3.5" /> Raise Site Survey <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : selBoms.length === 0 && can("boms", "create") ? (
                  <button type="button" onClick={() => navigateWithFilter("/boms", { deal_id: selected.id })} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">
                    <ClipboardCheck className="h-3.5 w-3.5" /> Create BOM <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : selQuotes.length === 0 && can("quotations", "create") ? (
                  <button type="button" onClick={() => navigateWithFilter("/quotations", { deal_id: selected.id })} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">
                    <FileSpreadsheet className="h-3.5 w-3.5" /> Create Quotation <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : selOrders.length === 0 && can("orders", "create") ? (
                  <button type="button" onClick={() => navigateWithFilter("/orders", { deal_id: selected.id })} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                    <ShoppingBag className="h-3.5 w-3.5" /> Record Order Won <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : selProjects.length === 0 && can("projects", "create") ? (
                  <button type="button" onClick={() => navigateWithFilter("/projects", { deal_id: selected.id })} className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">
                    <FolderKanban className="h-3.5 w-3.5" /> Launch Project <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>

            {/* 360 Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
              {([
                { id: "journey", label: "Overview" },
                { id: "eng", label: `Surveys & BOMs (${selSurveys.length + selBoms.length})` },
                { id: "commercial", label: `Quotes & Orders (${selQuotes.length + selOrders.length})` },
                { id: "history", label: `History & Docs (${selHistory.length})` },
              ] as const).map((t) => (
                <button key={t.id} type="button" onClick={() => setDrawerTab(t.id)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${drawerTab === t.id ? "bg-navy-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                  {t.label}
                </button>
              ))}
            </div>

            {drawerTab === "journey" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                  <div><span className="text-slate-400">Sales Executive:</span> <strong>{userName(selected.sales_executive)}</strong></div>
                  <div><span className="text-slate-400">SAP Inquiry:</span> <strong>{selected.sap_inquiry_number || "Not Synced"}</strong></div>
                  <div><span className="text-slate-400">Enquiry Date:</span> <strong>{formatDate(selected.enquiry_received_date)}</strong></div>
                  <div><span className="text-slate-400">Expected Close:</span> <strong>{formatDate(selected.expected_closing_date)}</strong></div>
                  {selected.customer_requirements && <div className="col-span-2"><span className="text-slate-400">Requirements:</span> {selected.customer_requirements}</div>}
                  {(selected.hold_or_drop_reason || selected.lost_reason) && <div className="col-span-2 text-red-700"><strong>Reason:</strong> {selected.hold_or_drop_reason || selected.lost_reason}</div>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {can("site_surveys", "create") && <button type="button" onClick={() => raiseSurveyFromDeal(selected)} className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"><Compass className="h-3.5 w-3.5" />Raise Site Survey</button>}
                  {can("boms", "create") && <button type="button" onClick={() => navigateWithFilter("/boms", { deal_id: selected.id })} className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800"><ClipboardCheck className="h-3.5 w-3.5" />Manage BOM</button>}
                  {can("quotations", "create") && <button type="button" onClick={() => navigateWithFilter("/quotations", { deal_id: selected.id })} className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800"><FileSpreadsheet className="h-3.5 w-3.5" />Quotations</button>}
                  {can("orders", "create") && <button type="button" onClick={() => navigateWithFilter("/orders", { deal_id: selected.id })} className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800"><ShoppingBag className="h-3.5 w-3.5" />Record Order</button>}
                </div>
              </div>
            )}

            {drawerTab === "eng" && (
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-700">Site Surveys ({selSurveys.length})</h4>
                  {selSurveys.length === 0 ? <p className="text-xs text-slate-400">No site surveys yet.</p> : selSurveys.map((s) => (
                    <div key={s.id} onClick={() => navigateWithFilter("/site-surveys")} className="mb-2 flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 text-xs hover:bg-blue-50/40">
                      <div><span className="font-mono font-bold text-blue-700">{s.survey_code}</span> · {s.site_location}</div>
                      <CrmBadge status={s.status} />
                    </div>
                  ))}
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-700">Design &amp; BOM ({selBoms.length})</h4>
                  {selBoms.length === 0 ? <p className="text-xs text-slate-400">No BOM requests yet.</p> : selBoms.map((b) => (
                    <div key={b.id} onClick={() => navigateWithFilter("/boms")} className="mb-2 flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 text-xs hover:bg-blue-50/40">
                      <div><span className="font-mono font-bold text-blue-700">{b.bom_code}</span> · Rev {b.current_revision} · {formatMW(b.project_capacity_mw)}</div>
                      <CrmBadge status={b.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === "commercial" && (
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-700">Quotations ({selQuotes.length})</h4>
                  {selQuotes.length === 0 ? <p className="text-xs text-slate-400">No quotations created yet.</p> : selQuotes.map((q) => (
                    <div key={q.id} onClick={() => navigateWithFilter("/quotations")} className="mb-2 flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 text-xs hover:bg-blue-50/40">
                      <div><span className="font-mono font-bold text-blue-700">{q.quotation_number}</span> · {q.quotation_type} · {formatINRCompact(q.total_quotation_value)}</div>
                      <CrmBadge status={q.approval_status} />
                    </div>
                  ))}
                </div>
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase text-slate-700">Orders ({selOrders.length})</h4>
                  {selOrders.length === 0 ? <p className="text-xs text-slate-400">No orders recorded yet.</p> : selOrders.map((o) => (
                    <div key={o.id} onClick={() => navigateWithFilter("/orders")} className="mb-2 flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 p-3 text-xs hover:bg-blue-50/40">
                      <div><span className="font-mono font-bold text-blue-700">{o.order_code}</span> · PO: {o.po_number || "Pending"} · {formatINRCompact(o.order_value)}</div>
                      <CrmBadge status={o.status} />
                    </div>
                  ))}
                </div>
                <div>
                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase text-slate-700"><PhoneCall className="h-3.5 w-3.5" />Communications ({selCalls.length})</h4>
                  {selCalls.length === 0 ? <p className="text-xs text-slate-400">No calls linked to this deal.</p> : selCalls.map((c) => (
                    <div key={c.id} className="mb-2 rounded-lg border border-slate-200 p-3 text-xs">
                      <div className="flex justify-between font-semibold"><span>{c.purpose_of_call}</span><CrmBadge status={c.call_outcome} /></div>
                      <div className="mt-1 text-slate-500">{c.remarks || "—"}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {drawerTab === "history" && (
              <div className="space-y-4">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Stage History ({selHistory.length})</h4>
                  {selHistory.map((h) => (
                    <div key={h.id} className="mb-1.5 flex justify-between rounded-lg border border-slate-200 p-2.5 text-xs">
                      <div><span className="font-semibold">{h.from_stage || "Created"} → {h.to_stage}</span>{h.reason && <div className="text-slate-500">{h.reason}</div>}</div>
                      <span className="text-[11px] text-slate-400">{formatDateTime(h.changed_at)}</span>
                    </div>
                  ))}
                </div>
                <CrmAttachmentManager module="deals" recordId={selected.id} />
              </div>
            )}
          </>
        )}
      </CrmSlideOver>
    </div>
  );
}
