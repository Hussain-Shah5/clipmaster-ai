"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { addProject } from "@/lib/storage";
import { registerSessionFile } from "@/lib/session-files";
import {
  classifyVideoLink,
  fetchDirectVideoFile,
  type LinkClassification,
} from "@/lib/link-import";

export default function Import() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [blocked, setBlocked] = useState<LinkClassification | null>(null);
  const [referenceSaved, setReferenceSaved] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const reset = () => {
    setErr(""); setMsg(""); setWarnings([]); setBlocked(null); setReferenceSaved(false); setProgress(0);
  };

  const saveReferenceOnly = () => {
    if (!blocked) return;
    addProject({
      id: `proj-${Date.now()}`,
      title: `Reference only — ${blocked.platform ?? "platform"} link`,
      source: url,
      status: "draft",
      createdAt: new Date().toISOString(),
      clips: 0,
    });
    setReferenceSaved(true);
    setMsg("Saved as a reference only — no video attached. To clip it, download your own video (steps above) and upload the file on the Upload page.");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    reset();
    const classification = classifyVideoLink(url);
    if (classification.kind === "other") return setErr(classification.reason);

    // Platform watch/share links can NEVER be clipped directly. Say so plainly
    // instead of pretending the link was imported (the old bug).
    if (classification.kind === "platform-blocked") {
      setBlocked(classification);
      setErr(
        `${classification.reason} Nothing was downloaded and no video was imported. ` +
          `If this is your own video, get the file with the platform's own download (steps below), then upload it on the Upload page.`,
      );
      return;
    }

    // Real direct-file import: fetch the video bytes in the browser.
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const { file, warnings: fetchWarnings } = await fetchDirectVideoFile(
        url,
        (loaded, total) => setProgress(total ? Math.round((loaded / total) * 100) : 0),
        ctrl.signal,
      );
      const srcId = registerSessionFile(file);
      try { sessionStorage.setItem("clipmaster.importedSrc", srcId); } catch { /* ignore */ }
      addProject({
        id: `proj-${Date.now()}`,
        title: file.name.replace(/\.[^.]+$/, ""),
        source: url,
        status: "processing",
        createdAt: new Date().toISOString(),
        clips: 0,
      });
      setWarnings(fetchWarnings);
      setMsg(`✓ Imported ${file.name} (${(file.size / 1048576).toFixed(1)} MB) from the link. Taking you to AI Clips — paste or import a transcript there to generate clips.`);
      setUrl("");
      setTimeout(() => router.push("/generate"), 1200);
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === "AbortError";
      setErr(
        aborted
          ? "Download cancelled."
          : error instanceof Error
            ? error.message
            : "Could not import that link. Upload the video file on the Upload page instead.",
      );
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <AppShell title="Import video">
      <div className="max-w-2xl rounded-2xl border border-edge bg-panel p-5">
        <p className="text-sm text-gray-400">
          Paste a <strong className="text-gray-200">direct video-file link</strong> (.mp4 / .mov / .webm) to fetch it in your browser,
          or a YouTube / TikTok / Instagram link to save it as a reference. ClipMaster does <strong className="text-gray-200">not</strong> download
          videos from other platforms.
        </p>
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/video.mp4 — or a YouTube link"
            disabled={busy}
            className="min-w-0 flex-1 rounded-lg border border-edge bg-surface px-3 py-2.5 text-sm"
          />
          <button disabled={busy || !url.trim()} className="rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold hover:bg-brand-500 disabled:opacity-40">
            {busy ? "Downloading…" : "Import"}
          </button>
          {busy && (
            <button type="button" onClick={() => abortRef.current?.abort()} className="rounded-lg border border-edge px-4 py-2.5 text-sm hover:bg-white/5">
              Cancel
            </button>
          )}
        </form>
        {busy && progress > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} /></div>
        )}
        {busy && <p className="mt-2 text-sm text-gray-300">Downloading… {progress}%</p>}
        {err && <p className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{err}</p>}
        {msg && <p className="mt-3 rounded-lg border border-green-500/40 bg-green-500/10 p-3 text-sm text-green-300">{msg}</p>}
        {warnings.map((w) => <p key={w} className="mt-2 text-sm text-yellow-400">⚠ {w}</p>)}

        {blocked && (
          <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-gray-200">
            <p className="font-semibold text-amber-300">This {blocked.platform} link cannot be clipped directly</p>
            <p className="mt-2">YouTube, TikTok and Instagram block downloads of their videos, and ClipMaster never downloads videos from other platforms or bypasses those blocks. Pasting the link does not give ClipMaster the video file.</p>
            <p className="mt-3 font-semibold">To clip your OWN video, do this instead:</p>
            <ol className="mt-1 list-decimal pl-5 text-gray-300">
              <li>Open <strong>YouTube Studio</strong> → <strong>Content</strong>.</li>
              <li>Find your video → click the three dots (⋮) → <strong>Download</strong>.</li>
              <li>Go to the <strong>Upload</strong> page here and upload that MP4 file.</li>
              <li>Then open <strong>AI Clips</strong> to generate clips from its transcript.</li>
            </ol>
            <p className="mt-2 text-gray-400">For TikTok / Instagram, use each app&apos;s own download / save option for your own video, then upload the file the same way.</p>
            {!referenceSaved ? (
              <button onClick={saveReferenceOnly} className="mt-3 rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5">
                Save this link as a reference only
              </button>
            ) : (
              <p className="mt-3 text-sm text-green-300">✓ Saved as &ldquo;Reference only — no video attached&rdquo; in your projects.</p>
            )}
          </div>
        )}

        <div className="mt-5 text-sm text-gray-400">
          <p className="font-semibold text-gray-200">Supported in the MVP</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Direct MP4 / MOV / WebM file links — fetched in your browser with progress, validated, then sent to AI Clips</li>
            <li>Your own YouTube / TikTok / Instagram videos — download via the platform&apos;s own tools, then upload the file</li>
            <li>Platform links saved as a labelled reference only — never as an imported video</li>
          </ul>
          <p className="mt-3 font-semibold text-gray-200">Not supported (by design)</p>
          <ul className="mt-1 list-disc pl-5">
            <li>Clipping a video straight from a YouTube / TikTok / Instagram watch or share link</li>
            <li>Unauthorised downloads of other creators&apos; videos</li>
            <li>Circumventing DRM or platform download blocks</li>
          </ul>
        </div>
      </div>
    </AppShell>
  );
}
