"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signUpWithEmail, authMode, authModeLabel } from "@/lib/auth";

export default function Register() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const mode = authMode();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setErr("Enter your name.");
    if (!email.includes("@")) return setErr("Enter a valid email address.");
    if (password.length < 8) return setErr("Password must be at least 8 characters.");
    setBusy(true); setErr("");
    const res = await signUpWithEmail(name.trim(), email.trim(), password);
    setBusy(false);
    if (!res.ok) return setErr(res.error ?? "Registration failed.");
    router.push("/dashboard");
  };
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 text-gray-100">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-edge bg-panel p-6">
        <Link href="/" className="text-lg font-bold"><span className="text-brand-400">ClipMaster</span> AI</Link>
        <h1 className="mt-4 text-2xl font-bold">Create your free account</h1>
        <p className="mt-1 text-sm text-gray-400">Free plan · 60 demo processing minutes · No card required — ever, in Phase 1.</p>
        <p className="mt-2 rounded-lg bg-surface px-3 py-2 text-xs text-gray-400">Auth: <strong className="text-gray-200">{authModeLabel(mode)}</strong></p>
        <label className="mt-5 block text-sm">Name<input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" placeholder="Your name" /></label>
        <label className="mt-3 block text-sm">Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" placeholder="you@example.com" /></label>
        <label className="mt-3 block text-sm">Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-edge bg-surface px-3 py-2" placeholder="8+ characters" /></label>
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-lg bg-brand-600 py-2.5 font-semibold hover:bg-brand-500 disabled:opacity-50">{busy ? "Creating account…" : "Create account"}</button>
        <p className="mt-4 text-center text-sm text-gray-400">Already have an account? <Link href="/login" className="text-brand-400">Sign in</Link></p>
      </form>
    </div>
  );
}
