"use client";
import { useState } from "react";
import AppShell from "@/components/AppShell";

const WEEKS = [
  { w: "Week 1", clips: 4, views: 120, exports: 3 },
  { w: "Week 2", clips: 7, views: 480, exports: 6 },
  { w: "Week 3", clips: 5, views: 350, exports: 5 },
  { w: "Week 4", clips: 9, views: 910, exports: 8 },
];

export default function Analytics() {
  const [metric, setMetric] = useState<"views" | "clips" | "exports">("views");
  const max = Math.max(...WEEKS.map((x) => x[metric]));
  const total = WEEKS.reduce((a, x) => a + x[metric], 0);
  return (
    <AppShell title="Analytics">
      <p className="text-sm text-gray-400">Demo data shown. Real per-clip analytics arrive with Supabase (Phase 3) and platform APIs (Phase 10).</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {([["views", "Total views"], ["clips", "Clips created"], ["exports", "Exports"]] as const).map(([m, label]) => (
          <button key={m} onClick={() => setMetric(m)} className={`rounded-2xl border p-4 text-left ${metric === m ? "border-brand-400 bg-brand-600/10" : "border-edge bg-panel hover:bg-white/5"}`}>
            <p className="text-sm text-gray-400">{label}</p>
            <p className="mt-1 text-2xl font-bold">{WEEKS.reduce((a, x) => a + x[m], 0).toLocaleString()}</p>
          </button>
        ))}
      </div>
      <div className="mt-6 rounded-2xl border border-edge bg-panel p-4">
        <h2 className="font-semibold capitalize">{metric} — last 4 weeks (total {total.toLocaleString()})</h2>
        <div className="mt-4 flex items-end gap-3">
          {WEEKS.map((x) => (
            <div key={x.w} className="flex-1 text-center">
              <div className="mx-auto w-full max-w-16 rounded-t-lg bg-brand-500" style={{ height: `${Math.max(8, (x[metric] / max) * 160)}px` }} title={`${x.w}: ${x[metric]}`} />
              <p className="mt-2 text-xs text-gray-400">{x.w}<br />{x[metric]}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-xs text-gray-500">Note: these numbers are demo placeholders, not real platform data. ClipMaster never invents analytics.</p>
    </AppShell>
  );
}
