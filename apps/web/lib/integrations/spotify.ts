const SPOTIFY = /^https:\/\/open\.spotify\.com\/(playlist|album|track|artist|episode|show)\/([A-Za-z0-9]{22})/;

/** Official embed URL for an open.spotify.com link, or null if the link is not a supported Spotify URL. */
export function spotifyEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(SPOTIFY);
  if (!m) return null;
  return `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=generator`;
}

export function spotifyEmbedHeight(kind: string): number {
  return kind === "track" || kind === "episode" ? 152 : 352;
}
