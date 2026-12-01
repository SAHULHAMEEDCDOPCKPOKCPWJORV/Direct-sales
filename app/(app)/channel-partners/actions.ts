"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { PARTNER_STATUSES, PARTNER_TYPES } from "@/lib/constants";

export type PState = { message?: string; errors?: Record<string, string>; values?: Record<string, string> };

export async function createPartner(_p: PState, fd: FormData): Promise<PState> {
  const session = await requireSession();
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const values = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const data = {
    company_name: g("company_name"), partner_name: g("partner_name"), contact_person: g("contact_person") || null,
    phone: g("phone") || null, email: g("email").toLowerCase() || null, address: g("address") || null, pin_code: g("pin_code") || null,
    partner_type: g("partner_type") || null, territory: g("territory") || null, assigned_manager_id: g("assigned_manager_id") || null,
    commission_agreement: g("commission_agreement") || null, registration_date: g("registration_date") || new Date().toISOString().slice(0, 10),
    partner_status: g("partner_status") || "Active", created_by: session.email,
  };
  const errors: Record<string, string> = {};
  if (!data.company_name) errors.company_name = "Company name is required.";
  if (!data.partner_name) errors.partner_name = "Partner name is required.";
  if (!data.phone) errors.phone = "Phone number is required.";
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = "Enter a valid email.";
  if (data.pin_code && !/^[1-9][0-9]{5}$/.test(data.pin_code)) errors.pin_code = "PIN code must be 6 digits.";
  if (data.partner_type && !(PARTNER_TYPES as readonly string[]).includes(data.partner_type)) errors.partner_type = "Invalid type.";
  if (!(PARTNER_STATUSES as readonly string[]).includes(data.partner_status)) errors.partner_status = "Invalid status.";
  if (Object.keys(errors).length) return { errors, values, message: "Please correct the highlighted fields." };
  const { data: row, error } = await db().from("channel_partners").insert(data).select("partner_code").single();
  if (error) return { message: error.message, values };
  revalidatePath("/channel-partners");
  redirect(`/channel-partners?toast=${encodeURIComponent(`Partner ${row.partner_code} registered.`)}`);
}
