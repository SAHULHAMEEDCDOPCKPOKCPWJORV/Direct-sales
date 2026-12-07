"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Icons from "lucide-react";
import {
  ChevronDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { NAV } from "@/lib/nav";
import { useSwelect } from "./SwelectContext";
import { Logo } from "./Logo";

function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const C =
    (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[name] ??
    Icons.Circle;
  return <C size={size} />;
}

export function Sidebar() {
  const pathname = usePathname();
  const { user, data, can, sidebarCollapsed, setSidebarCollapsed } = useSwelect();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(NAV.map((g) => [g.label, true]))
  );
  const [mobile, setMobile] = useState(false);

  const unread = (data?.notifications || []).filter((n) => !n.is_read).length;

  const nav = (
    <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-6">
      {NAV.map((g) => {
        const visibleItems = g.items.filter((i) => can(i.module, "view"));
        if (visibleItems.length === 0) return null;
        const groupActive = visibleItems.some((i) => isActive(i.href));
        const expanded = open[g.label] || groupActive;
        return (
          <div key={g.label} className="pt-2.5">
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setOpen((o) => ({ ...o, [g.label]: !expanded }))}
                className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-blue-200/70 hover:text-blue-100"
                aria-expanded={expanded}
              >
                {g.label}
                <ChevronDown size={13} className={`transition ${expanded ? "" : "-rotate-90"}`} />
              </button>
            )}
            {(sidebarCollapsed || expanded) && (
              <ul className="mt-1 space-y-0.5">
                {visibleItems.map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={() => setMobile(false)}
                      title={sidebarCollapsed ? i.label : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                        isActive(i.href)
                          ? "border-l-4 border-[#f5a524] bg-white/15 text-white shadow-sm"
                          : "text-blue-100/85 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon name={i.icon} />
                      {!sidebarCollapsed && <span className="flex-1 truncate">{i.label}</span>}
                      {!sidebarCollapsed && i.module === "notifications" && unread > 0 && (
                        <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-navy-950">
                          {unread}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      <button
        type="button"
        className="fixed left-3 top-3 z-40 rounded-lg bg-navy-900 p-2 text-white lg:hidden print:hidden"
        onClick={() => setMobile(true)}
        aria-label="Open menu"
      >
        <Menu size={20} />
      </button>
      {mobile && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setMobile(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-gradient-to-b from-[#061229] via-[#0b1d3f] to-[#12285a] transition-all duration-200 lg:translate-x-0 print:hidden ${
          sidebarCollapsed ? "w-[72px]" : "w-64"
        } ${mobile ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
            <Logo className="h-8 w-8 shrink-0" />
            {!sidebarCollapsed && (
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-bold text-white">SWELECT CRM</p>
                <p className="truncate text-[10px] uppercase tracking-wider text-amber-300">
                  Energy Systems Ltd
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-white lg:flex"
            title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
          </button>
          <button
            type="button"
            className="ml-auto text-blue-100 lg:hidden"
            onClick={() => setMobile(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {nav}

        {user && (
          <div className="border-t border-white/10 p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-blue-400/40 bg-blue-600/30 text-xs font-bold text-blue-100">
                {user.full_name.slice(0, 1).toUpperCase()}
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
                  <p className="truncate text-[10px] text-amber-300">{user.role_name}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
