/** Validation: files, clips, exports. All checks run before any processing. */

export const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm"];
export const ALLOWED_EXTENSIONS = [".mp4", ".mov", ".webm"];
export const BROWSER_SOFT_LIMIT_MB = 500; // above this: warn, offer smaller-file workflow
export const BROWSER_HARD_LIMIT_MB = 2048;

export interface ValidationResult { ok: boolean; errors: string[]; warnings: string[] }

export function validateVideoFile(file: { name: string; size: number; type: string }): ValidationResult {
  const errors: string[] = []; const warnings: string[] = [];
  const ext = "." + file.name.split(".").pop()?.toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) errors.push(`Unsupported extension "${ext}". Allowed: ${ALLOWED_EXTENSIONS.join(", ")}.`);
  if (file.type && !ALLOWED_VIDEO_TYPES.includes(file.type)) warnings.push(`Unusual MIME type "${file.type}" — the file will be checked again on preview.`);
  const mb = file.size / 1048576;
  if (mb > BROWSER_HARD_LIMIT_MB) errors.push(`File is ${mb.toFixed(0)} MB — over the ${BROWSER_HARD_LIMIT_MB} MB browser limit. Split it or use a shorter source.`);
  else if (mb > BROWSER_SOFT_LIMIT_MB) warnings.push(`Large file (${mb.toFixed(0)} MB). Browser processing may be slow — consider a clip under ${BROWSER_SOFT_LIMIT_MB} MB.`);
  if (file.size === 0) errors.push("File is empty (0 bytes).");
  return { ok: errors.length === 0, errors, warnings };
}

export interface QueueValidation { results: { file: { name: string; size: number; type: string }; result: ValidationResult }[]; accepted: number; rejected: number }

/** Validate a whole multi-file selection at once; never throws on bad input. */
export function validateFileQueue(files: { name: string; size: number; type: string }[]): QueueValidation {
  const results = files.map((file) => ({ file, result: validateVideoFile(file) }));
  return { results, accepted: results.filter((r) => r.result.ok).length, rejected: results.filter((r) => !r.result.ok).length };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function validateClip(c: { start: number; end: number; duration: number }): ValidationResult {
  const errors: string[] = []; const warnings: string[] = [];
  if (c.end <= c.start) errors.push("End time must be after start time.");
  if (c.duration < 5) errors.push("Clip is under 5 s — too short for Shorts/Reels/TikTok.");
  if (c.duration > 180) errors.push("Clip is over 3 minutes — exceeds Shorts/Reels limits.");
  if (c.duration > 60) warnings.push("Over 60 s: YouTube Shorts will not accept it as a Short (use long-form preset).");
  return { ok: errors.length === 0, errors, warnings };
}

/** Processing-job kinds accepted by POST /api/jobs (Phase 11 QA: was any string). */
export const JOB_KINDS = ["transcribe", "clip", "export", "publish", "render"] as const;
export type JobKind = (typeof JOB_KINDS)[number];
export function isValidJobKind(kind: unknown): kind is JobKind {
  return typeof kind === "string" && (JOB_KINDS as readonly string[]).includes(kind);
}

export interface ExportCheck { label: string; pass: boolean; detail: string }
export function validateExport(input: { duration: number; width: number; height: number; hasAudio: boolean; subtitlesSynced: boolean; fileSizeMB: number }): ExportCheck[] {
  return [
    { label: "Duration 5–180 s", pass: input.duration >= 5 && input.duration <= 180, detail: `${input.duration.toFixed(1)} s` },
    { label: "Resolution ≥ 720p", pass: input.height >= 720, detail: `${input.width}×${input.height}` },
    { label: "Aspect ratio 9:16", pass: Math.abs(input.width / input.height - 9 / 16) < 0.02, detail: (input.width / input.height).toFixed(3) },
    { label: "Audio present", pass: input.hasAudio, detail: input.hasAudio ? "Audio track found" : "No audio track detected" },
    { label: "Subtitles in sync", pass: input.subtitlesSynced, detail: input.subtitlesSynced ? "Cues aligned to transcript" : "Subtitle timings missing" },
    { label: "File integrity", pass: input.fileSizeMB > 0, detail: input.fileSizeMB > 0 ? `${input.fileSizeMB.toFixed(1)} MB` : "Empty output" },
  ];
}
