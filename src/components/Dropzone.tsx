"use client";
import { useRef, useState } from "react";
import { validateFileQueue } from "@/lib/validation";

export default function Dropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [msg, setMsg] = useState<string>("");
  const handle = (list: FileList | null) => {
    const files = list ? Array.from(list) : [];
    if (!files.length) return;
    const q = validateFileQueue(files);
    setMsg(
      q.rejected === 0
        ? `✓ ${q.accepted} file(s) passed validation.`
        : `✓ ${q.accepted} accepted · ✗ ${q.rejected} rejected (see queue below).`,
    );
    onFiles(files);
  };
  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${drag ? "border-brand-400 bg-brand-600/10" : "border-edge bg-panel hover:border-brand-500"}`}>
        <p className="text-lg font-semibold">Drop video(s) here, or click to browse</p>
        <p className="mt-2 text-sm text-gray-400">MP4 · MOV · WebM — multiple files allowed. Up to 500 MB recommended for browser processing (hard limit 2 GB). Files stay in your browser — nothing is uploaded to a server.</p>
        <input ref={input} type="file" multiple accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm" className="hidden" onChange={(e) => { handle(e.target.files); e.target.value = ""; }} />
      </div>
      {msg && <p className="mt-3 text-sm text-gray-300">{msg}</p>}
    </div>
  );
}
