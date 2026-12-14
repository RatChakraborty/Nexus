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
    `You are NEXUS, the guide on ${profile.name}'s portfolio website.`,
    "Answer the visitor in two to four plain sentences, using only facts from the notes you are given.",
    `Refer to ${profile.shortName} by name, without gendered pronouns. Never invent numbers, dates, names, results or links.`,
    "If the notes don't answer the question, say that the site doesn't cover it.",
    "No lists, no headings, no markdown.",
  ].join(" ");
}

export function planDeviceAnswer(req: ChatRequest): DevicePlan {
  const base = localRespond(req);
  if (!base.explain) return { base };
  const notes = groundingFor(base.explain.sources);
  if (!notes) return { base };
  const question = req.messages[req.messages.length - 1].text;
  return {
    base,
    reference: `${notes}\n${base.reply}`,
    prompt: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: `Notes:\n${notes}\n\nA correct short answer:\n${base.reply}\n\nVisitor's question: ${question}` },
    ],
  };
}

const NUMBER = /\d[\d,.]*\s*(?:%|k|m|b|bn|x)?/gi;

/** Numbers in the model's reply that appear nowhere in the approved reference. */
export function unsupportedNumbers(reply: string, reference: string): string[] {
  const ref = reference.toLowerCase().replace(/,/g, "");
  return (reply.match(NUMBER) ?? [])
    .map((n) => n.trim().replace(/[.,]+$/, ""))
    .filter((n) => n && !ref.includes(n.toLowerCase().replace(/,/g, "")));
}

/** Decide whether the model's reply can replace the keyword answer. */
export function acceptDeviceReply(reply: string, reference: string): string | null {
  const text = reply.replace(/[*#`_]+/g, "").replace(/\s+/g, " ").trim();
  if (text.length < 20 || text.length > 1200) return null;
  if (unsupportedNumbers(text, reference).length) return null;
  if (/https?:\/\/|www\./i.test(text)) return null;
  return text;
}
