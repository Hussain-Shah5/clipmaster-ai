"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { currentUser, signInDemo, signOutDemo } from "@/lib/storage";

export default function Settings() {
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => { const u = currentUser(); setUser(u); setName(u?.name ?? ""); }, []);
  const save = () => {
    if (!user) return setMsg("Sign in first (demo mode).");
    if (name.trim().length < 2) return setMsg("Name must be at least 2 characters.");
    signInDemo(name.trim(), user.email); setUser({ name: name.trim(), email: user.email }); setMsg("Profile saved (local demo).");
  };
  const wipe = () => {
    try { ["clipmaster.projects.v1", "clipmaster.jobs.v1", "clipmaster.finalClips.v1", "clipmaster.selectedClip.v1", "clipmaster.user.v1"].forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ }
    setUser(null); setConfirmDelete(false); setMsg("All local demo data deleted.");
  };
  return (
    <AppShell title="Account Settings">
      <div className="max-w-2xl space-y-4">
        <section className="rounded-2xl border border-edge bg-panel p-5">
          <h2 className="font-semibold">Profile</h2>
          <p className="mt-1 text-sm text-gray-400">{user ? `Signed in as ${user.email} (demo mode)` : "Not signed in (guest demo)."}</p>
          <label className="mt-3 block text-sm">Display name<input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" /></label>
          <button onClick={save} className="mt-3 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold hover:bg-brand-500">Save profile</button>
          {user && <button onClick={() => { signOutDemo(); setUser(null); setMsg("Signed out."); }} className="ml-2 rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5">Sign out</button>}
          {msg && <p className="mt-2 text-sm text-green-400">{msg}</p>}
        </section>
        <section className="rounded-2xl border border-edge bg-panel p-5">
          <h2 className="font-semibold">Plan & usage — free tier</h2>
          <ul className="mt-2 space-y-1 text-sm text-gray-300">
            <li>Plan: <strong>Free</strong> (60 demo processing minutes)</li>
            <li>Storage: browser-local in Phase 1 · Supabase free tier (1 GB) in Phase 3</li>
            <li>Processing: in-browser only — no cloud bill possible in this build</li>
          </ul>
          <p className="mt-3 rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-300">⚠ Cost warning (rule 8): no step in this app can charge you. If a future provider is ever added, it will ask first and show its price before running.</p>
        </section>
        <section className="rounded-2xl border border-red-900 bg-panel p-5">
          <h2 className="font-semibold text-red-400">Danger zone</h2>
          <p className="mt-1 text-sm text-gray-400">Delete all local demo data (projects, jobs, clips, account).</p>
          {!confirmDelete
            ? <button onClick={() => setConfirmDelete(true)} className="mt-3 rounded-lg border border-red-700 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10">Delete all local data</button>
            : <div className="mt-3 flex gap-2"><button onClick={wipe} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold">Yes, delete everything</button><button onClick={() => setConfirmDelete(false)} className="rounded-lg border border-edge px-4 py-2 text-sm">Cancel</button></div>}
        </section>
      </div>
    </AppShell>
  );
}
