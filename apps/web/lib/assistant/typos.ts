/**
 * Visitors misspell names ("Raul", "Rahul", "Nautlius"). Before the keyword responder reads a question, words
 * that are one slip away from a name NEXUS knows are corrected to it. The list holds only distinctive names, so
 * ordinary English words are left alone ("hall" is not corrected to Halo, nor "parameter" to Perimeter).
 */
import { profile, projects } from "@/lib/content/registry";

/** Optimal string alignment distance: edits, counting a swap of neighbouring letters as one. */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** Project titles too close to everyday words to correct safely. */
const COMMON = new Set(["halo", "pact", "intent", "insight"]);
/** Real words within reach of a name: left as typed. */
const REAL_WORDS = new Set(["parameter", "parameters", "perimeters", "nautical", "minerval", "rational", "radial"]);

type Known = { word: string; display: string; maxEdits: number };

function knownNames(): Known[] {
  const names: Known[] = [];
  const add = (display: string, maxEdits: number) => names.push({ word: display.toLowerCase(), display, maxEdits });
  for (const part of profile.name.split(/\s+/)) add(part, part.length >= 8 ? 2 : 1);
  add("Tikhomirov", 2);
  for (const p of projects) {
    const title = p.title.replace(/[^A-Za-z]/g, "");
    // One-word titles only (longer titles are matched by their aliases). Two slips only in long ones.
    if (/\s/.test(p.title) || title.length < 5 || COMMON.has(title.toLowerCase())) continue;
    add(p.title, title.length >= 7 ? 2 : 1);
  }
  return names;
}

let cache: Known[] | null = null;

/** The question with misspelled names corrected ("Tell me about Raul" → "Tell me about Ratul"). */
export function correctTypos(text: string): string {
  cache ??= knownNames();
  return text.replace(/[A-Za-z][A-Za-z.]*[A-Za-z]|[A-Za-z]/g, (token) => {
    const lower = token.toLowerCase();
    if (lower.length < 4 || REAL_WORDS.has(lower)) return token;
    let best: Known | null = null;
    let bestD = Infinity;
    for (const k of cache!) {
      if (lower === k.word) return token;
      if (Math.abs(lower.length - k.word.length) > k.maxEdits) continue;
      const dist = editDistance(lower, k.word);
      if (dist <= k.maxEdits && dist < bestD) {
        best = k;
        bestD = dist;
      }
    }
    return best ? best.display : token;
  });
}
