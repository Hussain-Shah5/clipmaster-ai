"use client";
import { useState } from "react";
import { CAPTION_TEMPLATES, toSRT, type CaptionTemplate } from "@/lib/captions";
import type { TranscriptSegment } from "@/lib/clipping-engine";

export default function CaptionEditor({ segments }: { segments: TranscriptSegment[] }) {
  const [text, setText] = useState(segments.map((s) => s.text).join("\n"));
  const [tpl, setTpl] = useState<CaptionTemplate>(CAPTION_TEMPLATES[0]);
  const [color, setColor] = useState("#ffffff");
  const [size, setSize] = useState(42);
  const [downloaded, setDownloaded] = useState("");
  const edited: TranscriptSegment[] = text.split("\n").filter(Boolean).map((t, i) => segments[i] ? { ...segments[i], text: t } : { start: i * 3, end: i * 3 + 3, text: t });
  const downloadSRT = () => {
    const blob = new Blob([toSRT(edited)], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "clipmaster-captions.srt"; a.click();
    URL.revokeObjectURL(a.href); setDownloaded("SRT downloaded.");
  };
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-edge bg-panel p-4">
        <h3 className="font-semibold">Edit captions (manual correction always allowed)</h3>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className="mt-3 w-full rounded-lg border border-edge bg-surface p-3 text-sm" />
        <div className="mt-3 flex flex-wrap gap-2">
          {CAPTION_TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => setTpl(t)} className={`rounded-lg border px-3 py-1.5 text-sm ${tpl.id === t.id ? "border-brand-400 bg-brand-600/20 text-brand-400" : "border-edge hover:bg-white/5"}`}>{t.name}</button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
          <label>Colour <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="ml-1 align-middle" /></label>
          <label>Size <input type="range" min={20} max={64} value={size} onChange={(e) => setSize(+e.target.value)} /> {size}px</label>
          <span className="text-gray-400">{tpl.description}</span>
        </div>
        <button onClick={downloadSRT} className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium hover:bg-brand-500">Download .srt</button>
        {downloaded && <p className="mt-2 text-sm text-green-400">{downloaded}</p>}
      </div>
      <div className="rounded-2xl border border-edge bg-black p-4">
        <h3 className="font-semibold text-gray-300">Preview — {tpl.name}</h3>
        <div className="mt-3 flex aspect-[9/16] max-w-xs flex-col items-center justify-end bg-gradient-to-b from-zinc-800 to-zinc-950 p-4">
          <p style={{ color, fontSize: Math.min(size, 40), fontFamily: tpl.style.font, background: tpl.style.background, textAlign: "center", padding: "4px 8px", borderRadius: 6 }}>
            {edited[0]?.text ?? "Your caption appears here"}
          </p>
          <p className="mt-2 text-xs text-gray-500">Highlighted words use {tpl.style.highlightColor} in the rendered export.</p>
        </div>
      </div>
    </div>
  );
}
