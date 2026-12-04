import type { ModuleName } from "./swelect-types";

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  module: ModuleName;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { label: "Home Dashboard", href: "/dashboard", icon: "LayoutDashboard", module: "dashboard" },
    ],
  },
  {
    label: "Sales & CRM",
    items: [
      { label: "Leads", href: "/leads", icon: "UserPlus", module: "leads" },
      { label: "Accounts", href: "/customers", icon: "Building2", module: "accounts" },
      { label: "Contacts", href: "/contacts", icon: "Contact2", module: "contacts" },
      { label: "Calls & Activities", href: "/calls", icon: "PhoneCall", module: "calls" },
      { label: "Deals (Kanban)", href: "/deals", icon: "Briefcase", module: "deals" },
      { label: "Channel Partners", href: "/channel-partners", icon: "Handshake", module: "channel_partners" },
    ],
  },
  {
    label: "Engineering & Pre-Sales",
    items: [
      { label: "Site Survey", href: "/site-surveys", icon: "Compass", module: "site_surveys" },
      { label: "Design & BOM", href: "/boms", icon: "ClipboardCheck", module: "boms" },
      { label: "Quotations", href: "/quotations", icon: "FileSpreadsheet", module: "quotations" },
      { label: "Orders", href: "/orders", icon: "ShoppingBag", module: "orders" },
    ],
  },
  {
    label: "Projects & Delivery",
    items: [
      { label: "Projects", href: "/projects", icon: "FolderKanban", module: "projects" },
      { label: "Milestones", href: "/milestones", icon: "Flag", module: "milestones" },
      { label: "Solar EPC Projects", href: "/projects/epc", icon: "Sun", module: "projects" },
      { label: "IPP Projects", href: "/projects/ipp", icon: "Factory", module: "projects" },
    ],
  },
  {
    label: "Finance & Collections",
    items: [
      { label: "Invoices", href: "/invoices", icon: "Receipt", module: "invoices" },
      { label: "Collections", href: "/collections", icon: "Wallet", module: "collections" },
    ],
  },
  {
    label: "Insights & Admin",
    items: [
      { label: "Reports & Analytics", href: "/reports", icon: "BarChart3", module: "reports" },
      { label: "Notifications", href: "/notifications", icon: "Bell", module: "notifications" },
      { label: "User Management", href: "/employees", icon: "Users", module: "users" },
      { label: "Settings", href: "/settings", icon: "Settings", module: "settings" },
    ],
  },
];
