"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { COMPANY_TYPES, CUSTOMER_CATEGORIES } from "@/lib/constants";
import { isUuid } from "@/lib/validation";

export type CustState = { message?: string; errors?: Record<string, string> };

export async function updateCustomer(id: string, _p: CustState, fd: FormData): Promise<CustState> {
  const session = await requireSession();
  if (!isUuid(id)) return { message: "Invalid customer." };
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const data = {
    company_name: g("company_name"), contact_person: g("contact_person") || null, contact_number: g("contact_number") || null,
    email: g("email").toLowerCase() || null, billing_address: g("billing_address") || null, billing_pin_code: g("billing_pin_code") || null,
    site_address: g("site_address") || null, site_pin_code: g("site_pin_code") || null, state: g("state") || null, district: g("district") || null,
    company_type: g("company_type") || null, customer_category: g("customer_category") || "New",
    assigned_sales_employee_id: g("assigned_sales_employee_id") || null,
  };
  const errors: Record<string, string> = {};
  if (!data.company_name) errors.company_name = "Company name is required.";
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) errors.email = "Enter a valid email.";
  for (const k of ["billing_pin_code", "site_pin_code"] as const) if (data[k] && !/^[1-9][0-9]{5}$/.test(data[k]!)) errors[k] = "PIN code must be 6 digits.";
  if (data.company_type && !(COMPANY_TYPES as readonly string[]).includes(data.company_type)) errors.company_type = "Invalid company type.";
  if (!(CUSTOMER_CATEGORIES as readonly string[]).includes(data.customer_category)) errors.customer_category = "Invalid category.";
  if (Object.keys(errors).length) return { errors, message: "Please correct the highlighted fields." };

  const { error } = await db().from("customers").update(data).eq("id", id);
  if (error) {
    if (error.code === "23505") return { message: "Another customer with the same company name and billing PIN code already exists." };
    return { message: error.message };
  }
  await db().from("activity_log").insert({ customer_id: id, activity_type: "Customer Updated", description: "Customer details edited", created_by: session.email });
  revalidatePath("/customers");
  redirect(`/customers/${id}?toast=${encodeURIComponent("Customer updated.")}`);
}
