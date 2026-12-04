import type { ModuleName, PermissionAction, RoleCode, RoleRecord } from "./swelect-types";

export const ROLES: RoleRecord[] = [
  { id: "role-super-admin", code: "SUPER_ADMIN", name: "Super Admin", description: "Full application access, user & role management, system configuration" },
  { id: "role-md", code: "MANAGING_DIRECTOR", name: "Managing Director", description: "All management dashboards, company-wide reports, deals, projects & financials" },
  { id: "role-sales-head", code: "SALES_HEAD", name: "Sales Head / HOD", description: "Manage sales operations, allocate leads/deals, review team & approve sales actions" },
  { id: "role-sales-mgr", code: "SALES_MANAGER", name: "Sales Manager", description: "Manage regional pipeline, leads, quotations & team follow-ups" },
  { id: "role-sales-exec", code: "SALES_EXECUTIVE", name: "Sales Executive", description: "Manage assigned leads, calls, follow-ups, deals, survey requests & quotations" },
  { id: "role-asst-mgr", code: "ASSISTANT_MANAGER", name: "Assistant Manager", description: "Support lead qualification, quotations, customer follow-ups & deal coordination" },
  { id: "role-design-eng", code: "DESIGN_ENGINEER", name: "Design Engineer", description: "View assigned BOM requests, update BOM status, upload documents & revisions" },
  { id: "role-design-hod", code: "DESIGN_HOD", name: "Design HOD", description: "Allocate BOM requests, review/approve engineering designs & revisions" },
  { id: "role-survey-eng", code: "SITE_SURVEY_ENGINEER", name: "Site Survey Engineer", description: "Manage survey requests, schedules, engineer allocation & SSR reports" },
  { id: "role-projects", code: "PROJECTS_TEAM", name: "Projects Team", description: "Create and manage EPC/IPP/Substation projects & milestones" },
  { id: "role-finance", code: "FINANCE_TEAM", name: "Finance Team", description: "Manage invoices, collections, GST, SAP billing & financial reports" },
  { id: "role-accounts", code: "ACCOUNTS_TEAM", name: "Accounts Team", description: "Record customer payments, track receivables & manage invoice status" },
  { id: "role-viewer", code: "MANAGEMENT_VIEWER", name: "Management Viewer", description: "Read-only access to dashboards, analytics and reports" },
];

type RoleMatrix = Record<RoleCode, Partial<Record<ModuleName, PermissionAction[]>>>;

const ALL_MODULES: ModuleName[] = [
  "dashboard", "leads", "accounts", "contacts", "channel_partners", "calls", "deals",
  "site_surveys", "boms", "quotations", "orders", "projects", "milestones",
  "invoices", "collections", "reports", "notifications", "users", "settings",
];

const FULL: PermissionAction[] = ["view", "create", "edit", "delete", "approve", "export"];
const READ_EXPORT: PermissionAction[] = ["view", "export"];
const CRUD_NO_DEL: PermissionAction[] = ["view", "create", "edit", "export"];

export const ROLE_PERMISSIONS: RoleMatrix = {
  SUPER_ADMIN: Object.fromEntries(ALL_MODULES.map((m) => [m, FULL])),
  MANAGING_DIRECTOR: {
    dashboard: READ_EXPORT,
    leads: READ_EXPORT,
    accounts: READ_EXPORT,
    contacts: READ_EXPORT,
    channel_partners: READ_EXPORT,
    calls: READ_EXPORT,
    deals: ["view", "approve", "export"],
    site_surveys: READ_EXPORT,
    boms: READ_EXPORT,
    quotations: ["view", "approve", "export"],
    orders: ["view", "approve", "export"],
    projects: ["view", "create", "edit", "approve", "export"],
    milestones: READ_EXPORT,
    invoices: ["view", "approve", "export"],
    collections: READ_EXPORT,
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
    users: ["view"],
    settings: ["view"],
  },
  SALES_HEAD: {
    dashboard: READ_EXPORT,
    leads: FULL,
    accounts: FULL,
    contacts: FULL,
    channel_partners: FULL,
    calls: FULL,
    deals: FULL,
    site_surveys: ["view", "create", "edit", "approve", "export"],
    boms: ["view", "create", "export"],
    quotations: FULL,
    orders: ["view", "create", "edit", "approve", "export"],
    projects: ["view", "create", "export"],
    milestones: READ_EXPORT,
    invoices: READ_EXPORT,
    collections: READ_EXPORT,
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
    users: ["view", "create", "edit"],
    settings: ["view"],
  },
  SALES_MANAGER: {
    dashboard: READ_EXPORT,
    leads: ["view", "create", "edit", "approve", "export"],
    accounts: CRUD_NO_DEL,
    contacts: CRUD_NO_DEL,
    channel_partners: CRUD_NO_DEL,
    calls: CRUD_NO_DEL,
    deals: ["view", "create", "edit", "approve", "export"],
    site_surveys: ["view", "create", "edit", "export"],
    boms: ["view", "create", "export"],
    quotations: ["view", "create", "edit", "approve", "export"],
    orders: CRUD_NO_DEL,
    projects: ["view", "create", "export"],
    milestones: ["view"],
    invoices: ["view"],
    collections: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  SALES_EXECUTIVE: {
    dashboard: ["view"],
    leads: CRUD_NO_DEL,
    accounts: CRUD_NO_DEL,
    contacts: CRUD_NO_DEL,
    channel_partners: ["view"],
    calls: CRUD_NO_DEL,
    deals: CRUD_NO_DEL,
    site_surveys: ["view", "create", "export"],
    boms: ["view"],
    quotations: ["view", "create", "edit", "export"],
    orders: ["view", "create", "edit"],
    projects: ["view"],
    milestones: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  ASSISTANT_MANAGER: {
    dashboard: ["view"],
    leads: CRUD_NO_DEL,
    accounts: CRUD_NO_DEL,
    contacts: CRUD_NO_DEL,
    channel_partners: ["view"],
    calls: CRUD_NO_DEL,
    deals: CRUD_NO_DEL,
    site_surveys: ["view", "create"],
    boms: ["view"],
    quotations: CRUD_NO_DEL,
    orders: ["view", "create", "edit"],
    projects: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  DESIGN_ENGINEER: {
    dashboard: ["view"],
    deals: ["view"],
    site_surveys: ["view"],
    boms: ["view", "create", "edit", "export"],
    quotations: ["view"],
    projects: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  DESIGN_HOD: {
    dashboard: READ_EXPORT,
    deals: ["view", "edit"],
    site_surveys: ["view", "approve"],
    boms: FULL,
    quotations: ["view", "export"],
    projects: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  SITE_SURVEY_ENGINEER: {
    dashboard: ["view"],
    deals: ["view", "edit"],
    accounts: ["view"],
    contacts: ["view"],
    calls: CRUD_NO_DEL,
    site_surveys: ["view", "create", "edit", "approve", "export"],
    boms: ["view"],
    projects: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  PROJECTS_TEAM: {
    dashboard: READ_EXPORT,
    accounts: ["view"],
    contacts: ["view"],
    deals: ["view"],
    site_surveys: ["view"],
    boms: ["view"],
    orders: ["view", "edit"],
    projects: FULL,
    milestones: FULL,
    invoices: ["view"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  FINANCE_TEAM: {
    dashboard: READ_EXPORT,
    accounts: ["view", "edit", "export"],
    orders: ["view", "edit", "export"],
    projects: ["view"],
    milestones: ["view"],
    invoices: FULL,
    collections: FULL,
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
    settings: ["view"],
  },
  ACCOUNTS_TEAM: {
    dashboard: READ_EXPORT,
    accounts: ["view", "edit"],
    orders: ["view"],
    projects: ["view"],
    invoices: ["view", "create", "edit", "export"],
    collections: ["view", "create", "edit", "export"],
    reports: READ_EXPORT,
    notifications: ["view", "edit"],
  },
  MANAGEMENT_VIEWER: {
    dashboard: READ_EXPORT,
    leads: READ_EXPORT,
    accounts: READ_EXPORT,
    contacts: READ_EXPORT,
    channel_partners: READ_EXPORT,
    calls: READ_EXPORT,
    deals: READ_EXPORT,
    site_surveys: READ_EXPORT,
    boms: READ_EXPORT,
    quotations: READ_EXPORT,
    orders: READ_EXPORT,
    projects: READ_EXPORT,
    milestones: READ_EXPORT,
    invoices: READ_EXPORT,
    collections: READ_EXPORT,
    reports: READ_EXPORT,
    notifications: ["view"],
  },
};

export function mapLegacyRole(role?: string | null, roleCode?: string | null): RoleCode {
  if (roleCode && roleCode in ROLE_PERMISSIONS) return roleCode as RoleCode;
  if (role === "Administrator") return "SUPER_ADMIN";
  if (role === "Manager") return "SALES_MANAGER";
  const matched = ROLES.find((r) => r.name === role);
  if (matched) return matched.code;
  return "SALES_EXECUTIVE";
}

export function hasPermission(
  roleCode: RoleCode | undefined | null,
  module: ModuleName,
  action: PermissionAction
): boolean {
  if (!roleCode) return false;
  if (roleCode === "SUPER_ADMIN") return true;
  const actions = ROLE_PERMISSIONS[roleCode]?.[module];
  return Boolean(actions && actions.includes(action));
}

export function canViewModule(roleCode: RoleCode | undefined | null, module: ModuleName): boolean {
  return hasPermission(roleCode, module, "view");
}

export function isManagementRole(roleCode: RoleCode | undefined | null): boolean {
  return (
    roleCode === "SUPER_ADMIN" ||
    roleCode === "MANAGING_DIRECTOR" ||
    roleCode === "SALES_HEAD" ||
    roleCode === "SALES_MANAGER" ||
    roleCode === "MANAGEMENT_VIEWER"
  );
}
