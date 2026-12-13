import { RESUME_TRACKS } from "@/lib/content/resume-tracks";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ALLOWED_ROUTES, CASE_STUDY_SECTIONS, actionSchema, type ActionEnvelope } from "@/lib/actions/schema";
import { getProject } from "@/lib/content/registry";
import { resolveSources } from "./knowledge";
import { SYSTEM_PROMPT } from "./prompt";
import type { ChatRequest, ChatResponse } from "./types";

export const MODEL = process.env.NEXUS_MODEL || "claude-opus-5-5";

/** Flat schema for structured output; converted to the typed action union afterwards. */
const modelOutputSchema = z.object({
  reply: z.string(),
  sources: z.array(z.string()),
  actions: z.array(
    z.object({
      type: z.enum(["navigate", "open_project", "highlight_section", "open_resume", "open_radio", "open_screening_room", "show_contact", "configure_demo", "run_demo"]),
      route: z.enum(ALLOWED_ROUTES).nullable(),
      slug: z.string().nullable(),
      track: z.enum(RESUME_TRACKS).nullable(),
      section: z.enum(CASE_STUDY_SECTIONS).nullable(),
      params: z
        .object({
          model: z.enum(["gbm", "merton"]).nullable(),
          mu: z.number().nullable(),
          sigma: z.number().nullable(),
          horizon: z.number().nullable(),
          steps: z.number().int().nullable(),
          paths: z.number().int().nullable(),
          seed: z.number().int().nullable(),
          jump_lambda: z.number().nullable(),
          jump_mu: z.number().nullable(),
          jump_sigma: z.number().nullable(),
        })
        .nullable(),
    }),
  ),
});
type ModelOutput = z.infer<typeof modelOutputSchema>;

let client: Anthropic | null = null;
export function isModelConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}
function getClient() {
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  return client;
}

/** Convert model output into validated envelopes; anything invalid is dropped, never repaired. */
export function toEnvelopes(raw: ModelOutput["actions"], requestId: string): ActionEnvelope[] {
  const out: ActionEnvelope[] = [];
  raw.slice(0, 4).forEach((a, i) => {
    let candidate: unknown;
    switch (a.type) {
      case "navigate":
        candidate = { type: a.type, route: a.route };
        break;
      case "open_project":
        candidate = { type: a.type, slug: a.slug };
        break;
      case "highlight_section":
        candidate = { type: a.type, section: a.section };
        break;
      case "configure_demo": {
        const params = Object.fromEntries(Object.entries(a.params ?? {}).filter(([, v]) => v !== null));
        candidate = { type: a.type, demo: "stochastic-simulation", params };
        break;
      }
      case "run_demo":
        candidate = { type: a.type, demo: "stochastic-simulation" };
        break;
      case "open_resume":
        candidate = a.track ? { type: a.type, track: a.track } : { type: a.type };
        break;
      default:
        candidate = { type: a.type };
    }
    const parsed = actionSchema.safeParse(candidate);
    if (!parsed.success) return;
    if (parsed.data.type === "open_project" && !getProject(parsed.data.slug)) return;
    out.push({ id: `${requestId}_${i}`, action: parsed.data });
  });
  return out;
}

export async function modelRespond(req: ChatRequest, requestId: string): Promise<ChatResponse> {
  const history: Anthropic.Beta.BetaMessageParam[] = req.messages.map((m) => ({ role: m.role, content: m.text }));
  const last = history.pop()!;
  const context = [`The visitor is on ${req.pathname}.`];
  if (req.actionResults.length) {
    context.push(`Results of your previous actions: ${req.actionResults.map((r) => `${r.type} ${r.ok ? "succeeded" : "failed"} (${r.detail})`).join("; ")}.`);
  }
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    ...history,
    { role: "user", content: [{ type: "text", text: `[page context] ${context.join(" ")}` }, { type: "text", text: String(last.content) }] },
  ];

  const response = await getClient().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    messages,
    output_config: { effort: "low", format: betaZodOutputFormat(modelOutputSchema) },
  });

  if (response.stop_reason === "refusal") {
    return { reply: "I can't help with that one. I'm happy to talk about the projects, though.", sources: [], actions: [], mode: "model" };
  }
  const out = response.parsed_output;
  if (!out) throw new Error(`unparseable model output (stop_reason=${response.stop_reason})`);
  return {
    reply: out.reply.trim().slice(0, 1200),
    sources: resolveSources(out.sources),
    actions: toEnvelopes(out.actions, requestId),
    mode: "model",
  };
}
