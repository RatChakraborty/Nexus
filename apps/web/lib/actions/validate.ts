import { getProject } from "@/lib/content/registry";
import { actionEnvelopeSchema, type ActionEnvelope, type ActionResult } from "./schema";

export type ValidationContext = {
  pathname: string;
  /** Present when the current page renders the simulation demo. */
  demoMounted: boolean;
};

export type Validated = { ok: true; envelope: ActionEnvelope } | { ok: false; result: ActionResult };

/** Validate an untrusted action envelope against the schema, the content registry and the current page. */
export function validateAction(raw: unknown, ctx: ValidationContext): Validated {
  const parsed = actionEnvelopeSchema.safeParse(raw);
  const id = typeof raw === "object" && raw && "id" in raw && typeof raw.id === "string" ? raw.id.slice(0, 64) : "unknown";
  const type =
    typeof raw === "object" && raw && "action" in raw && typeof raw.action === "object" && raw.action && "type" in raw.action
      ? String((raw.action as { type: unknown }).type).slice(0, 40)
      : "unknown";
  if (!parsed.success) {
    return { ok: false, result: { id, type, ok: false, detail: "rejected: invalid or unknown action" } };
  }
  const { action } = parsed.data;
  const fail = (detail: string): Validated => ({ ok: false, result: { id, type: action.type, ok: false, detail } });

  switch (action.type) {
    case "open_project":
      if (!getProject(action.slug)) return fail(`rejected: no public project "${action.slug}"`);
      break;
    case "highlight_section":
      if (!ctx.pathname.startsWith("/work/")) return fail("rejected: sections exist only on a project page");
      if (action.section === "demo" && !ctx.demoMounted) return fail("rejected: this project has no demo");
      break;
    case "configure_demo":
    case "run_demo":
      if (!ctx.demoMounted) return fail("rejected: open the Stochastic Inference Engine page first");
      break;
  }
  return { ok: true, envelope: parsed.data };
}
