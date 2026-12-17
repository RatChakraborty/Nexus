import { RESUME_TRACKS } from "@/lib/content/resume-tracks";
import { z } from "zod";
import { simulationOverridesSchema } from "@/lib/demo/params";

/** Internal routes the assistant may navigate to. Anything else is rejected. */
export const ALLOWED_ROUTES = ["/", "/work", "/weekly", "/about", "/resume", "/perimeter", "/nexus", "/radio", "/screening-room", "/arcade", "/contact"] as const;
export type AllowedRoute = (typeof ALLOWED_ROUTES)[number];

/** Section anchors present on every case study page. */
export const CASE_STUDY_SECTIONS = ["overview", "problem", "approach", "architecture", "decisions", "results", "limitations", "evidence", "demo"] as const;

const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("navigate"), route: z.enum(ALLOWED_ROUTES) }).strict(),
  z.object({ type: z.literal("open_project"), slug: kebab }).strict(),
  z.object({ type: z.literal("highlight_section"), section: z.enum(CASE_STUDY_SECTIONS) }).strict(),
  z.object({ type: z.literal("open_resume"), track: z.enum(RESUME_TRACKS).optional() }).strict(),
  z.object({ type: z.literal("open_radio") }).strict(),
  z.object({ type: z.literal("open_screening_room") }).strict(),
  z.object({ type: z.literal("show_contact") }).strict(),
  z.object({ type: z.literal("configure_demo"), demo: z.literal("stochastic-simulation"), params: simulationOverridesSchema }).strict(),
  // Running is never automatic: this action only offers a Run button the visitor must press.
  z.object({ type: z.literal("run_demo"), demo: z.literal("stochastic-simulation") }).strict(),
]);
export type Action = z.infer<typeof actionSchema>;

export const actionEnvelopeSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/),
  action: actionSchema,
});
export type ActionEnvelope = z.infer<typeof actionEnvelopeSchema>;

export type ActionResult = { id: string; type: string; ok: boolean; detail: string };

export const ACTION_TYPES = actionSchema.options.map((o) => o.shape.type.value);
