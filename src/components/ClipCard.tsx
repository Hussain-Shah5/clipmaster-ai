"use client";
import type { ClipCandidate } from "@/lib/clipping-engine";
import { formatTime } from "@/lib/clipping-engine";

export default function ClipCard({ clip, selected, onSelect, onEdit }: { clip: ClipCandidate; selected?: boolean; onSelect?: () => void; onEdit?: () => void }) {
  return (
    <article className={`rounded-2xl border p-4 ${selected ? "border-brand-400 bg-brand-600/10" : "border-edge bg-panel"}`}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold">{clip.title}</h3>
        <span className="shrink-0 rounded-full bg-brand-600/20 px-2 py-0.5 text-xs font-bold text-brand-400">{clip.score}/100</span>
      </div>
      <p className="mt-1 text-sm text-gray-400">{formatTime(clip.start)} – {formatTime(clip.end)} · {clip.duration}s</p>
      <p className="mt-2 text-sm leading-relaxed text-gray-300">“{clip.excerpt}”</p>
      <p className="mt-2 text-xs text-gray-500">{clip.explanation}</p>
      <details className="mt-2 text-xs text-gray-400">
        <summary className="cursor-pointer text-gray-300">Score breakdown — {clip.score}/100 (heuristic, not a virality prediction)</summary>
        <ul className="mt-2 space-y-1 pl-2">
          <li>Base: {clip.breakdown.base}</li>
          <li>Length fit: +{clip.breakdown.length}</li>
          <li>Hook keywords: +{clip.breakdown.keywords}</li>
          <li>Question: +{clip.breakdown.question}</li>
          <li>Exclamation: +{clip.breakdown.exclamation}</li>
          <li>Numbers: +{clip.breakdown.numbers}</li>
          <li>Emotion words: +{clip.breakdown.emotion}</li>
        </ul>
      </details>
      <div className="mt-3 flex gap-2">
        {onSelect && <button onClick={onSelect} className="rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">{selected ? "Selected ✓" : "Select"}</button>}
        {onEdit && <button onClick={onEdit} className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium hover:bg-brand-500">Open in Editor</button>}
      </div>
    </article>
  );
}
