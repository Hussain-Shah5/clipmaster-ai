"use client";
import { useState } from "react";
import AppShell from "@/components/AppShell";
import { PLATFORM_RULES, generateMetadata, type PlatformId } from "@/lib/publish";

const PLATFORMS = (Object.keys(PLATFORM_RULES) as PlatformId[]).map((id) => ({
  id, name: PLATFORM_RULES[id].name, status: "Manual in MVP", steps: PLATFORM_RULES[id].steps,
}));

export default function Publish() {
  const [platform, setPlatform] = useState<PlatformId>("youtube");
  const [topic, setTopic] = useState("Turn one long video into ten short clips");
  const [copied, setCopied] = useState("");
  const p = PLATFORMS.find((x) => x.id === platform)!;
  const meta = generateMetadata(platform, { topic });
  const title = meta.title;
  const description = meta.description;
  const hashtags = meta.hashtags;
  const copy = async (text: string, label: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(`${label} copied to clipboard.`); }
    catch { setCopied("Copy failed — select the text manually."); }
  };
  return (
    <AppShell title="Publishing Center">
      <p className="text-sm text-gray-400">Official API publishing (YouTube/TikTok/Instagram) needs account permissions and app review — it is prepared, not faked, in the MVP. Until then: export, copy metadata, publish manually.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {PLATFORMS.map((x) => (
          <button key={x.id} onClick={() => setPlatform(x.id)} className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${platform === x.id ? "border-brand-400 bg-brand-600/20 text-brand-400" : "border-edge hover:bg-white/5"}`}>{x.name} · {x.status}</button>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-edge bg-panel p-4">
          <h2 className="font-semibold">Metadata generator — {p.name}</h2>
          <label className="mt-3 block text-sm">Clip topic<input value={topic} onChange={(e) => setTopic(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" /></label>
          <div className="mt-3 space-y-3 text-sm">
            <div><p className="text-gray-400">Title ({title.length}/100)</p><p className="mt-1 rounded-lg bg-surface p-2">{title}</p><button onClick={() => copy(title, "Title")} className="mt-1 rounded border border-edge px-2 py-1 text-xs hover:bg-white/5">Copy title</button></div>
            <div><p className="text-gray-400">Description</p><p className="mt-1 whitespace-pre-line rounded-lg bg-surface p-2">{description}</p><button onClick={() => copy(description, "Description")} className="mt-1 rounded border border-edge px-2 py-1 text-xs hover:bg-white/5">Copy description</button></div>
            <div><p className="text-gray-400">Hashtags</p><p className="mt-1 rounded-lg bg-surface p-2">{hashtags}</p><button onClick={() => copy(hashtags, "Hashtags")} className="mt-1 rounded border border-edge px-2 py-1 text-xs hover:bg-white/5">Copy hashtags</button></div>
          </div>
          {copied && <p className="mt-3 text-sm text-green-400">{copied}</p>}
        </div>
        <div className="rounded-2xl border border-edge bg-panel p-4">
          <h2 className="font-semibold">Manual publishing checklist — {p.name}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-gray-300">
            {p.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <h3 className="mt-5 font-semibold">Best practices — {p.name}</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-300">
            {meta.notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="mt-3 text-sm text-gray-400">Max clip length for this platform: {meta.durationMax}s · Aspect: {PLATFORM_RULES[platform].aspect}</p>
          {meta.warnings.map((w) => <p key={w} className="mt-2 text-sm text-yellow-400">⚠ {w}</p>)}
          <p className="mt-4 rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-300">⚠ Never use unauthorised download tools or bypass platform restrictions. Only publish videos you own or are authorised to post.</p>
        </div>
      </div>
    </AppShell>
  );
}
