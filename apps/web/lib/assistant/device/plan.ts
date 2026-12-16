/**
 * The on-device answer path. Everything here runs in the visitor's browser:
 * the keyword responder chooses the sources and site actions (the same
 * validated contract as the server), and the small model only rewrites the
 * answer from those sources. If its wording can't be checked against them,
 * the keyword answer stands.
 */
import { profile } from "@/lib/content/registry";
import { groundingFor } from "../knowledge";
import { localRespond } from "../local";
import type { ChatRequest, ChatResponse } from "../types";
import type { ChatMessage } from "./protocol";

export type DevicePlan = {
  base: ChatResponse;
  /** Present when the small model should write the reply. */
  prompt?: ChatMessage[];
  /** Approved text the model's reply must stay within. */
  reference?: string;
};

export function systemPrompt(): string {
  return [
    `You rewrite answers for visitors to ${profile.name}'s portfolio website.`,
    "Rewrite the given answer as two or three friendly, plain sentences that respond to the visitor's question.",
    "Use only information that is in the given answer. Do not add facts, names, titles, numbers or opinions.",
    `Refer to ${profile.shortName} by name, never as "I" and without gendered pronouns. No lists, no markdown.`,
  ].join(" ");
}

export function planDeviceAnswer(req: ChatRequest): DevicePlan {
  const base = localRespond(req);
  if (!base.explain) return { base };
  // A sub-1B model invents details when handed long notes, so it only rewords the
  // checked answer. The notes are kept as the reference its wording is judged against.
  const notes = groundingFor(base.explain.sources);
  if (!notes) return { base };
  const question = req.messages[req.messages.length - 1].text;
  return {
    base,
    reference: `${base.reply}\n${notes}`,
    prompt: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: `Visitor's question: ${question}\n\nAnswer to rewrite:\n${base.reply}` },
    ],
  };
}

const NUMBER = /\d[\d,.]*\s*(?:%|k|m|b|bn|x)?/gi;

/** Numbers in the model's reply that appear nowhere in the approved reference. */
export function unsupportedNumbers(reply: string, reference: string): string[] {
  const ref = reference.toLowerCase().replace(/,/g, "");
  return (reply.match(NUMBER) ?? [])
    .map((n) => n.trim().replace(/[.,]+$/, ""))
    // Whole-number match: "v0.1" is not supported by "v0.1.0", nor "20" by "2020".
    .filter((n) => {
      if (!n) return false;
      const esc = n.toLowerCase().replace(/,/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return !new RegExp(`(?<![\\d.])${esc}(?!\\.?\\d)`).test(ref);
    });
}

const STOP = new Set(
  ("the a an and or but of to in on at for with from by as is are was were be been being it its this that these those he she they them their there here which who whom whose what when where why how not no yes can could will would should may might also more most very just than then so such into about over under after before between through during each other some any all both only own same too his her has have had do does did done using used use well like make makes made one two three include includes including based while where" +
    // Framing words a rewording may add without stating a fact.
    " here what's it's that's there's page details project projects documented result results status main caveats limitations limitation steps step order brief overview works work taken part roles still currently sure".split(" ").join(" ")
  ).split(" "),
);
const words = (t: string) => t.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ings?|ed|es|s|ly)$/, "");

/** Share of the reply's content words that appear in the reference (0 to 1). */
export function support(reply: string, reference: string): number {
  const ref = new Set(words(reference).map(stem));
  const ws = words(reply);
  if (!ws.length) return 0;
  return ws.filter((w) => ref.has(stem(w))).length / ws.length;
}

export type ReplyCheck = { ok: true; text: string } | { ok: false; reason: "length" | "number" | "link" | "pronoun" | "unsupported" | "mismatch" | "repetition" };

const squash = (t: string) => t.toLowerCase().replace(/\s+/g, " ");

/** "Name (detail)" pairs must appear as written: catches details moved onto the wrong item. */
export function mismatchedPairs(reply: string, reference: string): string[] {
  const ref = squash(reference);
  return [...reply.matchAll(/([A-Z][\w.+-]*) \(([^()]{2,80})\)/g)].map((m) => m[0]).filter((pair) => !ref.includes(squash(pair)));
}

const sixGrams = (t: string) => {
  const w = squash(t).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const counts = new Map<string, number>();
  for (let i = 0; i + 6 <= w.length; i++) {
    const k = w.slice(i, i + 6).join(" ");
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
};

/** True when a run of six words repeats more often than it does in the reference (the model is looping). */
export function repeats(reply: string, reference = ""): boolean {
  const ref = sixGrams(reference);
  for (const [k, n] of sixGrams(reply)) if (n > 1 && n > (ref.get(k) ?? 0)) return true;
  return false;
}

/** Check the model's reply against the approved reference, saying why it fails. */
export function checkDeviceReply(reply: string, reference: string): ReplyCheck {
  const text = reply.replace(/[*#`_]+/g, "").replace(/\s+/g, " ").trim();
  if (text.length < 20 || text.length > 900) return { ok: false, reason: "length" };
  if (unsupportedNumbers(text, reference).length) return { ok: false, reason: "number" };
  if (/https?:\/\/|www\./i.test(text)) return { ok: false, reason: "link" };
  // It speaks about Ratul by name: never as Ratul, and without assuming pronouns.
  if (/(^|[\s"“(])(I(?=[\s'’,])|my|me|he|him|his|she|her|hers)\b/i.test(text) || /(^|[\s"“(])I$/.test(text)) return { ok: false, reason: "pronoun" };
  // Nearly every content word must come from the approved text.
  if (support(text, reference) < 0.85) return { ok: false, reason: "unsupported" };
  if (mismatchedPairs(text, reference).length) return { ok: false, reason: "mismatch" };
  // Repetition is judged against the answer being reworded, not the notes (which restate it).
  const draft = reference.split("\n[source:")[0];
  if (repeats(text, draft)) return { ok: false, reason: "repetition" };
  return { ok: true, text };
}

/** The reply to show, or null to keep the keyword answer. */
export function acceptDeviceReply(reply: string, reference: string): string | null {
  const c = checkDeviceReply(reply, reference);
  return c.ok ? c.text : null;
}
