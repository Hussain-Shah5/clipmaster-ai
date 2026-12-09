/**
 * Upload helpers (Phase 4) — everything stays client-side.
 *
 * - Files are NEVER sent to a server in this phase. "Upload" means: validate,
 *   probe metadata, and read the file in chunks so progress is real and the
 *   operation is cancellable. The File object itself is kept in memory
 *   (see session-files.ts) so /export can render it later in the same session.
 * - Chunked reading uses Blob.slice + arrayBuffer in a loop so an
 *   AbortController can cancel between chunks. Progress = bytes read / size.
 */
import { validateVideoFile, type ValidationResult } from "./validation";

export interface VideoMetadata { duration: number; width: number; height: number; sizeMB: number; name: string }
export interface QueueItem {
  id: string;
  file: File;
  validation: ValidationResult;
  status: "queued" | "reading" | "ready" | "error" | "cancelled";
  progress: number; // 0–100, real bytes-read progress
  meta?: VideoMetadata;
  error?: string;
}

export function buildQueue(files: File[]): QueueItem[] {
  return files.map((file, i) => ({
    id: `q-${Date.now()}-${i}`,
    file,
    validation: validateVideoFile(file),
    status: validateVideoFile(file).ok ? "queued" : "error",
    progress: 0,
    error: validateVideoFile(file).ok ? undefined : validateVideoFile(file).errors.join(" "),
  }));
}

/** Read a file in chunks, reporting real progress. Throws AbortError when cancelled. */
export async function readFileInChunks(
  file: File,
  onProgress: (loaded: number, total: number) => void,
  signal?: AbortSignal,
  chunkMB = 8,
): Promise<void> {
  const chunk = chunkMB * 1024 * 1024;
  let offset = 0;
  while (offset < file.size) {
    if (signal?.aborted) throw new DOMException("Reading cancelled.", "AbortError");
    const end = Math.min(offset + chunk, file.size);
    await file.slice(offset, end).arrayBuffer(); // read through; bytes discarded (File stays in memory)
    offset = end;
    onProgress(offset, file.size);
  }
  if (file.size === 0) onProgress(0, 0);
}

/** Probe video metadata via a <video> element; abortable; never uploads anything. */
export function probeVideoMetadata(file: File, signal?: AbortSignal): Promise<VideoMetadata> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Metadata probe cancelled.", "AbortError"));
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    const cleanup = () => { URL.revokeObjectURL(url); signal?.removeEventListener("abort", onAbort); };
    const onAbort = () => { cleanup(); v.src = ""; reject(new DOMException("Metadata probe cancelled.", "AbortError")); };
    signal?.addEventListener("abort", onAbort);
    v.onloadedmetadata = () => {
      const meta: VideoMetadata = { duration: +v.duration.toFixed(2), width: v.videoWidth, height: v.videoHeight, sizeMB: +(file.size / 1048576).toFixed(2), name: file.name };
      cleanup();
      if (!isFinite(meta.duration) || meta.duration <= 0) return reject(new Error("Could not read a valid duration — the file may be corrupt or unsupported."));
      resolve(meta);
    };
    v.onerror = () => { cleanup(); reject(new Error("Could not read video metadata — file may be corrupt or unsupported.")); };
    v.src = url;
  });
}
