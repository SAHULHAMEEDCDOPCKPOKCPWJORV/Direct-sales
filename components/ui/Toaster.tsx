"use client";
// Minimal toast: components call toast("message") and it shows bottom-right.
import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

type T = { id: number; msg: string; kind: "ok" | "error" };
const EVT = "sbpms-toast";

export function toast(msg: string, kind: "ok" | "error" = "ok") {
  window.dispatchEvent(new CustomEvent(EVT, { detail: { msg, kind } }));
}

export function Toaster() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    // show a toast passed through the URL (?toast=...) after a redirect
    const p = new URLSearchParams(window.location.search);
    const t = p.get("toast");
    if (t) {
      setItems((s) => [...s, { id: Date.now(), msg: t, kind: "ok" }]);
      p.delete("toast");
      const q = p.toString();
      window.history.replaceState(null, "", window.location.pathname + (q ? `?${q}` : ""));
    }
    const h = (e: Event) => {
      const d = (e as CustomEvent).detail as { msg: string; kind: "ok" | "error" };
      const id = Date.now() + Math.random();
      setItems((s) => [...s, { id, ...d }]);
      setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4500);
    };
    window.addEventListener(EVT, h);
    return () => window.removeEventListener(EVT, h);
  }, []);
  useEffect(() => {
    if (!items.length) return;
    const t = setTimeout(() => setItems((s) => s.slice(1)), 4500);
    return () => clearTimeout(t);
  }, [items]);
  return (
    <div className="fixed bottom-4 right-4 z-[60] space-y-2">
      {items.map((t) => (
        <div key={t.id} role="status" className={`flex items-center gap-2 rounded-lg px-4 py-3 text-sm text-white shadow-lg ${t.kind === "ok" ? "bg-emerald-600" : "bg-red-600"}`}>
          {t.kind === "ok" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />} {t.msg}
        </div>
      ))}
    </div>
  );
}
