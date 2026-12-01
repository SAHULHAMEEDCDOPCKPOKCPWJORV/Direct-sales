"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const SERIES = "#257de0"; // single-series blue
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const INK = "#475569";

export type Datum = { name: string; value: number };

function Tip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-800">{label}</p>
      <p className="text-slate-600">{payload[0].value.toLocaleString("en-IN")} {unit}</p>
    </div>
  );
}

/** Horizontal single-series bars, sorted by the caller. */
export function HBar({ data, unit = "leads", height }: { data: Datum[]; unit?: string; height?: number }) {
  if (!data.length) return <p className="py-10 text-center text-sm text-slate-400">No data yet</p>;
  const h = height ?? Math.max(160, data.length * 30 + 30);
  return (
    <div style={{ height: h }} role="img" aria-label={data.map((d) => `${d.name}: ${d.value}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} stroke={AXIS} tick={{ fill: INK, fontSize: 11 }} tickLine={false} />
          <YAxis type="category" dataKey="name" width={150} stroke={AXIS} tick={{ fill: INK, fontSize: 11 }} tickLine={false} interval={0} />
          <Tooltip cursor={{ fill: "rgba(37,125,224,0.08)" }} content={<Tip unit={unit} />} />
          <Bar dataKey="value" fill={SERIES} radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: "right", fill: INK, fontSize: 11 }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical bars over time (e.g. leads per month). */
export function TimeBar({ data, unit = "leads" }: { data: Datum[]; unit?: string }) {
  return (
    <div style={{ height: 240 }} role="img" aria-label={data.map((d) => `${d.name}: ${d.value}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -16 }} barCategoryGap="30%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" stroke={AXIS} tick={{ fill: INK, fontSize: 11 }} tickLine={false} />
          <YAxis allowDecimals={false} stroke={AXIS} tick={{ fill: INK, fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "rgba(37,125,224,0.08)" }} content={<Tip unit={unit} />} />
          <Bar dataKey="value" fill={SERIES} radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
