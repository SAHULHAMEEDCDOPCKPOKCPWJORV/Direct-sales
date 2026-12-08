"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { hasPermission } from "@/lib/rbac";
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
  ModuleName,
  PermissionAction,
} from "@/lib/swelect-types";

export interface SwelectSnapshot {
  backendMode: "supabase" | "unconfigured";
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
  settings: {
    company_profile?: {
      companyName: string;
      cin: string;
      hq: string;
      gstDefault: number;
      currency: string;
    };
    sap_integration?: {
      mode: "manual_reference" | "live_api";
      status: string;
      companyCode: string;
    };
    email_notifications?: {
      provider: string;
      configured?: boolean;
      enabled?: boolean;
      source?: "env" | "settings" | "none";
      status: string;
      fromAddress: string;
      fromName?: string;
      smtpHost?: string;
      smtpPort?: number;
      smtpSecure?: boolean;
      smtpUser?: string;
      hasPassword?: boolean;
      hasApiKey?: boolean;
      lastVerifiedAt?: string;
      lastError?: string;
    };
    workflow_rules?: {
      id: string;
      name: string;
      trigger: string;
      action: string;
      enabled: boolean;
    }[];
  };
}

export type QuickCreateOption =
  | "lead"
  | "account"
  | "contact"
  | "call"
  | "deal"
  | "site_survey"
  | "task"
  | null;

interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface SwelectContextValue {
  user: CrmUser | null;
  backendMode: "supabase" | "unconfigured";
  data: SwelectSnapshot | null;
  loading: boolean;
  error: string | null;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean | ((p: boolean) => boolean)) => void;
  refresh: () => Promise<void>;
  can: (module: ModuleName, action: PermissionAction) => boolean;
  notifyToast: (type: "success" | "error" | "info", message: string) => void;
  askConfirm: (opts: ConfirmOptions) => void;
  quickCreate: QuickCreateOption;
  setQuickCreate: (opt: QuickCreateOption) => void;
  drillFilter: Record<string, string>;
  navigateWithFilter: (path: string, filter?: Record<string, string>) => void;
  clearDrillFilter: () => void;
  userName: (userId?: string | null) => string;
  accountName: (customerId?: string | null) => string;
  dealName: (dealId?: string | null) => string;
}

const SwelectContext = createContext<SwelectContextValue | null>(null);

export function SwelectProvider({
  initialUser,
  children,
}: {
  initialUser: CrmUser | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<CrmUser | null>(initialUser);
  const [backendMode, setBackendMode] = useState<"supabase" | "unconfigured">("supabase");
  const [data, setData] = useState<SwelectSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmOptions | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [quickCreate, setQuickCreate] = useState<QuickCreateOption>(null);
  const [drillFilter, setDrillFilter] = useState<Record<string, string>>({});

  const notifyToast = useCallback(
    (type: "success" | "error" | "info", message: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((p) => [...p, { id, type, message }]);
      setTimeout(() => {
        setToasts((p) => p.filter((x) => x.id !== id));
      }, 4500);
    },
    []
  );

  const loadAll = useCallback(async () => {
    try {
      setError(null);
      const meRes = await fetch("/api/crm/me", { cache: "no-store" });
      const meJson = await meRes.json();
      setBackendMode(meJson.backendMode || "supabase");
      if (meJson.user) setUser(meJson.user);

      const snapRes = await fetch("/api/crm/snapshot", { cache: "no-store" });
      if (!snapRes.ok) {
        const err = await snapRes.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load SWELECT CRM data");
      }
      const snap = (await snapRes.json()) as SwelectSnapshot;
      setData(snap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const can = useCallback(
    (module: ModuleName, action: PermissionAction) =>
      hasPermission(user?.role_code, module, action),
    [user]
  );

  const askConfirm = useCallback((opts: ConfirmOptions) => setConfirmState(opts), []);

  const navigateWithFilter = useCallback(
    (path: string, filter?: Record<string, string>) => {
      setDrillFilter(filter || {});
      router.push(path);
    },
    [router]
  );

  const clearDrillFilter = useCallback(() => setDrillFilter({}), []);

  const userName = useCallback(
    (userId?: string | null) => {
      if (!userId || !data) return "Unassigned";
      return data.employees.find((u) => u.id === userId)?.full_name || "Unassigned";
    },
    [data]
  );

  const accountName = useCallback(
    (customerId?: string | null) => {
      if (!customerId || !data) return "—";
      return data.customers.find((c) => c.id === customerId)?.company_name || "—";
    },
    [data]
  );

  const dealName = useCallback(
    (dealId?: string | null) => {
      if (!dealId || !data) return "—";
      const d = data.deals.find((x) => x.id === dealId);
      return d ? `${d.deal_code} · ${d.deal_name}` : "—";
    },
    [data]
  );

  return (
    <SwelectContext.Provider
      value={{
        user,
        backendMode,
        data,
        loading,
        error,
        sidebarCollapsed,
        setSidebarCollapsed,
        refresh: loadAll,
        can,
        notifyToast,
        askConfirm,
        quickCreate,
        setQuickCreate,
        drillFilter,
        navigateWithFilter,
        clearDrillFilter,
        userName,
        accountName,
        dealName,
      }}
    >
      {children}

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-[90] flex max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
              t.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : t.type === "error"
                ? "border-red-200 bg-red-50 text-red-900"
                : "border-blue-200 bg-blue-50 text-blue-900"
            }`}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))}
              className="text-xs opacity-60 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {/* Global Confirmation Dialog */}
      {confirmState && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-slate-900">{confirmState.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {confirmState.message}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmState(null)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  try {
                    setConfirmBusy(true);
                    await confirmState.onConfirm();
                    setConfirmState(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                  confirmState.danger
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-700 hover:bg-blue-800"
                }`}
              >
                {confirmBusy ? "Processing..." : confirmState.confirmLabel || "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </SwelectContext.Provider>
  );
}

export function useSwelect() {
  const ctx = useContext(SwelectContext);
  if (!ctx) throw new Error("useSwelect must be used inside SwelectProvider");
  return ctx;
}
