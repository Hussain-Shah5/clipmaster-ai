import { NextResponse } from "next/server";
// Edge Runtime — required by @cloudflare/next-on-pages (Phase 12).
export const runtime = "edge";
export async function GET() {
  return NextResponse.json({ status: "ok", service: "clipmaster-ai", version: "0.1.0", mode: "demo — no paid services", time: new Date().toISOString() });
}
