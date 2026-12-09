/**
 * Demo store (Phase 1): localStorage-backed projects/jobs/clips.
 * Phase 3 replaces this with Supabase (same shapes — see supabase/schema.sql).
 * Nothing leaves the browser in demo mode.
 */
export interface Project { id: string; title: string; source: string; status: "draft" | "processing" | "ready" | "exported"; createdAt: string; clips: number; views?: number }
export interface Job { id: string; projectId: string; kind: string; status: "queued" | "running" | "done" | "failed"; progress: number; createdAt: string; note?: string }

const KEY = "clipmaster.projects.v1";
const JOB_KEY = "clipmaster.jobs.v1";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function write(key: string, v: unknown) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full/blocked — demo only */ } }

export function seedDemo(): Project[] {
  const existing = read<Project[]>(KEY, []);
  if (existing.length) return existing;
  const demo: Project[] = [
    { id: "demo-1", title: "Product launch talk — highlights", source: "sample-transcript.json", status: "ready", createdAt: new Date().toISOString(), clips: 5, views: 0 },
    { id: "demo-2", title: "Podcast ep. 12 — best moments", source: "podcast-ep12.mp4", status: "processing", createdAt: new Date().toISOString(), clips: 0 },
  ];
  write(KEY, demo); return demo;
}
export function listProjects(): Project[] { return read<Project[]>(KEY, []); }
export function addProject(p: Project) { write(KEY, [p, ...listProjects()]); }
export function updateProject(id: string, patch: Partial<Project>) {
  write(KEY, listProjects().map((p) => (p.id === id ? { ...p, ...patch } : p)));
}
export function listJobs(): Job[] { return read<Job[]>(JOB_KEY, []); }
export function addJob(j: Job) { write(JOB_KEY, [j, ...listJobs()].slice(0, 50)); }
export function updateJob(id: string, patch: Partial<Job>) {
  write(JOB_KEY, listJobs().map((j) => (j.id === id ? { ...j, ...patch } : j)));
}
export function currentUser(): { name: string; email: string } | null {
  if (typeof window === "undefined") return null;
  try { const raw = localStorage.getItem("clipmaster.user.v1"); return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export function signInDemo(name: string, email: string) { try { localStorage.setItem("clipmaster.user.v1", JSON.stringify({ name, email })); } catch { /* ignore */ } }
export function signOutDemo() { try { localStorage.removeItem("clipmaster.user.v1"); } catch { /* ignore */ } }
