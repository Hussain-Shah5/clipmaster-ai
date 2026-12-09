// ClipMaster AI — unit checks (plain node, no dependencies).
// Compiles src/lib/*.ts with the project's TypeScript, then asserts.
// Covers: clipping-engine (incl. Phase 6 edge cases), validation (Phase 4),
// captions, transcription parsers + provider fallback (Phase 5),
// export decisions + ffmpeg args (Phases 7-9), publish metadata (Phase 10),
// Supabase demo-mode fallback (Phase 3).
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
// Compile inside node_modules/.cache so bare imports (@supabase/supabase-js)
// resolve from the compiled output. node_modules/ is gitignored.
const outDir = join(root, "node_modules", ".cache", "cm-lib-test");
execSync(`npx tsc src/lib/clipping-engine.ts src/lib/validation.ts src/lib/captions.ts src/lib/transcription.ts src/lib/export.ts src/lib/publish.ts src/lib/supabase.ts src/lib/auth.ts src/lib/storage.ts src/lib/link-import.ts --outDir ${outDir} --module commonjs --target es2020 --moduleResolution node --skipLibCheck`, { cwd: root, stdio: "pipe" });
const imp = (name) => import(join(outDir, `${name}.js`));
const eng = await imp("clipping-engine");
const val = await imp("validation");
const cap = await imp("captions");
const tr = await imp("transcription");
const exp = await imp("export");
const pub = await imp("publish");
const sup = await imp("supabase");
const auth = await imp("auth");
const link = await imp("link-import");

const sample = JSON.parse(readFileSync(join(root, "public/sample/sample-transcript.json"), "utf8"));

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) { pass++; console.log(`  PASS ${name}`); } else { fail++; console.log(`  FAIL ${name}`); } };
const checkThrows = async (name, fn, match) => {
  try { await fn(); check(name, false); }
  catch (e) { check(name, match ? new RegExp(match, "i").test(e.message) : true); }
};

/* ---- clipping engine (Phase 1 + Phase 6 edge cases) ---- */
console.log("\n[clipping-engine]");
const sentences = eng.splitIntoSentences(sample.segments);
check("sentences extracted (>0)", sentences.length > 0);
check("sentence timings ordered", sentences.every((s, i) => i === 0 || s.start >= sentences[i - 1].start));
const scored = sentences.map((s) => ({ ...s, ...eng.scoreSentence(s) }));
check("scores in 0..100", scored.every((s) => s.score >= 0 && s.score <= 100));
check("score breakdown sums to total", scored.every((s) => s.breakdown.total === s.score));
check("question mark adds +10 vs identical plain sentence", (() => { const base = { start: 0, end: 5, wordCount: 7 }; const q = eng.scoreSentence({ ...base, text: "What is the best way to start?" }); const p = eng.scoreSentence({ ...base, text: "What is the best way to start" }); return q.score === p.score + 10; })());
const cands = eng.findCandidates(sample.segments, { minDuration: 15, maxDuration: 60, maxClips: 5 });
check("candidates found", cands.length > 0);
check("max 5 candidates", cands.length <= 5);
check("durations within 15..60s", cands.every((c) => c.duration >= 15 && c.duration <= 60));
check("timestamps ordered, end > start", cands.every((c) => c.end > c.start));
check("no >50% overlaps after dedupe", cands.every((a, i) => cands.every((b, j) => i >= j || Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) / a.duration <= 0.5)));
check("titles non-empty", cands.every((c) => c.title.length > 3));
check("explanation present + heuristic label", cands.every((c) => /heuristic/i.test(c.explanation)));
check("empty transcript -> no candidates", eng.findCandidates([]).length === 0);
check("formatTime 65 -> 1:05", eng.formatTime(65) === "1:05");
// Phase 6 edge cases
check("very short transcript (one 3s sentence) -> no candidates", eng.findCandidates([{ start: 0, end: 3, text: "Hi there." }]).length === 0);
check("transcript with no questions still scores + finds candidates", (() => {
  const segs = [
    { start: 0, end: 12, text: "Welcome everyone. Today I show you the best way to start free." },
    { start: 12, end: 26, text: "The biggest mistake creators make is posting the whole video and hoping." },
    { start: 26, end: 40, text: "Here is the secret. Short clips work because the first seconds decide everything." },
  ];
  const found = eng.findCandidates(segs, { minDuration: 15, maxDuration: 60, maxClips: 5 });
  return found.length > 0 && found.every((c) => c.score >= 40);
})());
check("heavy overlap dedupes to non-overlapping set", (() => {
  const segs = Array.from({ length: 10 }, (_, i) => ({ start: i * 6, end: (i + 1) * 6, text: `Sentence number ${i + 1} with the best secret free tip.` }));
  const found = eng.findCandidates(segs, { minDuration: 15, maxDuration: 30, maxClips: 5 });
  return found.every((a, i) => found.every((b, j) => i >= j || Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) / a.duration <= 0.5));
})());
check("candidate carries full score breakdown (best sentence's)", cands.every((c) => c.breakdown && typeof c.breakdown.keywords === "number" && c.breakdown.total >= 0 && c.breakdown.total <= 100 && c.breakdown.total === Math.max(...c.sentences.map((s) => eng.scoreSentence(s).score))));

/* ---- validation (Phase 4) ---- */
console.log("\n[validation]");
const good = { name: "clip.mp4", size: 100 * 1048576, type: "video/mp4" };
check("valid mp4 passes", val.validateVideoFile(good).ok);
check("bad extension rejected", !val.validateVideoFile({ name: "notes.txt", size: 100, type: "text/plain" }).ok);
check("empty file rejected", val.validateVideoFile({ name: "x.mp4", size: 0, type: "video/mp4" }).errors.some((e) => /empty/i.test(e)));
check("over 2 GB refused", !val.validateVideoFile({ name: "big.mp4", size: 3 * 1024 * 1024 * 1024, type: "video/mp4" }).ok);
check("over 500 MB warns but passes", (() => { const r = val.validateVideoFile({ name: "big.mp4", size: 600 * 1048576, type: "video/mp4" }); return r.ok && r.warnings.length > 0; })());
check("mov + webm accepted", val.validateVideoFile({ name: "a.mov", size: 10, type: "video/quicktime" }).ok && val.validateVideoFile({ name: "a.webm", size: 10, type: "video/webm" }).ok);
check("queue validation counts accepted/rejected", (() => { const q = val.validateFileQueue([good, { name: "x.txt", size: 1, type: "text/plain" }]); return q.accepted === 1 && q.rejected === 1; })());
check("formatFileSize 1536 -> 1.5 KB", val.formatFileSize(1536) === "1.5 KB");
check("clip under 5s rejected", !val.validateClip({ start: 0, end: 3, duration: 3 }).ok);
check("export check flags wrong aspect", val.validateExport({ duration: 30, width: 1920, height: 1080, hasAudio: true, subtitlesSynced: true, fileSizeMB: 5 }).some((c) => c.label.includes("Aspect") && !c.pass));
check("job kinds: transcribe/clip/export/publish/render valid", ["transcribe", "clip", "export", "publish", "render"].every((k) => val.isValidJobKind(k)));
check("job kinds: bogus/empty/non-string rejected", !val.isValidJobKind("bogus") && !val.isValidJobKind("") && !val.isValidJobKind(42) && !val.isValidJobKind(undefined));

/* ---- captions ---- */
console.log("\n[captions]");
const srt = cap.toSRT(sample.segments.slice(0, 2));
check("SRT has cue numbers + arrow timestamps", /1\n00:00:00,000 --> 00:00:12,000/.test(srt));
check("VTT starts with WEBVTT header", cap.toVTT(sample.segments.slice(0, 1)).startsWith("WEBVTT"));
check("wordCues cover all words", cap.wordCues(sample.segments.slice(0, 1)).length === sample.segments[0].text.split(/\s+/).length);
check("4 caption templates exist", cap.CAPTION_TEMPLATES.length === 4);

/* ---- transcription (Phase 5) ---- */
console.log("\n[transcription]");
const srtText = "1\n00:00:01,000 --> 00:00:04,500\nHello world.\n\n2\n00:00:05,000 --> 00:00:08,000\nSecond line here!";
check("parseSRT finds 2 segments with timings", (() => { const s = tr.parseSRT(srtText); return s.length === 2 && s[0].start === 1 && s[0].end === 4.5 && s[1].text === "Second line here!"; })());
check("parseVTT handles header", tr.parseVTT("WEBVTT\n\n00:00:01.000 --> 00:00:04.000\nHello world.").length === 1);
check("parsePlainText estimates timings from words", (() => { const s = tr.parsePlainText("Hello world. This is a test."); return s.length === 2 && s[0].start === 0 && s[1].start > s[0].end; })());
check("parsePlainText empty -> []", tr.parsePlainText("   ").length === 0);
check("auto-detect SRT", tr.parseTranscriptText(srtText).format === "srt");
check("auto-detect JSON", tr.parseTranscriptText(JSON.stringify(sample.segments)).format === "json");
check("auto-detect plain text", tr.parseTranscriptText("Just some words here. And more.").format === "plain");
check("JSON parser rejects garbage", (() => { try { tr.parseTranscriptJSON('{"nope":1}'); return false; } catch { return true; } })());
check("import provider parses text source", (await tr.importProvider.transcribe({ kind: "text", text: srtText })).length === 2);
await checkThrows("import provider rejects unsupported file ext", () => tr.importProvider.transcribe({ kind: "file", file: new File([], "song.mp3", { type: "audio/mpeg" }) }), "Unsupported transcript file");
check("Web Speech unsupported in node (no window)", tr.isWebSpeechSupported() === false);
await checkThrows("open-source model provider fails gracefully, no false success", () => new tr.OpenSourceModelProvider().transcribe({ kind: "file", file: new File([], "x.mp4") }), "not available in this build");
check("3 providers registered", tr.providers.length === 3);

/* ---- export (Phases 7-9) ---- */
console.log("\n[export]");
check("100 MB renderable", exp.checkMp4Renderable(100).ok);
check("600 MB refused with clear reason", !exp.checkMp4Renderable(600).ok && /too large/i.test(exp.checkMp4Renderable(600).reason));
check("0 MB refused", !exp.checkMp4Renderable(0).ok);
check("crop filter is 9:16 centre by default", exp.buildCropFilter(exp.EXPORT_PRESETS[0]).includes("crop=ih*9/16:ih:(iw-ih*9/16)/2:0"));
check("crop left uses x=0", exp.buildCropFilter(exp.EXPORT_PRESETS[0], "left").includes(":0:0"));
check("ffmpeg args trim + scale 1080x1920 + subtitles", (() => {
  const a = exp.buildFfmpegArgs({ clip: { start: 10, end: 40, duration: 30, title: "T" }, preset: exp.EXPORT_PRESETS[0], volume: 80, crop: "center", srtText: "1\n00:00:00,000 --> 00:00:01,000\nHi\n" });
  const joined = a.join(" ");
  return a.includes("-ss") && a.includes("10") && a.includes("-to") && a.includes("40") && joined.includes("scale=1080:1920") && joined.includes("subtitles=subs.srt") && joined.includes("output.mp4");
})());
check("ffmpeg args without SRT omit subtitles filter", !exp.buildFfmpegArgs({ clip: { start: 0, end: 20, duration: 20, title: "T" }, preset: exp.EXPORT_PRESETS[0] }).join(" ").includes("subtitles="));
check("EDL has app, preset and clips", (() => { const e = exp.buildEDL([{ id: "c1", title: "T", start: 1, end: 2, duration: 1 }], "shorts"); return e.app === "clipmaster-ai" && e.preset === "shorts" && e.clips.length === 1; })());
check("renderClipMp4 returns fallback (not throw) when FFmpeg cannot load in node", (await exp.renderClipMp4({ file: new File([new Uint8Array(1024)], "clip.mp4"), clip: { start: 0, end: 10, duration: 10, title: "T" }, preset: exp.EXPORT_PRESETS[0] })).kind === "fallback");
check("renderClipMp4 honours pre-aborted signal with fallback", (await exp.renderClipMp4({ file: new File([new Uint8Array(1024)], "clip.mp4"), clip: { start: 0, end: 10, duration: 10, title: "T" }, preset: exp.EXPORT_PRESETS[0], signal: AbortSignal.abort() })).kind === "fallback");

/* ---- publish (Phase 10) ---- */
console.log("\n[publish]");
check("YouTube title capped at 100 chars", pub.generateMetadata("youtube", { topic: "A".repeat(150) }).title.length <= 100);
check("long YouTube title warns about truncation", pub.generateMetadata("youtube", { topic: "A".repeat(150) }).warnings.length > 0);
check("YouTube title adds #Shorts", /#Shorts/.test(pub.generateMetadata("youtube", { topic: "My clip" }).title));
check("TikTok title capped at 150", pub.generateMetadata("tiktok", { topic: "B".repeat(300) }).title.length <= 150);
check("Instagram hashtags present", pub.generateMetadata("instagram", { topic: "My clip" }).hashtags.includes("#"));
check("manual checklist non-empty for all platforms", ["youtube", "tiktok", "instagram"].every((p) => pub.manualChecklist(p).length >= 3));
check("truncateTitle keeps short titles intact", pub.truncateTitle("Short title", 100) === "Short title");

/* ---- supabase / auth fallback (Phase 3) ---- */
console.log("\n[supabase/auth]");
check("no env vars -> config null", sup.getSupabaseConfig({}) === null);
check("no env vars -> not configured", sup.isSupabaseConfigured({}) === false);
check("no env vars -> demo mode", sup.authMode({}) === "demo");
check("blank vars -> demo mode", sup.isSupabaseConfigured({ NEXT_PUBLIC_SUPABASE_URL: " ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "" }) === false);
check("non-URL value rejected", sup.getSupabaseConfig({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url", NEXT_PUBLIC_SUPABASE_ANON_KEY: "k" }) === null);
check("real-looking vars -> configured", sup.isSupabaseConfigured({ NEXT_PUBLIC_SUPABASE_URL: "https://xyz.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key" }) === true);
check("no env vars -> client null, no crash", sup.getSupabaseClient() === null);
check("authModeLabel demo mentions local session", /local session/i.test(auth.authModeLabel("demo")));
check("authModeLabel supabase mentions Supabase", /Supabase/.test(auth.authModeLabel("supabase")));
const demoSignIn = await auth.signInWithEmail("tester@example.com", "secret123");
check("demo sign-in succeeds without env vars", demoSignIn.ok === true && demoSignIn.mode === "demo" && demoSignIn.user?.email === "tester@example.com");

/* ---- link import (0.3.1: YouTube links must never look imported) ---- */
console.log("\n[link-import]");
check("YouTube watch link is platform-blocked", (() => { const c = link.classifyVideoLink("https://www.youtube.com/watch?v=6XrikHXHchs"); return c.kind === "platform-blocked" && c.platform === "YouTube"; })());
check("youtu.be short link is platform-blocked (the reported case)", (() => { const c = link.classifyVideoLink("https://youtu.be/6XrikHXHchs?si=lDkGGwwQ0y7oIA-L"); return c.kind === "platform-blocked" && c.platform === "YouTube"; })());
check("YouTube Shorts link is platform-blocked", link.classifyVideoLink("https://www.youtube.com/shorts/abc123").kind === "platform-blocked");
check("TikTok video link is platform-blocked", (() => { const c = link.classifyVideoLink("https://www.tiktok.com/@user/video/123456789"); return c.kind === "platform-blocked" && c.platform === "TikTok"; })());
check("Instagram reel link is platform-blocked", (() => { const c = link.classifyVideoLink("https://www.instagram.com/reel/AbC123/"); return c.kind === "platform-blocked" && c.platform === "Instagram"; })());
check("direct .mp4 link is direct-file", link.classifyVideoLink("https://example.com/video.mp4").kind === "direct-file");
check("direct .mov link with query is direct-file", link.classifyVideoLink("https://cdn.example.com/clip.mov?token=abc").kind === "direct-file");
check("plain web page link is other, not direct-file", link.classifyVideoLink("https://example.com/blog/post").kind === "other");
check("garbage string is other with a reason", (() => { const c = link.classifyVideoLink("not a url"); return c.kind === "other" && c.reason.length > 0; })());
check("video/* content-type recognised", link.isDirectVideoContentType("video/mp4; charset=utf-8") === true);
check("text/html content-type is not a video", link.isDirectVideoContentType("text/html") === false);
check("file name derived from URL keeps .mp4", link.fileNameFromUrl("https://example.com/my-clip.mp4", "video/mp4") === "my-clip.mp4");
check("file name falls back when URL has no file name", link.fileNameFromUrl("https://example.com/", "video/mp4") === "imported-video.mp4");

console.log(`\n${pass} passed, ${fail} failed.`);
process.exit(fail ? 1 : 0);
