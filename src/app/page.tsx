"use client";
import Link from "next/link";
import { useState } from "react";

const FEATURES = [
  { t: "AI clip finder", d: "Rule-based highlight scoring with a transparent breakdown — no black box, no fake virality promises." },
  { t: "Browser-first processing", d: "Your video never leaves your device in demo mode. No server upload, no per-minute bill." },
  { t: "Caption engine", d: "Transcript-synced SRT/VTT, editable text, highlighted words, 4 templates." },
  { t: "9:16 exports", d: "Vertical presets for Shorts, Reels and TikTok, with a pre-export quality check." },
  { t: "Publishing prep", d: "Titles, descriptions, hashtags and manual publishing checklists for every platform." },
  { t: "Zero-budget by design", d: "Free tiers only. Any step that could ever cost money warns you first." },
];
const FAQS = [
  { q: "Is ClipMaster AI really free?", a: "Yes. Phase 1 runs entirely in your browser with local demo data. The deployment targets (Cloudflare Pages, Supabase) all have free tiers." },
  { q: "Do I need an API key?", a: "No. No key is required to run the demo. Future AI providers are pluggable and opt-in only." },
  { q: "Where does my video go?", a: "Nowhere — in Phase 1 it stays in your browser. Direct-to-storage uploads arrive with Supabase in Phase 3." },
  { q: "Are the scores real virality predictions?", a: "No. They are a transparent text heuristic (keywords, questions, length). The app labels them as such on every clip." },
];

export default function Landing() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  return (
    <div className="min-h-screen bg-surface text-gray-100">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5">
        <span className="text-xl font-bold"><span className="text-brand-400">ClipMaster</span> AI</span>
        <nav className="flex items-center gap-2 sm:gap-4">
          <Link href="/dashboard" className="hidden text-sm text-gray-300 hover:text-white sm:inline">Dashboard</Link>
          <Link href="/login" className="rounded-lg border border-edge px-3 py-2 text-sm hover:bg-white/5">Sign in</Link>
          <Link href="/register" className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium hover:bg-brand-500">Start free</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4">
        <section className="py-16 text-center sm:py-24">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-400">Zero-budget · Browser-first · No API key needed</p>
          <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-extrabold leading-tight sm:text-6xl">Turn one long video into clips people actually watch.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-gray-400">Upload, find the highlights, add captions, export vertical 9:16 clips for Shorts, Reels and TikTok — all in your browser, all free.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/generate" className="rounded-xl bg-brand-600 px-6 py-3 font-semibold hover:bg-brand-500">Try the live demo — no upload needed</Link>
            <Link href="/register" className="rounded-xl border border-edge px-6 py-3 font-semibold hover:bg-white/5">Create free account</Link>
          </div>
          <p className="mt-4 text-sm text-gray-500">Free forever on free tiers · Your video stays in your browser · Scores are transparent heuristics, not virality promises</p>
        </section>
        <section className="grid gap-4 pb-16 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.t} className="rounded-2xl border border-edge bg-panel p-5">
              <h3 className="font-semibold">{f.t}</h3>
              <p className="mt-2 text-sm text-gray-400">{f.d}</p>
            </div>
          ))}
        </section>
        <section className="mx-auto max-w-2xl pb-16">
          <h2 className="text-center text-2xl font-bold">Questions</h2>
          <div className="mt-6 space-y-2">
            {FAQS.map((f, i) => (
              <div key={f.q} className="rounded-xl border border-edge bg-panel">
                <button className="w-full px-4 py-3 text-left font-medium" onClick={() => setOpenFaq(openFaq === i ? null : i)}>{f.q}</button>
                {openFaq === i && <p className="px-4 pb-4 text-sm text-gray-400">{f.a}</p>}
              </div>
            ))}
          </div>
          <form className="mt-8 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (email.includes("@")) setSubscribed(true); }}>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for launch updates" className="min-w-0 flex-1 rounded-xl border border-edge bg-panel px-4 py-3 text-sm" />
            <button className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold hover:bg-brand-500">Notify me</button>
          </form>
          {subscribed && <p className="mt-2 text-center text-sm text-green-400">✓ You are on the list (stored locally in this demo).</p>}
        </section>
      </main>
      <footer className="border-t border-edge py-6 text-center text-sm text-gray-500">ClipMaster AI — Phase 1 demo. Built with Next.js, Tailwind and zero paid services.</footer>
    </div>
  );
}
