export type NavItem = { label: string; href: string; icon: string };
export type NavGroup = { label: string; items: NavItem[] };

// 22 modules, grouped into expandable sections
export const NAV: NavGroup[] = [
  { label: "Overview", items: [{ label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" }] },
  {
    label: "Sales & CRM",
    items: [
      { label: "Lead Management", href: "/leads", icon: "UserPlus" },
      { label: "Customer Management", href: "/customers", icon: "Building2" },
      { label: "Channel Partner Management", href: "/channel-partners", icon: "Handshake" },
      { label: "Channel Sales", href: "/m/channel-sales", icon: "Network" },
      { label: "Sales Pipeline", href: "/sales-pipeline", icon: "Filter" },
      { label: "Proposal & Quotation", href: "/m/proposals", icon: "FileText" },
    ],
  },
  {
    label: "Project Development",
    items: [
      { label: "Project Development", href: "/m/project-development", icon: "Lightbulb" },
      { label: "Technical Feasibility", href: "/m/technical-feasibility", icon: "ClipboardCheck" },
      { label: "Financial Analysis", href: "/m/financial-analysis", icon: "IndianRupee" },
      { label: "Land & Approvals", href: "/m/land-approvals", icon: "Map" },
    ],
  },
  {
    label: "Projects",
    items: [
      { label: "Solar EPC Projects", href: "/projects/epc", icon: "Sun" },
      { label: "IPP Projects", href: "/projects/ipp", icon: "Factory" },
    ],
  },
  {
    label: "Execution",
    items: [
      { label: "Engineering", href: "/m/engineering", icon: "DraftingCompass" },
      { label: "Procurement", href: "/m/procurement", icon: "ShoppingCart" },
      { label: "Site Execution", href: "/m/site-execution", icon: "HardHat" },
      { label: "Transmission & Grid Connectivity", href: "/m/grid-connectivity", icon: "Zap" },
      { label: "CEIG & Statutory Approvals", href: "/m/ceig-approvals", icon: "ShieldCheck" },
      { label: "Commissioning", href: "/m/commissioning", icon: "PlugZap" },
    ],
  },
  {
    label: "Insights & Admin",
    items: [
      { label: "Reports & Analytics", href: "/reports", icon: "BarChart3" },
      { label: "Employee Management", href: "/employees", icon: "Users" },
      { label: "Settings", href: "/settings", icon: "Settings" },
    ],
  },
];
