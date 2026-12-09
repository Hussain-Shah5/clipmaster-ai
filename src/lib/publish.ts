/**
 * Publishing preparation (Phase 10) — metadata + manual checklists ONLY.
 *
 * - No platform API calls are made here (YouTube/TikTok/Instagram official
 *   APIs need OAuth, app review and account permissions — not available in
 *   the zero-budget MVP, and never faked).
 * - No unauthorised download code, no bypass of platform restrictions.
 * - What this module DOES: generate per-platform titles (within each
 *   platform's limits), descriptions, hashtag sets and best-practice notes,
 *   plus a manual upload checklist the user follows in the platform's own app.
 */
export type PlatformId = "youtube" | "tiktok" | "instagram";

export interface PlatformRules {
  id: PlatformId;
  name: string;
  titleMax: number;      // hard title/caption limit enforced here
  durationMax: number;   // seconds for the short-form slot
  aspect: string;
  hashtagMax: number;
  notes: string[];
  steps: string[];
}

export const PLATFORM_RULES: Record<PlatformId, PlatformRules> = {
  youtube: {
    id: "youtube", name: "YouTube Shorts", titleMax: 100, durationMax: 60, aspect: "9:16 · 1080×1920",
    hashtagMax: 5,
    notes: [
      "Titles over 100 characters are cut off — this generator enforces 100.",
      "Include #Shorts in the title or description so YouTube treats it as a Short.",
      "First 3 seconds decide retention; the hook belongs in the video, not the title.",
      "Keep the description short: Shorts viewers rarely expand it.",
    ],
    steps: ["Open YouTube Studio → Create → Upload videos", "Select your 9:16 MP4 (≤60 s for Shorts)", "Paste the generated title + description below", "Add #Shorts, publish"],
  },
  tiktok: {
    id: "tiktok", name: "TikTok", titleMax: 150, durationMax: 180, aspect: "9:16 · 1080×1920",
    hashtagMax: 5,
    notes: [
      "TikTok allows long captions, but the first ~150 characters are what viewers read — keep the hook there.",
      "3–5 targeted hashtags outperform a wall of tags.",
      "Post when your audience is active; TikTok Studio can schedule posts.",
      "Trending sounds help discovery — add them in the TikTok app, not here.",
    ],
    steps: ["Open TikTok → + → Upload", "Select your 9:16 MP4 (≤180 s)", "Paste title + hashtags", "Post — or schedule in TikTok Studio"],
  },
  instagram: {
    id: "instagram", name: "Instagram Reels", titleMax: 150, durationMax: 90, aspect: "9:16 · 1080×1920",
    hashtagMax: 8,
    notes: [
      "Reels captions are truncated after ~125–150 characters — front-load the hook.",
      "Up to 8 relevant hashtags; put the rest in a first comment if needed.",
      "Share the Reel to your feed as well as Reels for extra reach.",
      "Cover image matters: pick the most dramatic frame in the Instagram app.",
    ],
    steps: ["Open Instagram → + → Reel", "Select your 9:16 MP4 (≤90 s)", "Paste caption + hashtags", "Share to Reels"],
  },
};

export interface PublishMetadata {
  platform: PlatformId;
  title: string;
  description: string;
  hashtags: string;
  notes: string[];
  warnings: string[];
  durationMax: number;
}

const DEFAULT_HASHTAGS = ["#Shorts", "#VideoEditing", "#CreatorTips", "#AIClips"];

/** Truncate to a character limit without splitting a word when possible. */
export function truncateTitle(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1).trimEnd();
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut) + "…";
}

/** Generate per-platform metadata from a clip topic + optional excerpt. Pure/testable. */
export function generateMetadata(platform: PlatformId, input: { topic: string; excerpt?: string }): PublishMetadata {
  const rules = PLATFORM_RULES[platform];
  const topic = input.topic.replace(/\s+/g, " ").trim() || "Untitled clip";
  const warnings: string[] = [];
  const hashtags = DEFAULT_HASHTAGS.slice(0, rules.hashtagMax).join(" ");

  let title = topic;
  if (platform === "youtube" && !/#shorts/i.test(topic)) title = `${topic} #Shorts`;
  if (title.length > rules.titleMax) {
    warnings.push(`Title was ${title.length} characters — truncated to ${rules.titleMax} for ${rules.name}.`);
    title = truncateTitle(title, rules.titleMax);
  }

  const excerptLine = input.excerpt ? `\n\n"${input.excerpt}"` : "";
  const description =
    platform === "youtube"
      ? `${topic}${excerptLine}\n\nMade with ClipMaster AI (free, browser-first).\n${hashtags}`
      : platform === "tiktok"
        ? `${topic}${excerptLine}\n\n${hashtags}`
        : `${topic}${excerptLine}\n\nMade with ClipMaster AI.\n${hashtags}`;

  return { platform, title, description, hashtags, notes: rules.notes, warnings, durationMax: rules.durationMax };
}

export function manualChecklist(platform: PlatformId): string[] {
  return PLATFORM_RULES[platform].steps;
}
