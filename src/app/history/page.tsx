"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { listJobs, type Job } from "@/lib/storage";

export default function History() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filter, setFilter] = useState("all");
  useEffect(() => setJobs(listJobs()), []);
  const shown = filter === "all" ? jobs : jobs.filter((j) => j.status === filter);
  const retry = (id: string) => setJobs(jobs.map((j) => (j.id === id ? { ...j, status: "queued", progress: 0, note: "Re-queued by user." } : j)));
  const clear = () => { try { localStorage.removeItem("clipmaster.jobs.v1"); } catch { /* ignore */ } setJobs([]); };
  return (
    <AppShell title="Processing History">
      <div className="flex flex-wrap gap-2">
        {(["all", "queued", "running", "done", "failed"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1.5 text-sm capitalize ${filter === f ? "border-brand-400 bg-brand-600/20 text-brand-400" : "border-edge hover:bg-white/5"}`}>{f}</button>
        ))}
        <button onClick={clear} className="ml-auto rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">Clear history</button>
      </div>
      <div className="mt-4 space-y-3">
        {shown.map((j) => (
          <div key={j.id} className="rounded-2xl border border-edge bg-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{j.kind} <span className="text-sm font-normal text-gray-400">· {j.id}</span></p>
              <span className="rounded-full bg-white/5 px-3 py-1 text-xs capitalize">{j.status} · {j.progress}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand-500" style={{ width: `${j.progress}%` }} /></div>
            <p className="mt-2 text-sm text-gray-400">{new Date(j.createdAt).toLocaleString()} {j.note ? `— ${j.note}` : ""}</p>
            {j.status === "failed" && <button onClick={() => retry(j.id)} className="mt-2 rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">Retry job</button>}
          </div>
        ))}
        {shown.length === 0 && <p className="text-sm text-gray-400">No jobs match this filter. Jobs appear here after uploads and generations.</p>}
      </div>
    </AppShell>
  );
}
