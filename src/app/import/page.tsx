"use client";
import { useState } from "react";
import AppShell from "@/components/AppShell";
import { addProject } from "@/lib/storage";

export default function Import() {
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setMsg("");
    let u: URL;
    try { u = new URL(url); } catch { return setErr("Enter a valid http(s) URL."); }
    if (!/^https?:$/.test(u.protocol)) return setErr("Only http(s) links are accepted.");
    addProject({ id: `proj-${Date.now()}`, title: `Import — ${u.hostname}`, source: url, status: "draft", createdAt: new Date().toISOString(), clips: 0 });
    setMsg("Import saved as a draft project. Note: ClipMaster never downloads videos from other platforms without permission — for YouTube/TikTok/Instagram, download your own video (or one you are authorised to use) and upload the file on the Upload page.");
    setUrl("");
  };
  return (
    <AppShell title="Import video">
      <div className="max-w-2xl rounded-2xl border border-edge bg-panel p-5">
        <p className="text-sm text-gray-400">Paste a link to a video you own or are authorised to use. We do <strong className="text-gray-200">not</strong> bypass platform restrictions or download other creators&apos; content.</p>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className="min-w-0 flex-1 rounded-lg border border-edge bg-surface px-3 py-2.5 text-sm" />
          <button className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500">Import</button>
        </form>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        {msg && <p className="mt-3 text-sm text-green-400">{msg}</p>}
        <div className="mt-5 text-sm text-gray-400">
          <p className="font-semibold text-gray-200">Supported in the MVP</p>
          <ul className="mt-1 list-disc pl-5"><li>Direct MP4/MOV file links (same-origin or CORS-enabled)</li><li>Your own YouTube/TikTok/Instagram videos — download via the platform&apos;s own tools, then upload the file</li></ul>
          <p className="mt-3 font-semibold text-gray-200">Not supported (by design)</p>
          <ul className="mt-1 list-disc pl-5"><li>Unauthorised downloads of other creators&apos; videos</li><li>Circumventing DRM or platform download blocks</li></ul>
        </div>
      </div>
    </AppShell>
  );
}
