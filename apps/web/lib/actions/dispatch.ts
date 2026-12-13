"use client";

import { getProject, projectHref } from "@/lib/content/registry";
import { useNexus } from "@/lib/store";
import type { ActionEnvelope, ActionResult } from "./schema";
import { validateAction } from "./validate";

const handled = new Set<string>();

export type Navigator = { push: (href: string) => void };

/**
 * Apply assistant actions in order. Each is re-validated in the browser against the
 * live page. Navigation is dropped if the visitor navigated manually after asking.
 */
export function dispatchActions(envelopes: unknown[], opts: { router: Navigator; pathname: string; navSeqAtRequest: number; entryId?: string }): ActionResult[] {
  const store = useNexus.getState();
  const ctx = { pathname: opts.pathname, demoMounted: store.demoMounted };
  const stale = store.navSeq !== opts.navSeqAtRequest;
  const results: ActionResult[] = [];
  let target: string | null = null;

  for (const raw of envelopes.slice(0, 6)) {
    const v = validateAction(raw, ctx);
    if (!v.ok) {
      results.push(v.result);
      continue;
    }
    const { id, action } = v.envelope;
    if (handled.has(id)) {
      results.push({ id, type: action.type, ok: false, detail: "ignored: duplicate action" });
      continue;
    }
    handled.add(id);
    if (handled.size > 500) handled.delete(handled.values().next().value as string);

    const nav = (href: string, detail: string) => {
      if (stale) {
        results.push({ id, type: action.type, ok: false, detail: "cancelled: visitor navigated manually" });
        return;
      }
      target = href;
      ctx.pathname = href;
      results.push({ id, type: action.type, ok: true, detail });
    };

    switch (action.type) {
      case "navigate":
        nav(action.route, `opened ${action.route}`);
        break;
      case "open_project": {
        const project = getProject(action.slug)!;
        nav(projectHref(project), `opened ${project.title}`);
        if (!stale) ctx.demoMounted = Boolean(project.demo);
        break;
      }
      case "open_resume":
        nav(action.track ? `/resume/${action.track}` : "/resume", action.track ? `opened the ${action.track} résumé` : "opened résumé");
        break;
      case "open_radio":
        nav("/radio", "opened radio (no audio started)");
        break;
      case "open_screening_room":
        nav("/screening-room", "opened screening room");
        break;
      case "show_contact":
        nav("/contact", "opened contact");
        break;
      case "highlight_section":
        if (stale) {
          results.push({ id, type: action.type, ok: false, detail: "cancelled: visitor navigated manually" });
          break;
        }
        useNexus.setState({ highlight: { section: action.section, at: Date.now() } });
        results.push({ id, type: action.type, ok: true, detail: `highlighted ${action.section}` });
        break;
      case "configure_demo":
        useNexus.setState({ demoConfig: action.params });
        results.push({ id, type: action.type, ok: true, detail: "parameters placed in the form (not run)" });
        break;
      case "run_demo":
        if (opts.entryId) useNexus.getState().update(opts.entryId, { runOffer: true });
        results.push({ id, type: action.type, ok: true, detail: "offered a Run button; the visitor must press it" });
        break;
    }
  }

  if (target && target !== opts.pathname) {
    useNexus.setState({ assistantNavTarget: target });
    opts.router.push(target);
  }
  return results;
}

export function _resetDispatchForTests() {
  handled.clear();
}
