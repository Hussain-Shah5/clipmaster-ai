import { NextResponse } from "next/server";
import { isValidJobKind } from "@/lib/validation";
// Edge Runtime — required by @cloudflare/next-on-pages (Phase 12).
export const runtime = "edge";
// Demo in-memory job list. Phase 3 moves this to Supabase + RLS.
const jobs: { id: string; kind: string; status: string; progress: number; createdAt: string }[] = [
  { id: "job-demo-1", kind: "transcribe", status: "done", progress: 100, createdAt: new Date().toISOString() },
];
export async function GET() { return NextResponse.json({ jobs }); }
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isValidJobKind(body?.kind)) return NextResponse.json({ error: `kind must be one of: transcribe, clip, export, publish, render` }, { status: 400 });
  const job = { id: `job-${Date.now()}`, kind: body.kind, status: "queued", progress: 0, createdAt: new Date().toISOString() };
  jobs.unshift(job);
  return NextResponse.json({ job }, { status: 201 });
}
