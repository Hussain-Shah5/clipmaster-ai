"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import CaptionEditor from "@/components/CaptionEditor";
import { formatTime, type ClipCandidate } from "@/lib/clipping-engine";
import { validateClip } from "@/lib/validation";

const FALLBACK_SEGMENTS = [
  { start: 0, end: 6, text: "Welcome everyone. Today I want to show you how to turn one long video into ten short clips." },
  { start: 6, end: 12, text: "The biggest mistake creators make is posting the whole video and hoping people watch it." },
];

export default function Editor() {
  const [clip, setClip] = useState<ClipCandidate | null>(null);
  const [start, setStart] = useState(24);
  const [end, setEnd] = useState(52);
  const [volume, setVolume] = useState(80);
  const [crop, setCrop] = useState("center");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem("clipmaster.selectedClip.v1");
      if (raw) { const c = JSON.parse(raw) as ClipCandidate; setClip(c); setStart(c.start); setEnd(c.end); }
    } catch { /* ignore */ }
  }, []);
  const duration = +(end - start).toFixed(1);
  const v = validateClip({ start, end, duration });
  const save = () => {
    if (!v.ok) return;
    try {
      const finals = JSON.parse(localStorage.getItem("clipmaster.finalClips.v1") ?? "[]");
      finals.unshift({ id: `final-${Date.now()}`, title: clip?.title ?? "Untitled clip", start, end, duration, crop, volume, savedAt: new Date().toISOString() });
      localStorage.setItem("clipmaster.finalClips.v1", JSON.stringify(finals));
    } catch { /* ignore */ }
    setSaved(`Clip saved — ${formatTime(start)} to ${formatTime(end)} (${duration}s, 9:16, crop: ${crop}). See it in Export.`);
  };
  return (
    <AppShell title="Clip Editor">
      {clip && <p className="mb-4 text-sm text-gray-400">Editing: <strong className="text-gray-200">{clip.title}</strong> · heuristic score {clip.score}/100</p>}
      {!clip && <p className="mb-4 text-sm text-gray-400">No clip selected — generate one in <a className="text-brand-400" href="/generate">AI Clips</a> first, or trim the demo range below.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-edge bg-panel p-4">
          <h2 className="font-semibold">Trim · Crop · Audio</h2>
          <label className="mt-4 block text-sm">Start: {formatTime(start)}<input type="range" min={0} max={80} step={0.5} value={start} onChange={(e) => setStart(Math.min(+e.target.value, end - 5))} className="w-full" /></label>
          <label className="mt-2 block text-sm">End: {formatTime(end)}<input type="range" min={5} max={92} step={0.5} value={end} onChange={(e) => setEnd(Math.max(+e.target.value, start + 5))} className="w-full" /></label>
          <p className="mt-2 text-sm">Duration: <strong>{duration}s</strong> · Output: 1080×1920 (9:16)</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {(["center", "left", "right"] as const).map((c) => (
              <button key={c} onClick={() => setCrop(c)} className={`rounded-lg border px-3 py-1.5 ${crop === c ? "border-brand-400 bg-brand-600/20 text-brand-400" : "border-edge hover:bg-white/5"}`}>Crop: {c}</button>
            ))}
          </div>
          <label className="mt-4 block text-sm">Volume: {volume}%<input type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(+e.target.value)} className="w-full" /></label>
          {v.errors.map((e) => <p key={e} className="mt-2 text-sm text-red-400">✗ {e}</p>)}
          {v.warnings.map((w) => <p key={w} className="mt-2 text-sm text-yellow-400">⚠ {w}</p>)}
          {v.ok && <p className="mt-2 text-sm text-green-400">✓ Trim is valid.</p>}
          <button onClick={save} disabled={!v.ok} className="mt-4 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold hover:bg-brand-500 disabled:opacity-50">Save clip</button>
          {saved && <p className="mt-2 text-sm text-green-400">{saved}</p>}
          <p className="mt-3 text-xs text-gray-500">Render MP4 in the Export Center (FFmpeg.wasm, browser limits apply). Until then, Export produces SRT + edit decision list.</p>
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Captions</h2>
          <CaptionEditor segments={clip?.sentences.map((s) => ({ start: s.start, end: s.end, text: s.text })) ?? FALLBACK_SEGMENTS} />
        </div>
      </div>
    </AppShell>
  );
}
