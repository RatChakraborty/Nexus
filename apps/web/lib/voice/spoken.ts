/**
 * What NEXUS says aloud is not what it shows. The screen keeps the exact text; the voice gets a version written
 * to be heard: names respelled so the voices say them right, numbers and units in words, symbols and links
 * dropped, and only the first sentences, since reading a whole answer word for word sounds like a screen reader.
 *
 * Every voice NEXUS uses (Kokoro and Piper through espeak-ng, and the browser's own) guesses pronunciation
 * from spelling, so names are respelled the way they sound. Checked with espeak-ng's phonemes:
 * "Ratul" alone comes out as "RAT-ull" (ɹˈæɾʌl); "Rah-tool" as ɹˈɑːtˈuːl.
 */

/** Names and terms, as written → as they should sound. Whole words, case-sensitive. */
export const PRONUNCIATIONS: [RegExp, string][] = [
  [/\bRatul\b/g, "Rah-tool"],
  [/\bChakraborty\b/g, "Chuckra-borty"],
  [/\bTikhomirov\b/g, "Tikho-meerov"],
  [/\bI\.N\.S\.I\.G\.H\.T\.?/g, "Insight"],
  [/\bNEXUS\b/g, "Nexus"],
  [/\bEXODUS\b/g, "Exodus"],
  [/\bLoRA\b/g, "Laura"],
  [/\bFrontEndSLM\b/g, "Front End S L M"],
  [/\bMarketBugs\b/g, "Market Bugs"],
  [/\bSQL\b/g, "S Q L"],
  [/\bGSM8K\b/g, "G S M 8 K"],
];

const ABBREVIATIONS: [RegExp, string][] = [
  [/\bB\.S\.(?=\s|$)/g, "bachelor's degree"],
  [/\bB\.A\.(?=\s|$)/g, "bachelor's degree"],
  [/\bProf\.\s/g, "Professor "],
  [/\bDr\.\s/g, "Doctor "],
  [/\be\.g\.,?\s/gi, "for example, "],
  [/\bi\.e\.,?\s/gi, "that is, "],
  [/\betc\./gi, "and so on"],
  [/\bvs\.?\s/gi, "versus "],
  [/\bapprox\.\s/gi, "about "],
  [/\bno\.\s(?=\d)/gi, "number "],
];

const MONTHS: Record<string, string> = {
  Jan: "January", Feb: "February", Mar: "March", Apr: "April", Jun: "June", Jul: "July", Aug: "August",
  Sep: "September", Sept: "September", Oct: "October", Nov: "November", Dec: "December",
};

const UNITS: Record<string, [string, string]> = {
  KB: ["kilobyte", "kilobytes"], MB: ["megabyte", "megabytes"], GB: ["gigabyte", "gigabytes"], TB: ["terabyte", "terabytes"],
  ms: ["millisecond", "milliseconds"], s: ["second", "seconds"], min: ["minute", "minutes"], h: ["hour", "hours"],
  km: ["kilometre", "kilometres"], m: ["metre", "metres"], cm: ["centimetre", "centimetres"], mm: ["millimetre", "millimetres"],
  Hz: ["hertz", "hertz"], kHz: ["kilohertz", "kilohertz"], GHz: ["gigahertz", "gigahertz"],
};

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function underThousand(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? `-${ONES[r % 10]}` : ""}`;
  if (!h) return rest;
  return r ? `${ONES[h]} hundred ${rest}` : `${ONES[h]} hundred`;
}

/** 238 → "two hundred thirty-eight"; up to the trillions. */
export function integerWords(n: number): string {
  if (n < 1000) return underThousand(n);
  const scales: [number, string][] = [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  const parts: string[] = [];
  let left = n;
  for (const [size, word] of scales) {
    if (left >= size) {
      parts.push(`${underThousand(Math.floor(left / size))} ${word}`);
      left %= size;
    }
  }
  if (left) parts.push(underThousand(left));
  return parts.join(" ");
}

/** "142.75" → "one hundred forty-two point seven five". */
export function numberWords(raw: string): string {
  const [whole, frac] = raw.replace(/,/g, "").split(".");
  const w = integerWords(Number(whole || "0"));
  return frac ? `${w} point ${frac.split("").map((d) => ONES[Number(d)]).join(" ")}` : w;
}

/** 2026 → "twenty twenty-six", 2005 → "two thousand five", 1999 → "nineteen ninety-nine". */
export function yearWords(y: number): string {
  if (y >= 2000 && y < 2010) return integerWords(y);
  const hi = Math.floor(y / 100);
  const lo = y % 100;
  return `${underThousand(hi)} ${lo === 0 ? "hundred" : lo < 10 ? `oh ${ONES[lo]}` : underThousand(lo)}`;
}

// "2,048" and "142.75", but not the comma after "$11,".
const NUM = String.raw`(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?`;

/** "ratulc@andrew.cmu.edu" said as "Rah-tool C at andrew dot C M U dot E D U". */
function sayEmail(address: string): string {
  const letters = (w: string) => w.toUpperCase().split("").join(" ");
  const [local, domain] = address.split("@");
  const spoken = local
    .split(/(ratul)/i)
    .filter(Boolean)
    .map((p) => (/^ratul$/i.test(p) ? "Ratul" : p.length <= 3 ? letters(p) : p))
    .join(" ");
  const host = domain
    .split(".")
    .map((p) => (p === "com" ? "com" : p.length <= 3 ? letters(p) : p))
    .join(" dot ");
  return `${spoken} at ${host}`;
}

/** The reply rewritten to be heard (all of it; see spokenReply for the short version). */
export function speakable(text: string): string {
  let t = ` ${text} `;
  t = t.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, sayEmail);
  // Links, paths and markup are for reading, not hearing.
  t = t.replace(/https?:\/\/\S+|www\.\S+/g, "");
  t = t.replace(/\(\s*\/[\w/-]*\s*\)/g, "").replace(/(^|\s)\/[a-z][\w/-]*/g, "$1");
  t = t.replace(/[*_#`]+/g, "");
  for (const [re, s] of ABBREVIATIONS) t = t.replace(re, s);
  for (const [re, s] of PRONUNCIATIONS) t = t.replace(re, s);
  // Names with digits in them ("Qwen3-4B", "YOLOv3") are left for the voice to read as written.
  const kept: string[] = [];
  t = t.replace(/\b[A-Za-z]+\d[\w.-]*[\w]|\b[A-Za-z]+-\d[\w.-]*[\w]/g, (m) => `\uE000${String.fromCharCode(97 + kept.push(m) - 1)}\uE001`);
  // Months before years: "Dec 2026" → "December 2026".
  t = t.replace(/\b(Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\b\.?(?=\s+\d)/g, (m, k: string) => MONTHS[k] ?? m);
  // Ranges and arrows: "81–143x" → "81 to 143x", "63% → 77%" → "63% to 77%".
  t = t.replace(new RegExp(`(?<![\\w.])(${NUM}%?)\\s*[–—-]\\s*(?=\\d)`, "g"), "$1 to ");
  t = t.replace(/\s*(?:→|->|⟶)\s*/g, " to ");
  t = t.replace(/(^|[\s(,])[−–-](?=\d)/g, "$1minus ");
  // Decades: "the 2020s" → "the twenty twenties".
  t = t.replace(/\b((?:19|20)\d0)s\b/g, (_, y: string) => yearWords(Number(y)).replace(/y$/, "ies").replace(/(\w)$/, (c) => (c === "s" ? c : `${c}s`)));
  // Money, percentages, multipliers, units and suffixes.
  t = t.replace(new RegExp(`\\$(${NUM})(k|K|M|B)?`, "g"), (_, n: string, s?: string) => `${numberWords(n)}${s ? ` ${{ k: "thousand", K: "thousand", M: "million", B: "billion" }[s]}` : ""} dollars`);
  t = t.replace(new RegExp(`(${NUM})\\s*%`, "g"), (_, n: string) => `${numberWords(n)} percent`);
  t = t.replace(new RegExp(`(${NUM})\\s*[x×](?![a-z])`, "gi"), (_, n: string) => `${numberWords(n)} times`);
  t = t.replace(new RegExp(`(${NUM})\\s*(KB|MB|GB|TB|kHz|GHz|Hz|ms|min|km|cm|mm|m|s|h)\\b`, "g"), (m: string, n: string, u: string, at: number, all: string) => {
    // "a 238 MB model" is "a 238-megabyte model".
    const adjective = /\b(?:a|an)\s+$/i.test(all.slice(0, at)) || Number(n) === 1;
    return `${numberWords(n)} ${UNITS[u][adjective ? 0 : 1]}`;
  });
  t = t.replace(new RegExp(`(${NUM})\\s*(k|K)\\b`, "g"), (_, n: string) => `${numberWords(n)} thousand`);
  t = t.replace(new RegExp(`(?<![\\w.])(${NUM})\\s*M\\b`, "g"), (_, n: string) => `${numberWords(n)} million`);
  t = t.replace(new RegExp(`(?<![\\w.])(${NUM})\\s*B\\b`, "g"), (_, n: string) => `${numberWords(n)} billion`);
  // Ordinals and years, then every other number.
  t = t.replace(/\b(\d+)(st|nd|rd|th)\b/g, (_, n: string) => ordinalWords(Number(n)));
  t = t.replace(/(?<![\d.,])\b(19\d\d|20\d\d)\b(?![\d.,]\d)/g, (_, y: string) => yearWords(Number(y)));
  t = t.replace(new RegExp(`(?<![\\w.])${NUM}`, "g"), (n) => numberWords(n.replace(/[.,]$/, "")) + (/[.,]$/.test(n) ? n.at(-1) : ""));
  // Symbols: said, or turned into pauses.
  t = t.replace(/\s*&\s*/g, " and ").replace(/\s*\+\s*/g, " plus ").replace(/\s*=\s*/g, " equals ");
  t = t.replace(/\s*[·•|]\s*/g, ", ").replace(/\s+\/\s+/g, ", ").replace(/\s+[—–-]\s+/g, ", ").replace(/[“”"«»]/g, "");
  t = t.replace(/\s*\(\s*/g, ", ").replace(/\s*\)\s*(?=[.,;:!?])/g, "").replace(/\s*\)\s*/g, ", ");
  t = t.replace(/[↗↘↑↓★☆]/g, "");
  t = t.replace(/\uE000([a-z])\uE001/g, (_, c: string) => kept[c.charCodeAt(0) - 97]);
  // A sentence left without its link ("See or") loses the stub.
  t = t.replace(/\b(?:See|Open|Visit)\s+(?:or\s+)?(?=[.!?]|$)/g, "");
  return t.replace(/\s+([,.;:!?])/g, "$1").replace(/([,;:])(?:\s*[,;:])+/g, "$1").replace(/,\s*\./g, ".").replace(/\s+/g, " ").trim().replace(/[,;:]$/, "");
}

function ordinalWords(n: number): string {
  const w = integerWords(n);
  const irregular: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };
  return w.replace(/(\w+)$/, (last) => irregular[last] ?? (last.endsWith("y") ? `${last.slice(0, -1)}ieth` : `${last}th`));
}

/** Split into sentences without breaking on decimals or initials (run after speakable, which removes most). */
export function sentences(text: string): string[] {
  return (text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

/**
 * The reply as NEXUS says it: speakable, and only as much as is comfortable to listen to. The rest stays on
 * screen, and NEXUS says so.
 */
export function spokenReply(text: string, maxChars = 320): string {
  const all = sentences(speakable(text));
  const out: string[] = [];
  let used = 0;
  for (const s of all) {
    if (out.length && used + s.length > maxChars) break;
    out.push(s);
    used += s.length + 1;
  }
  if (out.length < all.length) out.push("The rest is on screen.");
  return out.join(" ");
}
