import { z } from "zod";
import type { ActionEnvelope, ActionResult } from "@/lib/actions/schema";

export const chatRequestSchema = z
  .object({
    messages: z
      .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().min(1).max(1200) }))
      .min(1)
      .max(16),
    pathname: z.string().max(200).regex(/^\/[\w\-/]*$/),
    actionResults: z
      .array(z.object({ id: z.string().max(64), type: z.string().max(40), ok: z.boolean(), detail: z.string().max(200) }))
      .max(10)
      .default([]),
  })
  .strict()
  .refine((r) => r.messages.at(-1)?.role === "user", { message: "last message must be from the user" })
  .refine((r) => (r.messages.at(-1)?.text.length ?? 0) <= 600, { message: "message too long (600 characters max)" });
export type ChatRequest = z.infer<typeof chatRequestSchema>;

export type Source = { id: string; title: string; href: string };

export type ChatResponse = {
  reply: string;
  sources: Source[];
  actions: ActionEnvelope[];
  mode: "model" | "local" | "device";
  /** Set by the keyword responder when its reply may be reworded by the on-device model from these sources. */
  explain?: { sources: string[] };
};

export type { ActionResult };
