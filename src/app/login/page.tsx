"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signInWithEmail, authMode, authModeLabel } from "@/lib/auth";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const mode = authMode();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return setErr("Enter a valid email address.");
    if (password.length < 6) return setErr("Password must be at least 6 characters.");
    setBusy(true); setErr("");
    const res = await signInWithEmail(email.trim(), password);
    setBusy(false);
    if (!res.ok) return setErr(res.error ?? "Sign-in failed.");
    router.push("/dashboard");
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 text-gray-100">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-edge bg-panel p-6">
        <Link href="/" className="text-lg font-bold"><span className="text-brand-400">ClipMaster</span> AI</Link>
        <h1 className="mt-4 text-2xl font-bold">Welcome back</h1>
        <p className="mt-1 rounded-lg bg-surface px-3 py-2 text-xs text-gray-400">Auth: <strong className="text-gray-200">{authModeLabel(mode)}</strong>{mode === "demo" && " — any email + 6+ character password signs you in locally."}</p>
        <label className="mt-5 block text-sm">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" placeholder="you@example.com" /></label>
        <label className="mt-3 block text-sm">Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" placeholder="••••••••" /></label>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-lg bg-brand-600 py-2.5 font-semibold hover:bg-brand-500 disabled:opacity-50">{busy ? "Signing in…" : "Sign in"}</button>
        <p className="mt-4 text-center text-sm text-gray-400">No account? <Link href="/register" className="text-brand-400">Register free</Link></p>
      </form>
    </div>
  );
}
