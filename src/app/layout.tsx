import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClipMaster AI — Turn long videos into viral clips",
  description: "Zero-budget, browser-first AI video clipping. Upload, transcribe, find highlights, caption and export 9:16 clips — free.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-surface text-gray-100 antialiased">{children}</body>
    </html>
  );
}
