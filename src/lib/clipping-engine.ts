/**
 * ClipMaster AI — clipping engine (rule-based, Phase 1).
 *
 * IMPORTANT: scores are a TRANSPARENT HEURISTIC over transcript text
 * (length fit, keyword hits, questions, numbers, emotion words).
 * They are NOT predictions of virality, reach, or views. Every candidate
 * carries its full breakdown so the user can see exactly why it scored.
 *
 * Pluggable design: a future TranscriptionProvider / HighlightProvider
 * (e.g. in-browser Whisper) implements the same interfaces and replaces
 * these rule-based functions without touching the UI.
 */

export interface TranscriptSegment { start: number; end: number; text: string }
export interface Sentence { text: string; start: number; end: number; wordCount: number }
export interface ScoreBreakdown {
  base: number; length: number; keywords: number; question: number;
  exclamation: number; numbers: number; emotion: number; total: number;
}
export interface ScoredSentence extends Sentence { score: number; breakdown: ScoreBreakdown; reasons: string[] }
export interface ClipCandidate {
  id: string; start: number; end: number; duration: number;
  excerpt: string; title: string; explanation: string;
  score: number; breakdown: ScoreBreakdown; sentences: Sentence[];
}

export interface EngineOptions {
  minDuration?: number; // seconds, default 15
  maxDuration?: number; // seconds, default 60
  maxClips?: number;    // default 5
}

const KEYWORDS = ["how to", "secret", "mistake", "free", "never", "always", "best", "worst", "why", "stop", "start", "easy", "proven", "amazing", "insane", "truth"];
const EMOTION_WORDS = ["love", "hate", "crazy", "unbelievable", "shocking", "incredible", "terrible", "brilliant", "wow", "huge", "massive", "game changer"];

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Split transcript segments into sentences on . ! ? boundaries (keeps timings). */
export function splitIntoSentences(segments: TranscriptSegment[]): Sentence[] {
  const out: Sentence[] = [];
  for (const seg of segments) {
    const parts = seg.text.split(/(?<=[.!?])\s+/);
    const span = Math.max(0.01, seg.end - seg.start);
    const per = span / Math.max(1, parts.length);
    parts.forEach((p, i) => {
      const text = p.trim();
      if (!text) return;
      out.push({
        text,
        start: +(seg.start + i * per).toFixed(2),
        end: +(seg.start + (i + 1) * per).toFixed(2),
        wordCount: text.split(/\s+/).length,
      });
    });
  }
  return out;
}

/** Transparent heuristic score for one sentence. */
export function scoreSentence(s: Sentence): { score: number; breakdown: ScoreBreakdown; reasons: string[] } {
  const lower = s.text.toLowerCase();
  const reasons: string[] = [];
  const b: ScoreBreakdown = { base: 40, length: 0, keywords: 0, question: 0, exclamation: 0, numbers: 0, emotion: 0, total: 0 };

  if (s.wordCount >= 8 && s.wordCount <= 25) { b.length = 15; reasons.push("Ideal sentence length (8–25 words)"); }
  else if (s.wordCount >= 5 && s.wordCount < 8) { b.length = 7; reasons.push("Short, punchy sentence"); }

  const kwHits = KEYWORDS.filter((k) => lower.includes(k));
  if (kwHits.length) { b.keywords = Math.min(18, kwHits.length * 6); reasons.push(`Hook keywords: ${kwHits.slice(0, 3).join(", ")}`); }
  if (/\?/.test(s.text)) { b.question = 10; reasons.push("Asks a question (curiosity hook)"); }
  if (/!/.test(s.text)) { b.exclamation = 8; reasons.push("Exclamation (high energy)"); }
  if (/\d/.test(s.text)) { b.numbers = 6; reasons.push("Contains a number (concrete detail)"); }
  const emHits = EMOTION_WORDS.filter((w) => lower.includes(w));
  if (emHits.length) { b.emotion = Math.min(10, emHits.length * 5); reasons.push(`Emotional language: ${emHits.slice(0, 2).join(", ")}`); }

  b.total = clamp(b.base + b.length + b.keywords + b.question + b.exclamation + b.numbers + b.emotion, 0, 100);
  return { score: b.total, breakdown: b, reasons };
}

/** Suggest a short title from the strongest sentence — derived, never invented. */
export function suggestTitle(text: string): string {
  const clean = text.replace(/^[“"']+|[”"'.!?]+$/g, "").trim();
  const words = clean.split(/\s+/).slice(0, 8).join(" ");
  const titled = words.charAt(0).toUpperCase() + words.slice(1);
  return titled.length > 60 ? titled.slice(0, 57).trim() + "…" : titled;
}

/** Merge consecutive sentences into 15–60 s windows, score, dedupe overlaps. */
export function findCandidates(segments: TranscriptSegment[], opts: EngineOptions = {}): ClipCandidate[] {
  const minD = opts.minDuration ?? 15;
  const maxD = opts.maxDuration ?? 60;
  const maxClips = opts.maxClips ?? 5;
  const sentences = splitIntoSentences(segments);
  if (!sentences.length) return [];

  const scored: ScoredSentence[] = sentences.map((s) => ({ ...s, ...scoreSentence(s) }));
  const windows: ClipCandidate[] = [];

  for (let i = 0; i < scored.length; i++) {
    const group: ScoredSentence[] = [scored[i]];
    let j = i;
    while (j + 1 < scored.length && scored[j + 1].end - scored[i].start <= maxD) { j++; group.push(scored[j]); }
    const start = group[0].start;
    const end = group[group.length - 1].end;
    const duration = +(end - start).toFixed(2);
    if (duration < minD) continue;
    const avg = group.reduce((a, g) => a + g.score, 0) / group.length;
    const best = [...group].sort((a, b) => b.score - a.score)[0];
    const score = Math.round(clamp(avg * 0.6 + best.score * 0.4, 0, 100));
    const breakdown = best.breakdown;
    const reasons = Array.from(new Set(group.flatMap((g) => g.reasons))).slice(0, 4);
    windows.push({
      id: `clip-${i}-${Math.round(start)}`,
      start, end, duration,
      excerpt: group.map((g) => g.text).join(" "),
      title: suggestTitle(best.text),
      explanation: `Heuristic score ${score}/100 — ${reasons.join("; ") || "steady pacing"}. (Rule-based only, not a virality prediction.)`,
      score, breakdown, sentences: group,
    });
  }

  return dedupeCandidates(windows).slice(0, maxClips);
}

/** Sort by score desc; drop a candidate if >50% of it overlaps a better one. */
export function dedupeCandidates(cands: ClipCandidate[]): ClipCandidate[] {
  const sorted = [...cands].sort((a, b) => b.score - a.score);
  const kept: ClipCandidate[] = [];
  for (const c of sorted) {
    const overlaps = kept.some((k) => {
      const overlap = Math.max(0, Math.min(c.end, k.end) - Math.max(c.start, k.start));
      return overlap / Math.max(1, c.duration) > 0.5;
    });
    if (!overlaps) kept.push(c);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/** Browser-only: read video metadata via a <video> element (no upload). */
export function readVideoMetadata(file: File): Promise<{ duration: number; width: number; height: number; sizeMB: number; name: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      const meta = { duration: +v.duration.toFixed(2), width: v.videoWidth, height: v.videoHeight, sizeMB: +(file.size / 1048576).toFixed(2), name: file.name };
      URL.revokeObjectURL(url);
      resolve(meta);
    };
    v.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read video metadata — file may be corrupt or unsupported.")); };
    v.src = url;
  });
}

export function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}
