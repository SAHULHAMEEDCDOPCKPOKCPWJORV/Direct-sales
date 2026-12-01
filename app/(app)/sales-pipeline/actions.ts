"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { OPPORTUNITY_CLASSES } from "@/lib/constants";
import { isUuid } from "@/lib/validation";

export async function approveOpportunity(id: string, kind: "EPC" | "IPP", value: string) {
  const session = await requireSession();
  if (!isUuid(id) || !["EPC", "IPP"].includes(kind)) return { ok: false, message: "Invalid request." };
  const est = value ? Number(value) : null;
  if (est != null && (!Number.isFinite(est) || est < 0)) return { ok: false, message: "Enter a valid project value." };
  // Only converted opportunities can be approved as projects.
  const { data, error } = await db().from("opportunities")
    .update({ classification: kind === "EPC" ? OPPORTUNITY_CLASSES.EPC : OPPORTUNITY_CLASSES.IPP, approved_by: session.email, approved_at: new Date().toISOString(), ...(est != null ? { estimated_value: est } : {}) })
    .eq("id", id).eq("classification", OPPORTUNITY_CLASSES.CONVERTED).select("lead_id,customer_id,opportunity_code");
  if (error) return { ok: false, message: error.message };
  if (!data?.length) return { ok: false, message: "Only converted opportunities awaiting approval can be approved." };
  await db().from("activity_log").insert({ lead_id: data[0].lead_id, customer_id: data[0].customer_id, activity_type: "Project Approved",
    description: `${data[0].opportunity_code} approved as ${kind === "EPC" ? "Solar EPC" : "IPP"} project`, created_by: session.email });
  revalidatePath("/sales-pipeline"); revalidatePath("/projects/epc"); revalidatePath("/projects/ipp"); revalidatePath("/dashboard");
  return { ok: true, message: `Approved as ${kind === "EPC" ? "Solar EPC" : "IPP"} project.` };
}
