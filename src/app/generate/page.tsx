"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import ClipCard from "@/components/ClipCard";
import { findCandidates, type ClipCandidate, type TranscriptSegment } from "@/lib/clipping-engine";
import { importProvider, WebSpeechProvider, OpenSourceModelProvider, isWebSpeechSupported } from "@/lib/transcription";

const SAMPLE_URL = "/sample/sample-transcript.json";

export default function Generate() {
  const router = useRouter();
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [pasted, setPasted] = useState("");
  const [candidates, setCandidates] = useState<ClipCandidate[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [liveText, setLiveText] = useState("");
  const webSpeechRef = useRef<WebSpeechProvider | null>(null);

  const loadSample = async () => {
    setBusy(true); setStatus("Loading sample transcript…");
    try {
      const res = await fetch(SAMPLE_URL);
      const data = await res.json();
      setSegments(data.segments); setStatus(`Loaded sample: ${data.title} (${data.duration}s, ${data.segments.length} segments).`);
    } catch { setStatus("Could not load the sample transcript."); }
    setBusy(false);
  };
  const usePasted = async () => {
    if (!pasted.trim()) return;
    setBusy(true);
    try {
      const segs = await importProvider.transcribe({ kind: "text", text: pasted });
      setSegments(segs);
      setStatus(`Parsed ${segs.length} segment(s) from pasted text (auto-detected format; plain-text timings are estimates).`);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not parse the pasted transcript."); }
    setBusy(false);
  };
  const importFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true); setStatus(`Parsing ${f.name}…`);
    try {
      const segs = await importProvider.transcribe({ kind: "file", file: f });
      setSegments(segs); setStatus(`Imported ${segs.length} segment(s) from ${f.name}.`);
    } catch (e) { setStatus(e instanceof Error ? e.message : "Could not parse that transcript file."); }
    setBusy(false);
  };
  const startListening = async () => {
    const provider = new WebSpeechProvider();
    webSpeechRef.current = provider;
    setListening(true); setLiveText(""); setStatus("Listening… speak now. Click Stop when done (max 3 min). Mic only — this does not transcribe a file.");
    try {
      const segs = await provider.transcribe({ kind: "mic" });
      setSegments(segs);
      setLiveText(segs.map((s) => s.text).join(" "));
      setStatus(segs.length ? `Captured ${segs.length} segment(s) from the microphone. Timings are estimated from when each phrase arrived.` : "Nothing captured — try speaking closer to the mic, or import a transcript instead.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Microphone recognition failed."); }
    setListening(false);
  };
  const stopListening = () => { webSpeechRef.current?.cancel(); };
  const tryWhisper = async () => {
    setBusy(true); setStatus("Attempting to load the open-source Whisper model…");
    try {
      await new OpenSourceModelProvider().transcribe({ kind: "file", file: new File([], "none.mp4") });
      setStatus("Unexpected: model provider returned without a file.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Whisper model unavailable."); }
    setBusy(false);
  };
  const run = () => {
    if (!segments.length) return setStatus("Load the sample transcript or paste one first.");
    setBusy(true); setStatus("Analysing transcript…");
    setTimeout(() => {
      const found = findCandidates(segments, { minDuration: 15, maxDuration: 60, maxClips: 5 });
      setCandidates(found); setSelected(found[0]?.id ?? null);
      setStatus(found.length ? `Found ${found.length} clip candidate(s). Scores are rule-based heuristics — not virality predictions.` : "No candidates in the 15–60 s window. Try a longer transcript.");
      setBusy(false);
    }, 300);
  };
  const openEditor = () => {
    const c = candidates.find((x) => x.id === selected);
    if (!c) return;
    try { localStorage.setItem("clipmaster.selectedClip.v1", JSON.stringify(c)); } catch { /* ignore */ }
    router.push("/editor");
  };
  return (
    <AppShell title="AI Clip Generator">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-edge bg-panel p-4">
          <h2 className="font-semibold">1 · Source transcript</h2>
          <p className="mt-1 text-sm text-gray-400">Phase 5 transcription: import a transcript file, paste text (SRT / VTT / plain text / JSON — auto-detected), dictate live from your mic (experimental), or try the open-source Whisper model. Real file transcription needs the model; import works today.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={loadSample} disabled={busy} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold hover:bg-brand-500 disabled:opacity-50">Use sample transcript</button>
            <label className="cursor-pointer rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5">
              Import .srt / .vtt / .txt / .json
              <input type="file" accept=".srt,.vtt,.txt,.json" className="hidden" onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            <button onClick={usePasted} disabled={busy || !pasted.trim()} className="rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5 disabled:opacity-50">Parse pasted text</button>
          </div>
          <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={5} placeholder='Paste transcript text, SRT/VTT, or JSON: [{"start":0,"end":12,"text":"Hello world."}]' className="mt-3 w-full rounded-lg border border-edge bg-surface p-3 font-mono text-xs" />
          <div className="mt-3 flex flex-wrap gap-2">
            {!listening
              ? <button onClick={startListening} disabled={busy || !isWebSpeechSupported()} className="rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5 disabled:opacity-50">🎙 Dictate from mic (experimental)</button>
              : <button onClick={stopListening} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-500">■ Stop listening</button>}
            <button onClick={tryWhisper} disabled={busy} className="rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5 disabled:opacity-50">Try Whisper model (lazy load)</button>
          </div>
          {!isWebSpeechSupported() && <p className="mt-2 text-xs text-gray-500">Mic dictation needs Chrome or Edge (Web Speech API not detected in this browser).</p>}
          {liveText && <p className="mt-3 rounded-lg bg-surface p-3 text-sm text-gray-300">{liveText}</p>}
          {segments.length > 0 && <p className="mt-2 text-sm text-gray-300">{segments.length} segments loaded · {segments[segments.length - 1]?.end}s total</p>}
          <button onClick={run} disabled={busy || !segments.length} className="mt-4 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold hover:bg-brand-500 disabled:opacity-50">2 · Generate clips</button>
          {status && <p className="mt-3 text-sm text-gray-300">{status}</p>}
          <p className="mt-3 text-xs text-gray-500">Pipeline: metadata → audio → transcript → sentences → context scoring → candidates → dedupe → titles. Each candidate shows its score breakdown.</p>
        </div>
        <div className="space-y-3">
          <h2 className="font-semibold">Clip candidates</h2>
          {candidates.length === 0 && <p className="text-sm text-gray-400">No candidates yet — run the generator.</p>}
          {candidates.map((c) => (
            <ClipCard key={c.id} clip={c} selected={selected === c.id} onSelect={() => setSelected(c.id)} onEdit={() => { setSelected(c.id); try { localStorage.setItem("clipmaster.selectedClip.v1", JSON.stringify(c)); } catch { /* ignore */ } router.push("/editor"); }} />
          ))}
          {candidates.length > 0 && <button onClick={openEditor} className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold hover:bg-brand-500">Open selected clip in Editor →</button>}
        </div>
      </div>
    </AppShell>
  );
}
