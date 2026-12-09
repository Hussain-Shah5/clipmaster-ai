"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { listProjects, seedDemo, type Project } from "@/lib/storage";

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  useEffect(() => setProjects(seedDemo()), []);
  const ready = projects.filter((p) => p.status === "ready").length;
  return (
    <AppShell title="Dashboard">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: "Projects", v: String(projects.length) },
          { l: "Clips ready", v: String(projects.reduce((a, p) => a + p.clips, 0)) },
          { l: "Processing", v: String(projects.filter((p) => p.status === "processing").length) },
          { l: "Free minutes left", v: "60 / 60" },
        ].map((s) => (
          <div key={s.l} className="rounded-2xl border border-edge bg-panel p-4">
            <p className="text-sm text-gray-400">{s.l}</p>
            <p className="mt-1 text-2xl font-bold">{s.v}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/upload" className="rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500">Upload a video</Link>
        <Link href="/generate" className="rounded-xl border border-edge px-4 py-2.5 text-sm font-semibold hover:bg-white/5">Try demo — no upload</Link>
        <Link href="/templates" className="rounded-xl border border-edge px-4 py-2.5 text-sm font-semibold hover:bg-white/5">Browse templates</Link>
      </div>
      <h2 className="mt-8 text-lg font-semibold">Recent projects</h2>
      <div className="mt-3 space-y-3">
        {projects.map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-edge bg-panel p-4">
            <div>
              <p className="font-semibold">{p.title}</p>
              <p className="text-sm text-gray-400">{p.source} · {p.clips} clips · {new Date(p.createdAt).toLocaleDateString()}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${p.status === "ready" ? "bg-green-500/15 text-green-400" : "bg-yellow-500/15 text-yellow-400"}`}>{p.status}</span>
          </div>
        ))}
        {projects.length === 0 && <p className="text-sm text-gray-400">No projects yet.</p>}
      </div>
      {ready === 0 && <p className="mt-4 text-sm text-gray-400">Tip: open <Link className="text-brand-400" href="/generate">AI Clips</Link> and load the sample transcript to see the engine work instantly.</p>}
    </AppShell>
  );
}
