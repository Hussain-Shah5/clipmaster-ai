/** Caption engine: SRT/VTT generation, templates, word highlighting. */
import type { TranscriptSegment } from "./clipping-engine";

export interface CaptionStyle {
  font: string; fontSize: number; color: string; highlightColor: string;
  background: string; position: "bottom" | "middle" | "top";
}
export interface CaptionTemplate { id: string; name: string; description: string; style: CaptionStyle }

export const CAPTION_TEMPLATES: CaptionTemplate[] = [
  { id: "bold-pop", name: "Bold Pop", description: "Big white text, yellow highlight, bottom-center.", style: { font: "Arial Black", fontSize: 42, color: "#ffffff", highlightColor: "#facc15", background: "rgba(0,0,0,0.55)", position: "bottom" } },
  { id: "clean-minimal", name: "Clean Minimal", description: "Small clean sans-serif, subtle background.", style: { font: "Inter, Arial", fontSize: 30, color: "#ffffff", highlightColor: "#a78bfa", background: "rgba(0,0,0,0.35)", position: "bottom" } },
  { id: "karaoke", name: "Karaoke", description: "Word-by-word highlight, middle of frame.", style: { font: "Arial Black", fontSize: 48, color: "#e5e7eb", highlightColor: "#22c55e", background: "transparent", position: "middle" } },
  { id: "news-ticker", name: "News Ticker", description: "Compact caption bar, top of frame.", style: { font: "Arial", fontSize: 26, color: "#ffffff", highlightColor: "#f97316", background: "rgba(15,17,21,0.85)", position: "top" } },
];

const ts = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = (s % 60).toFixed(3);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${sec.padStart(6, "0")}`;
};

export function toSRT(segments: TranscriptSegment[]): string {
  return segments.map((s, i) => `${i + 1}\n${ts(s.start).replace(".", ",")} --> ${ts(s.end).replace(".", ",")}\n${s.text}\n`).join("\n");
}
export function toVTT(segments: TranscriptSegment[]): string {
  return "WEBVTT\n\n" + segments.map((s) => `${ts(s.start)} --> ${ts(s.end)}\n${s.text}\n`).join("\n");
}
/** Split segments into word-level cues for karaoke-style highlighting. */
export function wordCues(segments: TranscriptSegment[]): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  for (const s of segments) {
    const words = s.text.split(/\s+/).filter(Boolean);
    const span = Math.max(0.01, s.end - s.start) / words.length;
    words.forEach((w, i) => out.push({ text: w, start: +(s.start + i * span).toFixed(2), end: +(s.start + (i + 1) * span).toFixed(2) }));
  }
  return out;
}
