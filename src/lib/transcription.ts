/**
 * Transcription (Phase 5) — pluggable providers, honest capabilities.
 *
 * Providers:
 * 1. import — parses SRT / VTT / plain text / transcript JSON the user supplies.
 *    This is the WORKING path in this phase: real, tested, no model needed.
 * 2. web-speech — the browser's built-in SpeechRecognition (Chrome/Edge).
 *    EXPERIMENTAL and microphone-only: it transcribes LIVE speech from the mic,
 *    it CANNOT transcribe an uploaded audio/video file. Labelled as such in the UI.
 * 3. open-source-model — Whisper via Transformers.js, loaded LAZILY only when
 *    the user clicks it. The model package is NOT bundled (it is hundreds of MB)
 *    and NOT installed in this build, so transcribe() fails gracefully with a
 *    clear message instead of pretending to work. Enable it by installing
 *    @xenova/transformers and a Whisper model; see README.
 *
 * No provider here calls a paid API. Nothing is uploaded to a server.
 */
import type { TranscriptSegment } from "./clipping-engine";

export type TranscriptionSource =
  | { kind: "file"; file: File }
  | { kind: "text"; text: string }
  | { kind: "mic" };

export interface TranscriptionProvider {
  id: string;
  name: string;
  description: string;
  supports: ("file" | "mic" | "text")[];
  /** Transcribe a source into timed segments. Throws a human-readable error when unavailable. */
  transcribe(source: TranscriptionSource): Promise<TranscriptSegment[]>;
  /** Optional: stop an in-progress transcription (e.g. mic listening). */
  cancel?(): void;
}

/* ------------------------------------------------------------------ parsers */

const tsToSeconds = (ts: string): number => {
  const m = ts.trim().replace(",", ".").match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!m) return NaN;
  const h = m[1] ? parseInt(m[1], 10) : 0;
  return h * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
};

/** Parse SRT text into segments. Ignores cue numbers and styling tags. */
export function parseSRT(text: string): TranscriptSegment[] {
  const out: TranscriptSegment[] = [];
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/);
  for (const block of blocks) {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const timeIdx = lines.findIndex((l) => l.includes("-->"));
    if (timeIdx < 0) continue;
    const [a, b] = lines[timeIdx].split("-->").map((s) => s.trim());
    const start = tsToSeconds(a);
    const end = tsToSeconds(b);
    const body = lines.slice(timeIdx + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && body) out.push({ start: +start.toFixed(2), end: +end.toFixed(2), text: body });
  }
  return out.sort((x, y) => x.start - y.start);
}

/** Parse WebVTT text into segments (header + NOTE/Voice spans tolerated). */
export function parseVTT(text: string): TranscriptSegment[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/^WEBVTT[^\n]*\n/, "").replace(/^NOTE[^\n]*(\n(?!\n).*)*/gm, "");
  return parseSRT(cleaned);
}

/**
 * Plain text → timed segments. Sentences are split on punctuation and given
 * estimated timings from word count at ~150 wpm. Timings are ESTIMATES —
 * the UI must say so; they are good enough for clip generation, not for
 * broadcast captions. Manual correction is always allowed.
 */
export function parsePlainText(text: string, wordsPerMinute = 150): TranscriptSegment[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const secsPerWord = 60 / wordsPerMinute;
  const out: TranscriptSegment[] = [];
  let t = 0;
  for (const s of sentences) {
    const words = s.split(/\s+/).length;
    const dur = Math.max(1, +(words * secsPerWord).toFixed(2));
    out.push({ start: +t.toFixed(2), end: +(t + dur).toFixed(2), text: s });
    t += dur + 0.3; // small gap between sentences
  }
  return out;
}

/** Parse transcript JSON: an array of {start,end,text} or {segments: [...]}. */
export function parseTranscriptJSON(text: string): TranscriptSegment[] {
  const data = JSON.parse(text);
  const segs = Array.isArray(data) ? data : data?.segments;
  if (!Array.isArray(segs)) throw new Error("JSON must be an array of segments or an object with a segments array.");
  const out = segs
    .filter((s) => s && typeof s.text === "string" && Number.isFinite(+s.start) && Number.isFinite(+s.end) && +s.end > +s.start)
    .map((s) => ({ start: +(+s.start).toFixed(2), end: +(+s.end).toFixed(2), text: s.text.trim() }));
  if (!out.length) throw new Error("No valid segments found in JSON.");
  return out;
}

/** Auto-detect format from content (SRT/VTT by timestamps, JSON by braces, else plain text). */
export function parseTranscriptText(text: string): { format: "srt" | "vtt" | "json" | "plain"; segments: TranscriptSegment[] } {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("Transcript text is empty.");
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return { format: "json", segments: parseTranscriptJSON(trimmed) };
  if (/^WEBVTT/m.test(trimmed)) return { format: "vtt", segments: parseVTT(trimmed) };
  if (/-->\s*\d/.test(trimmed)) return { format: "srt", segments: parseSRT(trimmed) };
  return { format: "plain", segments: parsePlainText(trimmed) };
}

/** Read a transcript file (.srt/.vtt/.txt/.json) and parse it. */
export async function parseTranscriptFile(file: File): Promise<{ format: string; segments: TranscriptSegment[] }> {
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (!["srt", "vtt", "txt", "json"].includes(ext ?? "")) {
    throw new Error(`Unsupported transcript file ".${ext}". Use .srt, .vtt, .txt or .json.`);
  }
  const text = await file.text();
  return parseTranscriptText(text);
}

/* ---------------------------------------------------------------- providers */

/** Import provider — the working Phase 5 path (file or pasted text). */
export const importProvider: TranscriptionProvider = {
  id: "import",
  name: "Transcript import (SRT / VTT / text / JSON)",
  description: "Parse a transcript you supply. Real and working — no model, no API.",
  supports: ["file", "text"],
  async transcribe(source) {
    if (source.kind === "file") return (await parseTranscriptFile(source.file)).segments;
    if (source.kind === "text") return parseTranscriptText(source.text).segments;
    throw new Error("Import provider cannot transcribe live audio — use a transcript file or pasted text.");
  },
};

type SpeechRecognitionCtor = new () => {
  continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start(): void; stop(): void;
};

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, SpeechRecognitionCtor | undefined>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isWebSpeechSupported(): boolean { return getSpeechRecognitionCtor() !== null; }

/**
 * Web Speech provider — live microphone dictation (Chrome/Edge only).
 * EXPERIMENTAL: results depend on the browser's built-in recogniser, timings
 * are estimated from when each final result arrived, and it cannot process
 * an uploaded file. Never presented as file transcription.
 */
export class WebSpeechProvider implements TranscriptionProvider {
  id = "web-speech";
  name = "Web Speech API — live mic dictation (experimental)";
  description = "Uses your browser's built-in speech recognition on live microphone input. Cannot transcribe uploaded files.";
  supports: ("file" | "mic" | "text")[] = ["mic"];
  private recognition: InstanceType<SpeechRecognitionCtor> | null = null;

  cancel(): void { try { this.recognition?.stop(); } catch { /* ignore */ } this.recognition = null; }

  async transcribe(source: TranscriptionSource): Promise<TranscriptSegment[]> {
    if (source.kind !== "mic") throw new Error("Web Speech transcribes live microphone input only — it cannot process an uploaded file.");
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) throw new Error("Web Speech API is not supported in this browser. Try Chrome or Edge, or import a transcript file instead.");
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const segments: TranscriptSegment[] = [];
      const rec = new Ctor();
      this.recognition = rec;
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = "en-US";
      const finish = () => { this.recognition = null; resolve(segments); };
      rec.onresult = (e) => {
        const now = (Date.now() - startedAt) / 1000;
        for (let i = 0; i < e.results.length; i++) {
          const r = e.results[i];
          if (!r.isFinal) continue;
          const text = r[0].transcript.trim();
          if (!text) continue;
          const start = Math.max(0, now - 3);
          const prev = segments[segments.length - 1];
          if (prev && text === prev.text) continue; // browser may repeat the last final result
          segments.push({ start: +start.toFixed(2), end: +now.toFixed(2), text });
        }
      };
      rec.onerror = (e) => { this.recognition = null; reject(new Error(`Microphone recognition failed (${e.error}). Check mic permission, or import a transcript instead.`)); };
      rec.onend = () => finish();
      try { rec.start(); } catch (err) { this.recognition = null; reject(err instanceof Error ? err : new Error("Could not start microphone recognition.")); }
      // Safety cap: 3 minutes of listening, then resolve with what was captured.
      setTimeout(() => { if (this.recognition) { try { rec.stop(); } catch { /* ignore */ } } }, 180_000);
    });
  }
}

/**
 * Open-source model provider (Whisper via Transformers.js) — LAZY STUB.
 *
 * The model is NOT bundled and NOT installed: Whisper weights are hundreds of
 * MB and would break the zero-budget, fast-loading build. transcribe() attempts
 * a runtime-only dynamic import (webpackIgnore) and, when the package is absent
 * (the expected state in this build), fails with a clear, actionable message.
 * This is deliberately NOT presented as working transcription.
 */
export class OpenSourceModelProvider implements TranscriptionProvider {
  id = "open-source-model";
  name = "Open-source model — Whisper in-browser (not installed)";
  description = "Whisper via Transformers.js, loaded only on demand. Not bundled in this build; see the error message for how to enable it.";
  supports: ("file" | "mic" | "text")[] = ["file"];

  async transcribe(source: TranscriptionSource): Promise<TranscriptSegment[]> {
    if (source.kind !== "file") throw new Error("The open-source model provider works from an audio/video file.");
    try {
      // Runtime-only import: webpack must NOT try to resolve/bundle this at build time.
      // Non-literal specifier keeps TS/webpack from resolving it statically.
      const specifier = "@xenova/transformers";
      const mod = await import(/* webpackIgnore: true */ specifier);
      void mod;
      throw new Error("Transformers.js is present, but no Whisper model is configured yet. Wire a model (e.g. Xenova/whisper-tiny) in src/lib/transcription.ts before using this provider.");
    } catch (err) {
      if (err instanceof Error && /not configured yet/.test(err.message)) throw err;
      throw new Error(
        "Whisper model is not available in this build: @xenova/transformers is not installed and model weights are not bundled (hundreds of MB). " +
        "To enable it, run `npm install @xenova/transformers`, add a Whisper model, and rebuild. " +
        "Meanwhile, use Transcript import — it works today with no model and no API.",
      );
    }
  }
}

export const providers: TranscriptionProvider[] = [
  importProvider,
  new WebSpeechProvider(),
  new OpenSourceModelProvider(),
];
