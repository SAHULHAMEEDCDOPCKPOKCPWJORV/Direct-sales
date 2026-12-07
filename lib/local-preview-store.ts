import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getDefaultSystemSettings, type SwelectSystemSettings } from "./swelect-seed";
import type {
  CrmAccount,
  CrmActivity,
  CrmAttachment,
  CrmAuditLog,
  CrmBom,
  CrmBomRevision,
  CrmCall,
  CrmCollection,
  CrmContact,
  CrmDeal,
  CrmInvoice,
  CrmLead,
  CrmMilestone,
  CrmNotification,
  CrmOrder,
  CrmProject,
  CrmQuotation,
  CrmSiteSurvey,
  CrmSurveyReport,
  CrmUser,
  CrmWorkflowLog,
  DealStageHistory,
} from "./swelect-types";

export interface LocalPreviewDatabase {
  employees: CrmUser[];
  customers: CrmAccount[];
  contacts: CrmContact[];
  leads: CrmLead[];
  calls: CrmCall[];
  activities: CrmActivity[];
  deals: CrmDeal[];
  deal_stage_history: DealStageHistory[];
  site_surveys: CrmSiteSurvey[];
  survey_reports: CrmSurveyReport[];
  boms: CrmBom[];
  bom_revisions: CrmBomRevision[];
  quotations: CrmQuotation[];
  orders: CrmOrder[];
  projects: CrmProject[];
  milestones: CrmMilestone[];
  invoices: CrmInvoice[];
  collections: CrmCollection[];
  notifications: CrmNotification[];
  attachments: CrmAttachment[];
  workflow_logs: CrmWorkflowLog[];
  activity_log: CrmAuditLog[];
  settings: SwelectSystemSettings;
  counters: Record<string, number>;
}

const PREVIEW_DIR = path.join(process.cwd(), ".demo-data");
const PREVIEW_DB_PATH = path.join(PREVIEW_DIR, "swelect-preview.json");
const PREVIEW_UPLOAD_DIR = path.join(PREVIEW_DIR, "uploads");

function ensureDirs() {
  if (!fs.existsSync(PREVIEW_DIR)) fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  if (!fs.existsSync(PREVIEW_UPLOAD_DIR)) fs.mkdirSync(PREVIEW_UPLOAD_DIR, { recursive: true });
}

export function getPreviewUploadDir(): string {
  ensureDirs();
  return PREVIEW_UPLOAD_DIR;
}

function createEmptyPreviewDatabase(): LocalPreviewDatabase {
  return {
    employees: [],
    customers: [],
    contacts: [],
    leads: [],
    calls: [],
    activities: [],
    deals: [],
    deal_stage_history: [],
    site_surveys: [],
    survey_reports: [],
    boms: [],
    bom_revisions: [],
    quotations: [],
    orders: [],
    projects: [],
    milestones: [],
    invoices: [],
    collections: [],
    notifications: [],
    attachments: [],
    workflow_logs: [],
    activity_log: [],
    settings: getDefaultSystemSettings(),
    counters: {},
  };
}

export function readPreviewStore(): LocalPreviewDatabase {
  ensureDirs();
  if (!fs.existsSync(PREVIEW_DB_PATH)) {
    const empty = createEmptyPreviewDatabase();
    fs.writeFileSync(PREVIEW_DB_PATH, JSON.stringify(empty, null, 2), "utf8");
    return empty;
  }
  return JSON.parse(fs.readFileSync(PREVIEW_DB_PATH, "utf8")) as LocalPreviewDatabase;
}

export function writePreviewStore(store: LocalPreviewDatabase): void {
  ensureDirs();
  fs.writeFileSync(PREVIEW_DB_PATH, JSON.stringify(store, null, 2), "utf8");
}

export function nextPreviewCode(store: LocalPreviewDatabase, prefix: string): string {
  const year = new Date().getFullYear();
  const next = (store.counters[prefix] || 0) + 1;
  store.counters[prefix] = next;
  return `${prefix}-${year}-${String(next).padStart(5, "0")}`;
}
