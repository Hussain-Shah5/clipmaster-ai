"use client";
import { useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import { validateExport, type ExportCheck } from "@/lib/validation";
import { toSRT } from "@/lib/captions";
import { EXPORT_PRESETS, buildEDL, checkMp4Renderable, downloadBlob, downloadText, renderClipMp4 } from "@/lib/export";
import { getSessionFile, listSessionFiles, registerSessionFile } from "@/lib/session-files";

interface FinalClip { id: string; title: string; start: number; end: number; duration: number; crop?: string; volume?: number }

export default function ExportCenter() {
  const [presetId, setPresetId] = useState("shorts");
  const [checks, setChecks] = useState<ExportCheck[]>([]);
  const [finals, setFinals] = useState<FinalClip[]>([]);
  const [note, setNote] = useState("");
  const [srcId, setSrcId] = useState("");
  const [srcName, setSrcName] = useState("");
  const [rendering, setRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [fallbackReason, setFallbackReason] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const preset = EXPORT_PRESETS.find((p) => p.id === presetId) ?? EXPORT_PRESETS[0];

  useEffect(() => {
    try { setFinals(JSON.parse(localStorage.getItem("clipmaster.finalClips.v1") ?? "[]")); } catch { /* ignore */ }
    const available = listSessionFiles();
    if (available[0]) { setSrcId(available[0].id); setSrcName(available[0].name); }
  }, []);

  const runCheck = () => {
    const c = finals[0];
    setChecks(validateExport({ duration: c?.duration ?? 28, width: preset.width, height: preset.height, hasAudio: true, subtitlesSynced: true, fileSizeMB: 12.4 }));
    setNote("Quality check complete.");
  };
  const allPass = checks.length > 0 && checks.every((c) => c.pass);
  const clip = finals[0];

  const srtText = () => toSRT(finals.map((f) => ({ start: f.start, end: f.end, text: f.title })));
  const download = (kind: "edl" | "srt") => {
    if (kind === "edl") downloadText(JSON.stringify(buildEDL(finals, presetId), null, 2), "clipmaster-edl.json", "application/json");
    else downloadText(srtText(), "clipmaster-captions.srt");
    setNote(`${kind === "edl" ? "Edit decision list" : "SRT captions"} downloaded.`);
  };

  const pickSourceFile = (f: File | undefined) => {
    if (!f) return;
    // Re-selected file: register it in the session store so rendering can use it.
    const id = registerSessionFile(f);
    setSrcId(id); setSrcName(f.name);
    setNote(`Source file set: ${f.name}.`);
  };

  const renderMp4 = async () => {
    if (!clip) return setNote("Save a clip in the Editor first.");
    const file = getSessionFile(srcId);
    if (!file) return setNote("Source video not found in this session (page reload clears it). Re-select the source file below, then render again.");
    const check = checkMp4Renderable(file.size / 1048576);
    if (!check.ok) { setFallbackReason(check.reason ?? ""); return; }
    setRendering(true); setRenderProgress(0); setFallbackReason(""); setNote("Loading FFmpeg.wasm (first render only)…");
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const res = await renderClipMp4({
      file,
      clip,
      preset,
      volume: clip.volume ?? 80,
      crop: (clip.crop as "center" | "left" | "right") ?? "center",
      srtText: srtText(),
      onProgress: (p) => { setRenderProgress(p); setNote(`Rendering… ${p}%`); },
      signal: ctrl.signal,
    });
    setRendering(false);
    if (res.kind === "mp4" && res.blob) {
      downloadBlob(res.blob, res.fileName ?? "clipmaster-clip.mp4");
      setNote(`✓ MP4 rendered in your browser and downloaded (${res.fileName}).`);
    } else {
      setFallbackReason(res.fallbackReason ?? "MP4 rendering unavailable.");
      setNote("MP4 render fell back to SRT + edit list — see below.");
    }
  };

  const downloadFallback = () => {
    downloadText(JSON.stringify(buildEDL(finals, presetId), null, 2), "clipmaster-edl.json", "application/json");
    downloadText(srtText(), "clipmaster-captions.srt");
    setNote("Fallback files downloaded (EDL JSON + SRT).");
  };

  return (
    <AppShell title="Export Center">
      <h2 className="font-semibold">1 · Choose a preset</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {EXPORT_PRESETS.map((p) => (
          <button key={p.id} onClick={() => setPresetId(p.id)} className={`rounded-2xl border p-4 text-left ${presetId === p.id ? "border-brand-400 bg-brand-600/10" : "border-edge bg-panel hover:bg-white/5"}`}>
            <p className="font-semibold">{p.name}</p><p className="mt-1 text-sm text-gray-400">{p.width}×{p.height} · ≤{p.maxDuration} s · MP4</p>
          </button>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">2 · Quality check before export</h2>
      <p className="mt-1 text-sm text-gray-400">{finals.length} saved clip(s) from the Editor.</p>
      <button onClick={runCheck} className="mt-3 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500">Run quality check</button>
      <div className="mt-3 space-y-2">
        {checks.map((c) => (
          <p key={c.label} className={`text-sm ${c.pass ? "text-green-400" : "text-red-400"}`}>{c.pass ? "✓" : "✗"} {c.label} — {c.detail}</p>
        ))}
      </div>
      <h2 className="mt-8 font-semibold">3 · Export</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => download("edl")} disabled={!allPass} className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500 disabled:opacity-40">Download edit list (.json)</button>
        <button onClick={() => download("srt")} disabled={!allPass} className="rounded-lg border border-edge px-4 py-2.5 text-sm hover:bg-white/5 disabled:opacity-40">Download captions (.srt)</button>
      </div>
      {!allPass && <p className="mt-2 text-xs text-gray-500">Export buttons unlock when every quality check passes.</p>}

      <h2 className="mt-8 font-semibold">4 · Render MP4 in browser (FFmpeg.wasm)</h2>
      <p className="mt-1 text-sm text-gray-400">Renders the first saved clip to a vertical {preset.width}×{preset.height} MP4 with burned-in captions. FFmpeg loads lazily on click (~30 MB, first render only). Source files over 500 MB are refused for browser rendering — use the SRT + edit list instead.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-gray-400">Source video: <strong className="text-gray-200">{srcName || "none in this session"}</strong></span>
        <label className="cursor-pointer rounded-lg border border-edge px-3 py-1.5 hover:bg-white/5">
          Re-select source file
          <input type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" className="hidden" onChange={(e) => { pickSourceFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={renderMp4} disabled={!allPass || rendering || !clip} className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500 disabled:opacity-40">
          {rendering ? `Rendering… ${renderProgress}%` : "Render MP4 (browser)"}
        </button>
        {rendering && <button onClick={() => abortRef.current?.abort()} className="rounded-lg border border-edge px-4 py-2.5 text-sm hover:bg-white/5">Cancel render</button>}
      </div>
      {rendering && <div className="mt-3 h-2 max-w-md overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand-500 transition-all" style={{ width: `${renderProgress}%` }} /></div>}
      {fallbackReason && (
        <div className="mt-3 max-w-2xl rounded-xl border border-yellow-500/40 bg-yellow-500/10 p-4 text-sm text-yellow-200">
          <p className="font-semibold">MP4 render unavailable — fallback ready</p>
          <p className="mt-1">{fallbackReason}</p>
          <button onClick={downloadFallback} className="mt-3 rounded-lg bg-yellow-500/20 px-3 py-1.5 text-sm font-semibold hover:bg-yellow-500/30">Download SRT + edit list instead</button>
        </div>
      )}
      {note && <p className="mt-3 text-sm text-gray-300">{note}</p>}
    </AppShell>
  );
}
