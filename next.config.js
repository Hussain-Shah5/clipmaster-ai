/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static-friendly defaults for Cloudflare Pages (Phase 12).
  // No server-side secrets: all processing is browser-side in Phase 1.
};
module.exports = nextConfig;
