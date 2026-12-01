import { CAPACITY_UNITS, COMPANY_TYPES, LEAD_SOURCES, LEAD_STATUSES, PROJECT_TYPES } from "./constants";

export type LeadInput = {
  company_name: string; contact_person: string; contact_number: string; email: string;
  company_address: string; pin_code: string; company_type: string; lead_source: string;
  project_type: string; proposed_capacity: number | null; capacity_unit: string;
  state: string | null; district: string | null; lead_status: string;
  handling_incharge_id: string | null; channel_partner_id: string | null; remarks: string | null;
};
export type FieldErrors = Partial<Record<keyof LeadInput, string>>;

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseLead(fd: FormData): { data: LeadInput; errors: FieldErrors } {
  const capRaw = s(fd, "proposed_capacity");
  const data: LeadInput = {
    company_name: s(fd, "company_name"),
    contact_person: s(fd, "contact_person"),
    contact_number: s(fd, "contact_number"),
    email: s(fd, "email").toLowerCase(),
    company_address: s(fd, "company_address"),
    pin_code: s(fd, "pin_code"),
    company_type: s(fd, "company_type"),
    lead_source: s(fd, "lead_source"),
    project_type: s(fd, "project_type"),
    proposed_capacity: capRaw === "" ? null : Number(capRaw),
    capacity_unit: s(fd, "capacity_unit") || "kWp",
    state: s(fd, "state") || null,
    district: s(fd, "district") || null,
    lead_status: s(fd, "lead_status") || "New",
    handling_incharge_id: s(fd, "handling_incharge_id") || null,
    channel_partner_id: s(fd, "channel_partner_id") || null,
    remarks: s(fd, "remarks") || null,
  };
  return { data, errors: validateLead(data) };
}

export function validateLead(d: LeadInput): FieldErrors {
  const e: FieldErrors = {};
  if (!d.company_name) e.company_name = "Company name is required.";
  if (!d.contact_person) e.contact_person = "Contact person is required.";
  if (!d.contact_number) e.contact_number = "Contact number is required.";
  else if (!/^[0-9+\-\s()]{7,20}$/.test(d.contact_number) || d.contact_number.replace(/\D/g, "").length < 7)
    e.contact_number = "Enter a valid phone number.";
  if (!d.email) e.email = "Email is required.";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) e.email = "Enter a valid email address.";
  if (!d.company_address) e.company_address = "Company address is required.";
  if (!d.pin_code) e.pin_code = "PIN code is required.";
  else if (!/^[1-9][0-9]{5}$/.test(d.pin_code)) e.pin_code = "PIN code must be 6 digits.";
  if (!(COMPANY_TYPES as readonly string[]).includes(d.company_type)) e.company_type = "Select a company type.";
  if (!(LEAD_SOURCES as readonly string[]).includes(d.lead_source)) e.lead_source = "Select a lead source.";
  if (!(PROJECT_TYPES as readonly string[]).includes(d.project_type)) e.project_type = "Select a project type.";
  if (!(LEAD_STATUSES as readonly string[]).includes(d.lead_status)) e.lead_status = "Select a lead status.";
  if (!(CAPACITY_UNITS as readonly string[]).includes(d.capacity_unit)) e.capacity_unit = "Select kWp or MWp.";
  if (d.proposed_capacity != null && (!Number.isFinite(d.proposed_capacity) || d.proposed_capacity < 0))
    e.proposed_capacity = "Capacity must be a positive number.";
  if (d.handling_incharge_id && !UUID.test(d.handling_incharge_id)) e.handling_incharge_id = "Select a valid employee.";
  if (d.channel_partner_id && !UUID.test(d.channel_partner_id)) d.channel_partner_id = null;
  return e;
}

export const isUuid = (v: string) => UUID.test(v);
