/**
 * Export engine (Phases 7–9) — browser MP4 rendering via FFmpeg.wasm, with
 * an honest SRT + EDL fallback.
 *
 * How it works:
 * - @ffmpeg/ffmpeg is imported DYNAMICALLY, only when the user clicks
 *   "Render MP4". It never enters the main bundle, and the app works fully
 *   without it (SRT + EDL export).
 * - The FFmpeg core (wasm) loads from a CDN at render time. If the CDN is
 *   unreachable (offline / blocked) or the file is too large for browser
 *   memory, rendering fails gracefully and the caller gets the fallback
 *   (SRT captions + edit decision list JSON) with a clear explanation.
 * - Output is 9:16 (1080×1920) for Shorts/Reels/TikTok presets, 16:9 for
 *   long-form. Crop position (center/left/right), volume and burned-in
 *   subtitles are applied in the filter chain.
 * - Rendering is cancellable (AbortSignal → ffmpeg.terminate()) and reports
 *   progress; the UI never freezes because FFmpeg runs in a worker.
 *
 * Limits (stated, not hidden): files >500 MB are refused for MP4 rendering
 * (browser memory), >2 GB are refused at upload already. Multithreaded
 * encoding needs cross-origin isolation; without it the single-thread core
 * is used and rendering is slower.
 */

export interface ExportPreset { id: string; name: string; width: number; height: number; maxDuration: number }
export const EXPORT_PRESETS: ExportPreset[] = [
  { id: "shorts", name: "YouTube Shorts", width: 1080, height: 1920, maxDuration: 60 },
  { id: "reels", name: "Instagram Reels", width: 1080, height: 1920, maxDuration: 90 },
  { id: "tiktok", name: "TikTok", width: 1080, height: 1920, maxDuration: 180 },
  { id: "longform", name: "Long-form (16:9)", width: 1920, height: 1080, maxDuration: 3600 },
];

export const MP4_RENDER_SOFT_LIMIT_MB = 500; // above this: refuse MP4 render, offer SRT+EDL
export const FFMPEG_CORE_VERSION = "0.12.6";
export const FFMPEG_CORE_URL = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/esm/ffmpeg-core.js`;
export const FFMPEG_WASM_URL = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/esm/ffmpeg-core.wasm`;

export interface RenderRequest {
  clip: { start: number; end: number; duration: number; title: string };
  preset: ExportPreset;
  volume?: number; // 0–100, default 80
  crop?: "center" | "left" | "right";
  srtText?: string; // burned-in subtitles when provided
}

export interface RenderCheck { ok: boolean; reason?: string }

/** Decide whether an MP4 render should even be attempted for this file size. Pure/testable. */
export function checkMp4Renderable(fileSizeMB: number): RenderCheck {
  if (!Number.isFinite(fileSizeMB) || fileSizeMB <= 0) return { ok: false, reason: "No source file selected." };
  if (fileSizeMB > MP4_RENDER_SOFT_LIMIT_MB) {
    return { ok: false, reason: `Source is ${fileSizeMB.toFixed(0)} MB — too large for in-browser rendering (limit ${MP4_RENDER_SOFT_LIMIT_MB} MB). Use the SRT + edit-list export and render on a desktop editor, or use a shorter/smaller source file.` };
  }
  return { ok: true };
}

/** Build the FFmpeg filter chain for a 9:16 (or 16:9) vertical crop + scale. Pure/testable. */
export function buildCropFilter(preset: ExportPreset, crop: "center" | "left" | "right" = "center"): string {
  const targetAspect = preset.width / preset.height;
  if (preset.id === "longform") return `scale=${preset.width}:${preset.height}:force_original_aspect_ratio=decrease,pad=${preset.width}:${preset.height}:(ow-iw)/2:(oh-ih)/2`;
  const x = crop === "left" ? "0" : crop === "right" ? "iw-ih*9/16" : "(iw-ih*9/16)/2";
  void targetAspect;
  return `crop=ih*9/16:ih:${x}:0,scale=${preset.width}:${preset.height}`;
}

/** Build the full FFmpeg argument list for one clip render. Pure/testable. */
export function buildFfmpegArgs(req: RenderRequest): string[] {
  const volume = (req.volume ?? 80) / 100;
  const filters: string[] = [buildCropFilter(req.preset, req.crop ?? "center")];
  if (req.srtText) filters.push(`subtitles=subs.srt:force_style='Fontsize=42,PrimaryColour=&Hffffff&,OutlineColour=&H80000000&,Bold=1,Alignment=2'`);
  const args = [
    "-ss", String(req.clip.start),
    "-to", String(req.clip.end),
    "-i", "input.mp4",
    "-vf", filters.join(","),
    "-af", `volume=${volume}`,
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    "-y", "output.mp4",
  ];
  return args;
}

/** Build the edit decision list (EDL) — the fallback export when MP4 render is unavailable. */
export function buildEDL(clips: { id: string; title: string; start: number; end: number; duration: number }[], presetId: string): Record<string, unknown> {
  return {
    app: "clipmaster-ai",
    version: "0.2.0",
    preset: presetId,
    generatedAt: new Date().toISOString(),
    note: "Edit decision list — render with FFmpeg (desktop or FFmpeg.wasm) or import into your editor.",
    clips: clips.map((c) => ({ id: c.id, title: c.title, start: c.start, end: c.end, duration: c.duration })),
  };
}

export interface RenderResult {
  kind: "mp4" | "fallback";
  blob?: Blob;
  fileName?: string;
  /** Set when kind === "fallback": why MP4 was not produced + what to do instead. */
  fallbackReason?: string;
  fallback?: { edl: Record<string, unknown>; srt: string };
}

export interface RenderOptions extends RenderRequest {
  file: File;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * Render one clip to MP4 in the browser. On any failure (FFmpeg can't load,
 * CDN unreachable, file too large, user cancels) returns the SRT + EDL
 * fallback instead of throwing — the caller always has something to download.
 */
export async function renderClipMp4(opts: RenderOptions): Promise<RenderResult> {
  const sizeMB = opts.file.size / 1048576;
  const check = checkMp4Renderable(sizeMB);
  const fallback = (reason: string): RenderResult => ({
    kind: "fallback",
    fallbackReason: reason,
    fallback: {
      edl: buildEDL([{ id: "clip-1", title: opts.clip.title, start: opts.clip.start, end: opts.clip.end, duration: opts.clip.duration }], opts.preset.id),
      srt: opts.srtText ?? "",
    },
  });
  if (!check.ok) return fallback(check.reason ?? "MP4 rendering unavailable.");
  if (opts.signal?.aborted) return fallback("Rendering was cancelled before it started.");

  try {
    // Lazy: FFmpeg.wasm (~30 MB incl. core) loads only now, never in the main bundle.
    const { FFmpeg } = await import("@ffmpeg/ffmpeg");
    const { fetchFile } = await import("@ffmpeg/util");
    const ffmpeg = new FFmpeg();
    ffmpeg.on("progress", ({ progress }: { progress: number }) => {
      opts.onProgress?.(Math.min(100, Math.round(progress * 100)));
    });
    if (opts.signal) {
      opts.signal.addEventListener("abort", () => { try { ffmpeg.terminate(); } catch { /* ignore */ } }, { once: true });
    }
    await ffmpeg.load({ coreURL: FFMPEG_CORE_URL, wasmURL: FFMPEG_WASM_URL });
    if (opts.signal?.aborted) return fallback("Rendering was cancelled.");
    await ffmpeg.writeFile("input.mp4", await fetchFile(opts.file));
    if (opts.srtText) await ffmpeg.writeFile("subs.srt", opts.srtText);
    await ffmpeg.exec(buildFfmpegArgs(opts));
    if (opts.signal?.aborted) return fallback("Rendering was cancelled.");
    const data = await ffmpeg.readFile("output.mp4");
    const bytes = typeof data === "string" ? new TextEncoder().encode(data) : (data as Uint8Array);
    if (!bytes.length) return fallback("FFmpeg finished but produced an empty file. Use the SRT + edit-list export instead.");
    try { ffmpeg.terminate(); } catch { /* ignore */ }
    return { kind: "mp4", blob: new Blob([bytes.buffer as ArrayBuffer], { type: "video/mp4" }), fileName: `clipmaster-${opts.preset.id}-${Math.round(opts.clip.start)}s.mp4` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return fallback(
      `Browser MP4 rendering is unavailable right now (${msg}). This usually means the FFmpeg core could not load (offline or CDN blocked). ` +
      `Your SRT captions + edit list are ready below — render them in any desktop editor, or retry when back online.`,
    );
  }
}

/** Download helper: trigger a browser download of a Blob or text. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = fileName; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function downloadText(text: string, fileName: string, mime = "text/plain"): void {
  downloadBlob(new Blob([text], { type: mime }), fileName);
}
