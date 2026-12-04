export function formatINR(amount: number | string | undefined | null): string {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatINRCompact(amount: number | undefined | null): string {
  const num = Number(amount || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  return formatINR(num);
}

export function formatMW(mw: number | string | undefined | null): string {
  return `${Number(mw || 0).toFixed(2)} MW`;
}

export function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(dateStr: string | undefined | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export type DateFilterPreset =
  | "all"
  | "today"
  | "this_week"
  | "this_month"
  | "last_month"
  | "this_quarter"
  | "this_year"
  | "custom";

export function isWithinDatePreset(
  dateStr: string | undefined | null,
  preset: DateFilterPreset,
  customStart?: string,
  customEnd?: string
): boolean {
  if (preset === "all") return true;
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  switch (preset) {
    case "today":
      return d >= startOfToday && d <= endOfToday;
    case "this_week": {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const start = new Date(now.getFullYear(), now.getMonth(), diff);
      return d >= start && d <= endOfToday;
    }
    case "this_month": {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return d >= start && d <= endOfToday;
    }
    case "last_month": {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return d >= start && d <= end;
    }
    case "this_quarter": {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = new Date(now.getFullYear(), qMonth, 1);
      return d >= start && d <= endOfToday;
    }
    case "this_year": {
      const start = new Date(now.getFullYear(), 0, 1);
      return d >= start && d <= endOfToday;
    }
    case "custom": {
      if (customStart && d < new Date(customStart)) return false;
      if (customEnd) {
        const end = new Date(customEnd);
        end.setHours(23, 59, 59, 999);
        if (d > end) return false;
      }
      return true;
    }
    default:
      return true;
  }
}

export function getSwelectBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (
    s.includes("won") ||
    s.includes("approved") ||
    s.includes("completed") ||
    (s.includes("paid") && !s.includes("partially")) ||
    s.includes("commissioned") ||
    s.includes("handed over") ||
    s.includes("accepted") ||
    s.includes("confirmed") ||
    s.includes("project created") ||
    s.includes("relevant") ||
    s.includes("interested") ||
    s.includes("qualified") ||
    s.includes("converted") ||
    s.includes("active")
  ) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (
    s.includes("lost") ||
    s.includes("overdue") ||
    s.includes("delayed") ||
    s.includes("rejected") ||
    s.includes("dropped") ||
    s.includes("unreachable") ||
    s.includes("not interested") ||
    s.includes("not answered")
  ) {
    return "bg-red-50 text-red-700 border-red-200";
  }
  if (
    s.includes("pending") ||
    s.includes("awaiting") ||
    s.includes("hold") ||
    s.includes("rescheduled") ||
    s.includes("revision") ||
    s.includes("partially") ||
    s.includes("future") ||
    s.includes("follow") ||
    s.includes("negotiation") ||
    s.includes("busy")
  ) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (
    s.includes("draft") ||
    s.includes("closed") ||
    s.includes("superseded") ||
    s.includes("not started") ||
    s.includes("cold") ||
    s.includes("inactive") ||
    s.includes("transferred")
  ) {
    return "bg-slate-100 text-slate-600 border-slate-200";
  }
  return "bg-blue-50 text-blue-700 border-blue-200";
}
