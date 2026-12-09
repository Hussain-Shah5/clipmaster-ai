"use client";
export default function VideoPreview({ src, title }: { src: string; title?: string }) {
  if (!src) return <div className="flex aspect-[9/16] max-w-xs items-center justify-center rounded-xl border border-edge bg-panel text-sm text-gray-400">No video selected — upload or use the sample.</div>;
  return (
    <div className="max-w-xs">
      <video src={src} controls playsInline className="aspect-[9/16] w-full rounded-xl border border-edge bg-black object-cover" />
      {title && <p className="mt-2 text-sm text-gray-400">{title}</p>}
    </div>
  );
}
