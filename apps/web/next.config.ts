import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, "..", "..");

// Content lives in /content at the repository root and is imported at build time.
const nextConfig: NextConfig = {
  turbopack: {
    root: repoRoot,
    // Piper's phonemizer (emscripten) has `require("fs")` / `require("path")` on its Node-only code paths.
    resolveAlias: {
      fs: { browser: "./lib/empty-module.ts" },
      path: { browser: "./lib/empty-module.ts" },
    },
  },
  outputFileTracingRoot: repoRoot,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: "/work/perimeter", destination: "/perimeter", permanent: true },
      { source: "/work/nexus", destination: "/nexus", permanent: true },
    ];
  },
  async headers() {
    const csp = (game: boolean) =>
      [
        "default-src 'self'",
        // 'wasm-unsafe-eval' lets the opt-in on-device model (and the Arcade's Python) compile WebAssembly; it does not allow eval().
        "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'" + (process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""),
        // Adobe Fonts serves Supria Sans (stylesheet from use.typekit.net, which imports a usage counter from p.typekit.net).
        "style-src 'self' 'unsafe-inline' https://use.typekit.net https://p.typekit.net",
        // The game's 3D models carry textures that three.js decodes from blob: URLs.
        "img-src 'self' data: https://i.scdn.co https://a.ltrbxd.com" + (game ? " blob:" : ""),
        "font-src 'self' https://use.typekit.net",
        // Model weights for the opt-in on-device assistant come from Hugging Face.
        "connect-src 'self' https://huggingface.co https://*.huggingface.co https://*.hf.co" + (game ? " blob: data:" : ""),
        "worker-src 'self' blob:",
        "frame-src 'self' https://open.spotify.com",
        "media-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        // Only the Arcade page may show the game, in a frame on this same site.
        game ? "frame-ancestors 'self'" : "frame-ancestors 'none'",
      ].join("; ");
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      // Isolates the browsing context from cross-origin popups. COEP is deliberately not set: require-corp blocks the
      // Letterboxd posters and the Spotify player (neither sends CORP), so on-device wasm stays single-threaded.
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
    ];
    return [
      {
        source: "/((?!arcade/exodus/).*)",
        headers: [...common, { key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: csp(false) }],
      },
      {
        source: "/arcade/exodus/:path*",
        headers: [...common, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Content-Security-Policy", value: csp(true) }],
      },
    ];
  },
};

export default nextConfig;
