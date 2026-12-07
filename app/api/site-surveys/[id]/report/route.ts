import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { addAuditLog, addNotification, addWorkflowLog } from "@/lib/swelect-store";
import { previewAddAuditLog, previewAddNotification, previewAddWorkflowLog } from "@/lib/local-preview-handlers";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";
import type { CrmSurveyReport } from "@/lib/swelect-types";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("site_surveys", "edit");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const { id: surveyId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();

    if (isLocalPreview()) {
      const store = readPreviewStore();
      const survey = store.site_surveys.find((s) => s.id === surveyId && !s.deleted_at);
      if (!survey) throw new Error("Site Survey not found.");
      const report: CrmSurveyReport = {
        id: randomUUID(),
        site_survey_id: surveyId,
        deal_id: survey.deal_id,
        ssr_document_name: body.ssr_document_name || undefined,
        assessed_capacity_mw: Number(body.assessed_capacity_mw || 0),
        roof_or_land_condition: body.roof_or_land_condition || undefined,
        shading_analysis: body.shading_analysis || undefined,
        evacuation_voltage: body.evacuation_voltage || undefined,
        technical_remarks: body.technical_remarks || undefined,
        approval_status: "Pending Vetting",
        submitted_by: auth.user.full_name,
        created_at: now,
        updated_at: now,
      };
      store.survey_reports.unshift(report);
      survey.status = "Report Submitted";
      survey.actual_survey_date = String(body.actual_survey_date || now.slice(0, 10));
      survey.updated_at = now;
      previewAddNotification(store, { target_role: "DESIGN_HOD", title: "SSR Submitted", message: `SSR submitted for ${survey.survey_code}.`, event_type: "SURVEY_REPORT_SUBMITTED", related_module: "site_surveys", related_id: survey.id });
      previewAddAuditLog(store, { user: auth.user, module: "site_surveys", record_id: survey.id, action: "CREATE", summary: `Submitted SSR for ${survey.survey_code}` });
      writePreviewStore(store);
      return NextResponse.json({ report, survey }, { status: 201 });
    }
    const client = db();

    const { data: survey } = await client
      .from("site_surveys")
      .select("*")
      .eq("id", surveyId)
      .is("deleted_at", null)
      .single();
    if (!survey) throw new Error("Site Survey not found.");

    const { data: report, error } = await client
      .from("survey_reports")
      .insert({
        site_survey_id: surveyId,
        deal_id: survey.deal_id,
        ssr_document_name: body.ssr_document_name || null,
        assessed_capacity_mw: Number(body.assessed_capacity_mw || 0),
        roof_or_land_condition: body.roof_or_land_condition || null,
        shading_analysis: body.shading_analysis || null,
        evacuation_voltage: body.evacuation_voltage || null,
        technical_remarks: body.technical_remarks || null,
        approval_status: "Pending Vetting",
        submitted_by: auth.user.full_name,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const { data: updatedSurvey } = await client
      .from("site_surveys")
      .update({
        status: "Report Submitted",
        actual_survey_date: body.actual_survey_date || now.slice(0, 10),
      })
      .eq("id", surveyId)
      .select("*")
      .single();

    await addNotification({
      target_role: "DESIGN_HOD",
      title: "SSR Report Submitted for Vetting",
      message: `SSR submitted for ${survey.survey_code} (${report.assessed_capacity_mw} MW).`,
      event_type: "SURVEY_REPORT_SUBMITTED",
      related_module: "site_surveys",
      related_id: survey.id,
    });
    await addAuditLog({
      user: auth.user,
      module: "site_surveys",
      record_id: survey.id,
      action: "CREATE",
      summary: `Submitted SSR for ${survey.survey_code}`,
    });

    return NextResponse.json({ report, survey: updatedSurvey }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("site_surveys", "approve");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const { id: surveyId } = await context.params;
    const body = await req.json();
    const now = new Date().toISOString();
    const action = String(body.approval_status || "Approved") as "Vetted" | "Approved" | "Rejected";

    if (isLocalPreview()) {
      const store = readPreviewStore();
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
        }
        previewAddWorkflowLog(store, { rule_name: "SSR Approved → Notify Sales & Design", trigger_event: `SSR approved for ${survey.survey_code}`, module: "site_surveys", record_id: survey.id, action_taken: "Advanced Deal to Site Survey Completed", actor_id: auth.user.id });
      } else if (action === "Vetted") {
        survey.status = "Vetted";
      } else {
        survey.status = "In Progress";
      }
      report.updated_at = now;
      survey.updated_at = now;
      writePreviewStore(store);
      return NextResponse.json({ report, survey });
    }
    const client = db();

    const { data: survey } = await client
      .from("site_surveys")
      .select("*")
      .eq("id", surveyId)
      .is("deleted_at", null)
      .single();
    if (!survey) throw new Error("Site Survey not found.");

    const { data: report, error: rErr } = await client
      .from("survey_reports")
      .update({
        approval_status: action,
        vetted_by: auth.user.full_name,
        vetted_at: now,
        vetting_notes: body.vetting_notes || null,
        approved_by: action === "Approved" ? auth.user.full_name : null,
        approved_at: action === "Approved" ? now : null,
      })
      .eq("id", body.report_id)
      .select("*")
      .single();
    if (rErr) throw new Error(rErr.message);

    const nextSurveyStatus = action === "Rejected" ? "In Progress" : action;
    const { data: updatedSurvey } = await client
      .from("site_surveys")
      .update({ status: nextSurveyStatus })
      .eq("id", surveyId)
      .select("*")
      .single();

    if (action === "Approved") {
      const { data: deal } = await client
        .from("deals")
        .select("*")
        .eq("id", survey.deal_id)
        .maybeSingle();

      if (deal && deal.stage === "Site Survey") {
        await client
          .from("deals")
          .update({ stage: "Site Survey Completed", stage_updated_at: now })
          .eq("id", deal.id);
        await client.from("deal_stage_history").insert({
          deal_id: deal.id,
          from_stage: "Site Survey",
          to_stage: "Site Survey Completed",
          reason: `SSR for ${survey.survey_code} approved`,
          changed_by: auth.user.full_name,
        });
      }

      await addNotification({
        target_role: "SALES_EXECUTIVE",
        user_id: deal?.sales_executive || null,
        title: "SSR Approved",
        message: `${survey.survey_code} approved; Deal advanced to Site Survey Completed.`,
        event_type: "SURVEY_APPROVED",
        related_module: "site_surveys",
        related_id: survey.id,
      });
      await addNotification({
        target_role: "DESIGN_HOD",
        title: "SSR Approved — Ready for Design & BOM",
        message: `${survey.survey_code} approved (${report.assessed_capacity_mw} MW).`,
        event_type: "SURVEY_APPROVED",
        related_module: "boms",
        related_id: survey.deal_id,
      });
      await addWorkflowLog({
        rule_name: "SSR Approved → Notify Sales & Design",
        trigger_event: `SSR for ${survey.survey_code} approved`,
        module: "site_surveys",
        record_id: survey.id,
        action_taken: "Notified Sales & Design teams and advanced Deal to Site Survey Completed",
        actor_id: auth.user.id,
      });
    }

    await addAuditLog({
      user: auth.user,
      module: "site_surveys",
      record_id: survey.id,
      action: "APPROVE",
      summary: `SSR ${action} for ${survey.survey_code}`,
    });

    return NextResponse.json({ report, survey: updatedSurvey });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
