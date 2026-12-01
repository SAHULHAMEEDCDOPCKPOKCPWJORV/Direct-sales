"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import * as Icons from "lucide-react";
import { ChevronDown, Menu, X } from "lucide-react";
import { NAV } from "@/lib/nav";
import { Logo } from "./Logo";

function Icon({ name, size = 17 }: { name: string; size?: number }) {
  const C = (Icons as unknown as Record<string, React.ComponentType<{ size?: number }>>)[name] ?? Icons.Circle;
  return <C size={size} />;
}

export function Sidebar() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(NAV.map((g) => [g.label, true])),
  );
  const [mobile, setMobile] = useState(false);

  const nav = (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-6">
      {NAV.map((g) => {
        const groupActive = g.items.some((i) => isActive(i.href));
        const expanded = open[g.label] || groupActive;
        return (
          <div key={g.label} className="pt-3">
            <button
              onClick={() => setOpen((o) => ({ ...o, [g.label]: !expanded }))}
              className="flex w-full items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-200/70 hover:text-blue-100"
              aria-expanded={expanded}
            >
              {g.label}
              <ChevronDown size={14} className={`transition ${expanded ? "" : "-rotate-90"}`} />
            </button>
            {expanded && (
              <ul className="mt-1 space-y-0.5">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={() => setMobile(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                        isActive(i.href) ? "bg-blue-600 text-white shadow" : "text-blue-100/90 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon name={i.icon} />
                      <span className="truncate">{i.label}</span>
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
      <button className="fixed left-3 top-3 z-40 rounded-lg bg-navy-900 p-2 text-white lg:hidden" onClick={() => setMobile(true)} aria-label="Open menu">
        <Menu size={20} />
      </button>
      {mobile && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMobile(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-navy-900 transition-transform lg:translate-x-0 ${mobile ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <Logo className="h-9 w-9" />
          <div className="leading-tight">
            <p className="text-sm font-bold text-white">SOLAR BUSINESS</p>
            <p className="text-[10px] uppercase tracking-[0.18em] text-blue-200">&amp; Project Management</p>
          </div>
          <button className="ml-auto text-blue-100 lg:hidden" onClick={() => setMobile(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        {nav}
      </aside>
    </>
  );
}
