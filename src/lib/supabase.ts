/**
 * Supabase client (Phase 3).
 *
 * - Reads ONLY env vars: NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY.
 * - No keys are hardcoded anywhere. If either var is missing/blank, the app runs
 *   in local demo mode (see src/lib/auth.ts) and getSupabaseClient() returns null
 *   instead of throwing — the app must never crash for lack of a Supabase project.
 * - The anon key is public by design (Supabase); row-level security in
 *   supabase/schema.sql is what actually protects data — never the key.
 * - Server-only operations must use SUPABASE_SERVICE_ROLE_KEY from server env
 *   vars only, never NEXT_PUBLIC_* and never in client code.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type AuthMode = "supabase" | "demo";

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** Read config from env. In the browser these come from NEXT_PUBLIC_* build-time vars. */
export function getSupabaseConfig(env: Record<string, string | undefined> = process.env): SupabaseConfig | null {
  const url = (env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const anonKey = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  if (!url || !anonKey) return null;
  if (!/^https?:\/\//i.test(url)) return null; // refuse non-URL values (e.g. placeholder text)
  return { url, anonKey };
}

/** True only when a real Supabase project is configured. False = demo mode. */
export function isSupabaseConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return getSupabaseConfig(env) !== null;
}

export function authMode(env: Record<string, string | undefined> = process.env): AuthMode {
  return isSupabaseConfigured(env) ? "supabase" : "demo";
}

let client: SupabaseClient | null | undefined;

/**
 * Memoised browser client, or null in demo mode.
 * Safe to call anywhere (client or server render); returns null instead of throwing.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  const cfg = getSupabaseConfig();
  if (!cfg) { client = null; return client; }
  try {
    client = createClient(cfg.url, cfg.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  } catch {
    client = null; // misconfigured project must degrade to demo mode, not crash
  }
  return client;
}

/** Test helper: reset the memoised client (used by tests only). */
export function __resetSupabaseClientForTests(): void {
  client = undefined;
}
