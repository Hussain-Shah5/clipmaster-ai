/**
 * Session file store (Phase 4) — in-memory only, same browser session.
 *
 * A File object cannot be stored in localStorage, and uploading it to a server
 * would violate the zero-budget / no-server-upload rule. This module keeps the
 * selected File in a module-level Map so /upload can hand it to /export for
 * FFmpeg.wasm rendering without re-selecting it. It is lost on page reload —
 * that is expected, and /export prompts to re-select the source file in that case.
 * Nothing here leaves the browser.
 */
const files = new Map<string, File>();

export function registerSessionFile(file: File): string {
  const id = `src-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  files.set(id, file);
  return id;
}
export function getSessionFile(id: string): File | undefined { return files.get(id); }
export function hasSessionFile(id: string): boolean { return files.has(id); }
export function listSessionFiles(): { id: string; name: string; size: number }[] {
  return [...files.entries()].map(([id, f]) => ({ id, name: f.name, size: f.size }));
}
export function removeSessionFile(id: string): void { files.delete(id); }
export function clearSessionFiles(): void { files.clear(); }
