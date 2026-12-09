"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import Dropzone from "@/components/Dropzone";
import VideoPreview from "@/components/VideoPreview";
import { buildQueue, probeVideoMetadata, readFileInChunks, type QueueItem } from "@/lib/upload";
import { formatFileSize } from "@/lib/validation";
import { registerSessionFile } from "@/lib/session-files";
import { addProject, addJob } from "@/lib/storage";

export default function Upload() {
  const router = useRouter();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [note, setNote] = useState("");
  const controllers = useRef(new Map<string, AbortController>());

  const update = (id: string, patch: Partial<QueueItem>) =>
    setQueue((q) => q.map((item) => (item.id === id ? { ...item, ...patch } : item)));

  const processItem = async (item: QueueItem) => {
    const ctrl = new AbortController();
    controllers.current.set(item.id, ctrl);
    update(item.id, { status: "reading", progress: 0 });
    try {
      const meta = await probeVideoMetadata(item.file, ctrl.signal);
      update(item.id, { meta });
      await readFileInChunks(item.file, (loaded, total) => {
        update(item.id, { progress: total ? Math.round((loaded / total) * 100) : 100 });
      }, ctrl.signal);
      update(item.id, { status: "ready", progress: 100 });
      const srcId = registerSessionFile(item.file);
      try { sessionStorage.setItem(`clipmaster.src.${item.id}`, srcId); } catch { /* ignore */ }
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === "AbortError";
      update(item.id, { status: aborted ? "cancelled" : "error", error: aborted ? "Cancelled by you." : e instanceof Error ? e.message : "Processing failed." });
    } finally {
      controllers.current.delete(item.id);
    }
  };

  const onFiles = (files: File[]) => {
    const items = buildQueue(files);
    setQueue((q) => [...items, ...q]);
    items.filter((i) => i.validation.ok).forEach((i) => void processItem(i));
    setNote(`${items.length} file(s) added to the queue.`);
  };

  const cancelItem = (id: string) => {
    controllers.current.get(id)?.abort();
    update(id, { status: "cancelled" });
  };
  const removeItem = (id: string) => {
    controllers.current.get(id)?.abort();
    setQueue((q) => q.filter((i) => i.id !== id));
    if (previewId === id) { setPreviewId(null); setPreviewUrl(""); }
  };
  const showPreview = (item: QueueItem) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(item.file));
    setPreviewId(item.id);
  };

  const ready = queue.filter((i) => i.status === "ready");
  const createProjects = () => {
    ready.forEach((item) => {
      const id = `proj-${Date.now()}-${item.id}`;
      addProject({ id, title: item.file.name.replace(/\.[^.]+$/, ""), source: item.file.name, status: "processing", createdAt: new Date().toISOString(), clips: 0 });
      addJob({ id: `job-${Date.now()}-${item.id}`, projectId: id, kind: "upload+transcribe", status: "running", progress: 40, createdAt: new Date().toISOString(), note: "Browser-side preview ready. Transcription: import a transcript in /generate (Phase 5)." });
    });
    setNote(`${ready.length} project(s) created. Continue to AI Clips to generate candidates from a transcript.`);
  };

  const previewItem = queue.find((i) => i.id === previewId);
  return (
    <AppShell title="Upload video">
      <Dropzone onFiles={onFiles} />
      {note && <p className="mt-3 text-sm text-gray-300">{note}</p>}

      {queue.length > 0 && (
        <div className="mt-6 space-y-3">
          <h2 className="font-semibold">Queue ({queue.length} file{queue.length > 1 ? "s" : ""})</h2>
          {queue.map((item) => (
            <div key={item.id} className="rounded-2xl border border-edge bg-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{item.file.name} <span className="text-sm text-gray-400">· {formatFileSize(item.file.size)}</span></p>
                  <p className="mt-1 text-sm">
                    {item.status === "ready" && <span className="text-green-400">✓ Ready — {item.meta ? `${item.meta.duration}s · ${item.meta.width}×${item.meta.height}` : ""}</span>}
                    {item.status === "reading" && <span className="text-gray-300">Reading… {item.progress}%</span>}
                    {item.status === "queued" && <span className="text-gray-400">Queued…</span>}
                    {item.status === "cancelled" && <span className="text-gray-400">Cancelled.</span>}
                    {item.status === "error" && <span className="text-red-400">✗ {item.error}</span>}
                  </p>
                  {item.validation.warnings.map((w) => <p key={w} className="text-sm text-yellow-400">⚠ {w}</p>)}
                  {item.validation.errors.map((e) => <p key={e} className="text-sm text-red-400">✗ {e}</p>)}
                </div>
                <div className="flex gap-2">
                  {item.status === "ready" && <button onClick={() => showPreview(item)} className="rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">Preview</button>}
                  {(item.status === "reading" || item.status === "queued") && <button onClick={() => cancelItem(item.id)} className="rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">Cancel</button>}
                  <button onClick={() => removeItem(item.id)} className="rounded-lg border border-edge px-3 py-1.5 text-sm hover:bg-white/5">Remove</button>
                </div>
              </div>
              {(item.status === "reading" || item.status === "ready") && (
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full bg-brand-500 transition-all" style={{ width: `${item.progress}%` }} /></div>
              )}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button onClick={createProjects} disabled={ready.length === 0} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold hover:bg-brand-500 disabled:opacity-40">Create {ready.length} project(s)</button>
            {ready.length > 0 && <button onClick={() => router.push("/generate")} className="rounded-lg border border-edge px-4 py-2 text-sm hover:bg-white/5">Continue to AI Clips →</button>}
          </div>
        </div>
      )}

      {previewItem && previewUrl && (
        <div className="mt-6">
          <VideoPreview src={previewUrl} title={previewItem.file.name} />
          {previewItem.meta && <p className="mt-2 text-sm text-gray-400">Duration: {previewItem.meta.duration}s · Resolution: {previewItem.meta.width}×{previewItem.meta.height} · Size: {previewItem.meta.sizeMB} MB</p>}
        </div>
      )}
      <p className="mt-6 text-sm text-gray-500">Large files are processed in your browser, never sent through a serverless API body. Over 500 MB you will see a warning; over 2 GB the upload is refused with a smaller-file workflow suggestion. Progress above is real local read progress — cancel stops it immediately.</p>
    </AppShell>
  );
}
