import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import {
  addAuditLog,
  addNotification,
  addWorkflowLog,
  readDemoStore,
  writeDemoStore,
} from "@/lib/swelect-store";
import type { CrmSurveyReport } from "@/lib/swelect-types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("site_surveys", "edit");
  if (auth.error) return auth.error;

  try {
    const { id: surveyId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();

    if (isSupabaseConfigured()) {
      const client = db();
      const { data: survey } = await client.from("site_surveys").select("*").eq("id", surveyId).single();
      if (!survey) throw new Error("Site Survey not found.");
      const { data: report, error } = await client
        .from("survey_reports")
        .insert({
          site_survey_id: surveyId,
          deal_id: survey.deal_id,
          ssr_document_name: body.ssr_document_name,
          assessed_capacity_mw: Number(body.assessed_capacity_mw || 0),
          roof_or_land_condition: body.roof_or_land_condition,
          shading_analysis: body.shading_analysis,
          evacuation_voltage: body.evacuation_voltage,
          technical_remarks: body.technical_remarks,
          approval_status: "Pending Vetting",
          submitted_by: auth.user.full_name,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await client
        .from("site_surveys")
        .update({ status: "Report Submitted", actual_survey_date: body.actual_survey_date || now.slice(0, 10) })
        .eq("id", surveyId);
      return NextResponse.json({ report }, { status: 201 });
    }

    const store = readDemoStore();
    const survey = store.site_surveys.find((s) => s.id === surveyId && !s.deleted_at);
    if (!survey) throw new Error("Site Survey not found.");
    const report: CrmSurveyReport = {
      id: randomUUID(),
      site_survey_id: surveyId,
      deal_id: survey.deal_id,
      ssr_document_name: body.ssr_document_name ? String(body.ssr_document_name) : undefined,
      assessed_capacity_mw: Number(body.assessed_capacity_mw || 0),
      roof_or_land_condition: body.roof_or_land_condition ? String(body.roof_or_land_condition) : undefined,
      shading_analysis: body.shading_analysis ? String(body.shading_analysis) : undefined,
      evacuation_voltage: body.evacuation_voltage ? String(body.evacuation_voltage) : undefined,
      technical_remarks: body.technical_remarks ? String(body.technical_remarks) : undefined,
      approval_status: "Pending Vetting",
      submitted_by: auth.user.full_name,
      created_at: now,
      updated_at: now,
    };
    store.survey_reports.unshift(report);
    survey.status = "Report Submitted";
    survey.actual_survey_date = String(body.actual_survey_date || now.slice(0, 10));
    survey.updated_at = now;
    await addNotification(store, {
      target_role: "DESIGN_HOD",
      title: "SSR Report Submitted for Vetting",
      message: `SSR submitted for ${survey.survey_code} (${report.assessed_capacity_mw} MW).`,
      event_type: "SURVEY_REPORT_SUBMITTED",
      related_module: "site_surveys",
      related_id: survey.id,
    });
    await addAuditLog(store, { user: auth.user, module: "site_surveys", record_id: survey.id, action: "CREATE", summary: `Submitted SSR for ${survey.survey_code}` });
    writeDemoStore(store);
    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("site_surveys", "approve");
  if (auth.error) return auth.error;

  try {
    const { id: surveyId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();
    const action = String(body.approval_status || "Approved") as "Vetted" | "Approved" | "Rejected";

    if (isSupabaseConfigured()) {
      const client = db();
      const { data: report } = await client
        .from("survey_reports")
        .update({
          approval_status: action,
          vetted_by: auth.user.full_name,
          vetted_at: now,
          vetting_notes: body.vetting_notes,
          approved_by: action === "Approved" ? auth.user.full_name : null,
          approved_at: action === "Approved" ? now : null,
        })
        .eq("id", body.report_id)
        .select("*")
        .single();
      await client
        .from("site_surveys")
        .update({ status: action === "Rejected" ? "In Progress" : action })
        .eq("id", surveyId);
      return NextResponse.json({ report });
    }

    const store = readDemoStore();
    const survey = store.site_surveys.find((s) => s.id === surveyId && !s.deleted_at);
    const report = store.survey_reports.find((r) => r.id === body.report_id);
    if (!survey || !report) throw new Error("Survey or SSR not found.");
    report.approval_status = action;
    report.vetted_by = auth.user.full_name;
    report.vetted_at = now;
    if (action === "Approved") {
      report.approved_by = auth.user.full_name;
      report.approved_at = now;
      survey.status = "Approved";
      const deal = store.deals.find((d) => d.id === survey.deal_id);
      if (deal && deal.stage === "Site Survey") {
        deal.stage = "Site Survey Completed";
        deal.stage_updated_at = now;
        deal.updated_at = now;
      }
      await addNotification(store, {
        target_role: "SALES_EXECUTIVE",
        user_id: deal?.sales_executive || null,
        title: "SSR Approved",
        message: `${survey.survey_code} approved; Deal advanced to Site Survey Completed.`,
        event_type: "SURVEY_APPROVED",
        related_module: "site_surveys",
        related_id: survey.id,
      });
      await addWorkflowLog(store, {
        rule_name: "SSR Approved → Notify Sales & Design",
        trigger_event: `SSR for ${survey.survey_code} approved`,
        module: "site_surveys",
        record_id: survey.id,
        action_taken: "Notified Sales & Design teams and advanced Deal",
        actor_id: auth.user.id,
      });
    } else if (action === "Vetted") {
      survey.status = "Vetted";
    } else {
      survey.status = "In Progress";
    }
    report.updated_at = now;
    survey.updated_at = now;
    writeDemoStore(store);
    return NextResponse.json({ report, survey });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
