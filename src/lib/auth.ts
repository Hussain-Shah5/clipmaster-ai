/**
 * Auth (Phase 3): Supabase Auth when configured, local demo session otherwise.
 *
 * - Supabase mode: real email/password auth via @supabase/supabase-js. The session
 *   is persisted by supabase-js; the server never trusts a client-supplied user id —
 *   RLS in supabase/schema.sql enforces owner-only access (owner_id = auth.uid()).
 * - Demo mode: a clearly-labelled local session in localStorage (src/lib/storage.ts).
 *   No server account exists, no data leaves the browser. The UI must always show
 *   which mode is active so a demo session is never mistaken for a real account.
 * - Demo mode is NOT a security boundary — it is a zero-setup way to try the app.
 */
import { getSupabaseClient, authMode, type AuthMode } from "./supabase";
export { authMode, type AuthMode } from "./supabase";
import { currentUser, signInDemo, signOutDemo } from "./storage";

export interface AuthUser { id: string; email: string; name: string }
export interface AuthResult { ok: boolean; mode: AuthMode; user?: AuthUser; error?: string }

function demoUser(email: string, name?: string): AuthUser {
  return { id: `demo-${email}`, email, name: name ?? email.split("@")[0] };
}

/** Sign in with email/password. Tries Supabase first; falls back to demo session. */
export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const mode = authMode();
  if (mode === "supabase") {
    const client = getSupabaseClient();
    if (!client) return { ok: false, mode, error: "Supabase is configured but the client could not start — signed out. Check the project URL/key." };
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data.user) return { ok: false, mode, error: error?.message ?? "Sign-in failed." };
    return { ok: true, mode, user: { id: data.user.id, email: data.user.email ?? email, name: (data.user.user_metadata?.name as string) ?? email.split("@")[0] } };
  }
  // Demo mode: any well-formed email + 6+ char password signs in locally.
  signInDemo(email.split("@")[0], email);
  return { ok: true, mode, user: demoUser(email) };
}

/** Register with email/password. Tries Supabase first; falls back to demo session. */
export async function signUpWithEmail(name: string, email: string, password: string): Promise<AuthResult> {
  const mode = authMode();
  if (mode === "supabase") {
    const client = getSupabaseClient();
    if (!client) return { ok: false, mode, error: "Supabase is configured but the client could not start — check the project URL/key." };
    const { data, error } = await client.auth.signUp({ email, password, options: { data: { name } } });
    if (error || !data.user) return { ok: false, mode, error: error?.message ?? "Registration failed." };
    // Supabase may require email confirmation before a session exists.
    if (!data.session) return { ok: false, mode, error: "Account created — check your email to confirm it, then sign in." };
    return { ok: true, mode, user: { id: data.user.id, email: data.user.email ?? email, name } };
  }
  signInDemo(name, email);
  return { ok: true, mode, user: demoUser(email, name) };
}

/** Sign out of whichever mode is active. */
export async function signOut(): Promise<void> {
  if (authMode() === "supabase") {
    const client = getSupabaseClient();
    if (client) await client.auth.signOut();
  }
  signOutDemo();
}

/** Current signed-in user, if any (Supabase session or demo session). */
export async function getCurrentUser(): Promise<AuthUser | null> {
  if (authMode() === "supabase") {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data } = await client.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    return { id: u.id, email: u.email ?? "", name: (u.user_metadata?.name as string) ?? (u.email ?? "").split("@")[0] };
  }
  const d = currentUser();
  return d ? demoUser(d.email, d.name) : null;
}

/** Human-readable label for the active auth mode — shown on login/register. */
export function authModeLabel(mode: AuthMode): string {
  return mode === "supabase"
    ? "Supabase Auth — real account (free tier)"
    : "Demo mode — local session only, no server account";
}

/**
 * Client-side auth guard helper.
 * Call from a protected page's useEffect: if no session exists, redirect to /login.
 * This is a UX guard only — real protection is RLS on the database (server never
 * trusts a client-supplied user id). A cookie-based server guard via @supabase/ssr
 * is the documented Phase 3 follow-up (see src/middleware.ts).
 */
export async function requireAuth(onUnauthenticated: () => void): Promise<AuthUser | null> {
  const user = await getCurrentUser();
  if (!user) onUnauthenticated();
  return user;
}
