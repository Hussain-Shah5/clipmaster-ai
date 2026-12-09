/**
 * Link import (0.3.1) — classify a pasted video URL before doing anything.
 *
 * The old Import page accepted any https URL and showed "Import saved as a
 * draft project", even for a YouTube watch link, although it never fetched a
 * single video byte. That silently misled users into thinking the video was
 * imported. This module makes the distinction explicit and testable:
 *
 * - "platform-blocked": YouTube / TikTok / Instagram watch/share links.
 *   ClipMaster never downloads videos from other platforms — the platforms
 *   block it, and unauthorised downloads are not supported. No downloader,
 *   no yt-dlp, no bypass code exists anywhere in this repo.
 * - "direct-file": a URL pointing at an actual video file (.mp4/.mov/.webm).
 *   Only these can be fetched in the browser (see fetchDirectVideoFile).
 * - "other": anything else — not a recognisable video link.
 */
import { ALLOWED_EXTENSIONS, ALLOWED_VIDEO_TYPES, BROWSER_HARD_LIMIT_MB, BROWSER_SOFT_LIMIT_MB, validateVideoFile } from "./validation";

export type LinkKind = "platform-blocked" | "direct-file" | "other";
export type PlatformName = "YouTube" | "TikTok" | "Instagram";

export interface LinkClassification {
  kind: LinkKind;
  platform?: PlatformName;
  reason: string;
}

const VIDEO_EXTENSIONS = [".mp4", ".mov", ".webm"] as const;

function hostOf(u: URL): string {
  return u.hostname.toLowerCase().replace(/^www\./, "");
}

function detectPlatform(u: URL): PlatformName | undefined {
  const host = hostOf(u);
  const path = u.pathname.toLowerCase();
  if (host === "youtu.be" || host.endsWith(".youtu.be")) return "YouTube";
  if (host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtube-nocookie.com" || host.endsWith(".youtube-nocookie.com")) return "YouTube";
  if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "TikTok";
  if (host === "instagram.com" || host.endsWith(".instagram.com")) {
    if (path.startsWith("/reel/") || path.startsWith("/reels/") || path.startsWith("/p/") || path.startsWith("/tv/")) return "Instagram";
    return "Instagram";
  }
  return undefined;
}

/** Pure classifier: no network, safe to unit-test. Never throws on bad input. */
export function classifyVideoLink(raw: string): LinkClassification {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { kind: "other", reason: "That is not a valid URL. Paste a full link starting with https://" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { kind: "other", reason: "Only http(s) links are accepted." };
  }
  const platform = detectPlatform(u);
  if (platform) {
    return {
      kind: "platform-blocked",
      platform,
      reason: `${platform} links cannot be clipped directly. ClipMaster never downloads videos from other platforms — ${platform} blocks downloads, and unauthorised downloads are not supported.`,
    };
  }
  const path = u.pathname.toLowerCase();
  if (VIDEO_EXTENSIONS.some((ext) => path.endsWith(ext))) {
    return { kind: "direct-file", reason: "Direct video file link — this can be fetched in your browser." };
  }
  return { kind: "other", reason: "This link does not point to a video file. Paste a direct .mp4 / .mov / .webm link, or upload the video file instead." };
}

export function isDirectVideoContentType(contentType: string | null): boolean {
  if (!contentType) return false;
  const ct = contentType.split(";")[0].trim().toLowerCase();
  return ct.startsWith("video/") || ALLOWED_VIDEO_TYPES.includes(ct);
}

export function mimeToExtension(contentType: string | null): string {
  const ct = (contentType ?? "").split(";")[0].trim().toLowerCase();
  if (ct === "video/mp4") return ".mp4";
  if (ct === "video/quicktime") return ".mov";
  if (ct === "video/webm") return ".webm";
  return ".mp4";
}

export function fileNameFromUrl(raw: string, contentType: string | null): string {
  try {
    const u = new URL(raw);
    const base = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "");
    if (base && ALLOWED_EXTENSIONS.some((ext) => base.toLowerCase().endsWith(ext))) return base;
    if (base) return `${base.replace(/\.[^.]+$/, "")}${mimeToExtension(contentType)}`;
  } catch { /* fall through */ }
  return `imported-video${mimeToExtension(contentType)}`;
}

export interface FetchDirectVideoResult {
  file: File;
  warnings: string[];
}

/**
 * Fetch a direct video-file URL in the browser with real progress.
 * Throws a plain-language Error on: network/CORS failure, HTTP error,
 * non-video Content-Type, empty body, or the 2 GB browser limit.
 * A Content-Length above the soft limit only warns; above the hard limit
 * it refuses before downloading the whole file.
 */
export async function fetchDirectVideoFile(
  raw: string,
  onProgress?: (loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<FetchDirectVideoResult> {
  let res: Response;
  try {
    res = await fetch(raw, { signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new Error(
      "Could not fetch that link — the host blocked the request (CORS) or is unreachable. Download the video file yourself and upload it on the Upload page instead.",
    );
  }
  if (!res.ok) {
    throw new Error(`That link returned HTTP ${res.status} (${res.statusText || "error"}). Check the link, or upload the video file instead.`);
  }
  const contentType = res.headers.get("content-type");
  if (contentType && !isDirectVideoContentType(contentType) && !contentType.toLowerCase().startsWith("application/octet-stream")) {
    throw new Error(`That link is not a video file (server says: ${contentType}). Paste a direct .mp4 / .mov / .webm link instead.`);
  }
  const total = Number(res.headers.get("content-length") ?? 0);
  if (total > BROWSER_HARD_LIMIT_MB * 1048576) {
    throw new Error(`That video is over the ${BROWSER_HARD_LIMIT_MB} MB browser limit. Use a shorter or smaller file.`);
  }
  const warnings: string[] = [];
  if (total > BROWSER_SOFT_LIMIT_MB * 1048576) {
    warnings.push(`Large file (${(total / 1048576).toFixed(0)} MB). Browser processing may be slow — consider a clip under ${BROWSER_SOFT_LIMIT_MB} MB.`);
  }
  if (!res.body) {
    const blob = await res.blob();
    return finishDirectVideo(blob, raw, contentType, warnings);
  }
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  let loaded = 0;
  for (;;) {
    if (signal?.aborted) throw new DOMException("Download cancelled.", "AbortError");
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress?.(loaded, total);
      if (loaded > BROWSER_HARD_LIMIT_MB * 1048576) {
        throw new Error(`Download passed the ${BROWSER_HARD_LIMIT_MB} MB browser limit and was stopped. Use a shorter or smaller file.`);
      }
    }
  }
  onProgress?.(loaded, total || loaded);
  return finishDirectVideo(new Blob(chunks, { type: contentType ?? "video/mp4" }), raw, contentType, warnings);
}

function finishDirectVideo(blob: Blob, raw: string, contentType: string | null, warnings: string[]): FetchDirectVideoResult {
  if (blob.size === 0) throw new Error("That link returned an empty file (0 bytes).");
  const name = fileNameFromUrl(raw, contentType);
  const type = blob.type || contentType || "video/mp4";
  const file = new File([blob], name, { type });
  const validation = validateVideoFile(file);
  if (!validation.ok) throw new Error(validation.errors.join(" "));
  return { file, warnings: [...warnings, ...validation.warnings] };
}
