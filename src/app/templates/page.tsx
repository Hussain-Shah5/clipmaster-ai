"use client";
import { useState } from "react";
import AppShell from "@/components/AppShell";
import { CAPTION_TEMPLATES } from "@/lib/captions";

const EXTRA = [
  { id: "hook-first", name: "Hook First", description: "Opens on the strongest sentence, hard cut at 3 s.", config: "minDuration 15s · maxDuration 30s · hook-first ordering" },
  { id: "podcast-gold", name: "Podcast Gold", description: "Longer 45–60 s story clips with question hooks.", config: "minDuration 30s · maxDuration 60s · question bonus" },
  { id: "tutorial-steps", name: "Tutorial Steps", description: "How-to moments with numbered captions.", config: "keyword: how to · numbers bonus · 30–60 s" },
];

export default function Templates() {
  const [active, setActive] = useState("bold-pop");
  const [saved, setSaved] = useState<string[]>([]);
  const [name, setName] = useState("");
  const saveCustom = () => {
    if (!name.trim()) return;
    setSaved([name.trim(), ...saved]); setName("");
  };
  return (
    <AppShell title="Templates">
      <h2 className="font-semibold">Caption templates</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {CAPTION_TEMPLATES.map((t) => (
          <div key={t.id} className={`rounded-2xl border p-4 ${active === t.id ? "border-brand-400 bg-brand-600/10" : "border-edge bg-panel"}`}>
            <p className="font-semibold">{t.name}</p>
            <p className="mt-1 text-sm text-gray-400">{t.description}</p>
            <p className="mt-2 text-xs text-gray-500">Font {t.style.font} · {t.style.fontSize}px · {t.style.position}</p>
            <button onClick={() => setActive(t.id)} className="mt-3 rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">{active === t.id ? "Active ✓" : "Use template"}</button>
          </div>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">Clip strategies</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {EXTRA.map((t) => (
          <div key={t.id} className="rounded-2xl border border-edge bg-panel p-4">
            <p className="font-semibold">{t.name}</p>
            <p className="mt-1 text-sm text-gray-400">{t.description}</p>
            <p className="mt-2 font-mono text-xs text-gray-500">{t.config}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">Save a custom template</h2>
      <div className="mt-3 flex max-w-md gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="My template name" className="min-w-0 flex-1 rounded-lg border border-edge bg-panel px-3 py-2 text-sm" />
        <button onClick={saveCustom} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold hover:bg-brand-500">Save</button>
      </div>
      {saved.length > 0 && <ul className="mt-3 list-disc pl-5 text-sm text-gray-300">{saved.map((s) => <li key={s}>{s} (saved locally — Supabase sync in Phase 3)</li>)}</ul>}
    </AppShell>
  );
}
