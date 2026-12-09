"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser, signOut, authMode } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard" }, { href: "/upload", label: "Upload" },
  { href: "/import", label: "Import" }, { href: "/generate", label: "AI Clips" },
  { href: "/editor", label: "Editor" }, { href: "/history", label: "History" },
  { href: "/export", label: "Export" }, { href: "/publish", label: "Publish" },
  { href: "/analytics", label: "Analytics" }, { href: "/templates", label: "Templates" },
  { href: "/settings", label: "Settings" },
];

export default function AppShell({ children, title }: { children: React.ReactNode; title: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const mode = authMode();
  useEffect(() => { getCurrentUser().then(setUser); }, []);
  return (
    <div className="min-h-screen bg-surface text-gray-100">
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-edge bg-panel/90 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <button className="rounded-md border border-edge px-2 py-1 md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">☰</button>
          <Link href="/" className="text-lg font-bold"><span className="text-brand-400">ClipMaster</span> AI</Link>
          <span className="hidden rounded-full bg-brand-600/20 px-2 py-0.5 text-xs text-brand-400 sm:inline">FREE · {mode === "supabase" ? "Supabase Auth" : "Demo mode"}</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-gray-400 sm:inline">{user ? `${user.name} (${user.email})` : "Guest (demo)"}</span>
          {user ? (
            <button className="rounded-lg border border-edge px-3 py-1.5 hover:bg-white/5" onClick={async () => { await signOut(); router.push("/login"); }}>Sign out</button>
          ) : (
            <Link href="/login" className="rounded-lg bg-brand-600 px-3 py-1.5 font-medium hover:bg-brand-500">Sign in</Link>
          )}
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl">
        <aside className={`${open ? "block" : "hidden"} w-56 shrink-0 border-r border-edge p-4 md:block`}>
          <nav className="flex flex-col gap-1">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm ${pathname === n.href ? "bg-brand-600/20 text-brand-400 font-semibold" : "text-gray-300 hover:bg-white/5"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-6 rounded-xl border border-edge bg-white/[0.03] p-3 text-xs text-gray-400">
            <p className="font-semibold text-gray-200">Zero-budget mode</p>
            <p className="mt-1">Processing runs in your browser. No paid APIs, no uploads to a server in Phase 1.</p>
          </div>
        </aside>
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <h1 className="mb-5 text-2xl font-bold">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
