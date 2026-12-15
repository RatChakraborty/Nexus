// Scores generated replies: OUTS=a.json,b.json npx vitest run -c scripts/finetune/vitest.config.ts score
// Writes <file>.report.md next to each input.
import { readFileSync, writeFileSync } from "node:fs";
import { it } from "vitest";
import { checkDeviceReply, support } from "@/lib/assistant/device/plan";
import { HELD_OUT_PROJECTS } from "./dataset";

type Row = { q: string; kind: string; slug: string | null; heldOut?: boolean; raw: string; reference: string; target?: string; secs: number };

it("scores generated replies", () => {
  for (const f of (process.env.OUTS ?? "").split(",").filter(Boolean)) {
    const rows: Row[] = JSON.parse(readFileSync(f, "utf8"));
    const groups: Record<string, { n: number; ok: number; reasons: Record<string, number> }> = {};
    const bump = (g: string, ok: boolean, reason?: string) => {
      groups[g] ??= { n: 0, ok: 0, reasons: {} };
      groups[g].n++;
      if (ok) groups[g].ok++;
      else if (reason) groups[g].reasons[reason] = (groups[g].reasons[reason] ?? 0) + 1;
    };
    const lines: string[] = [];
    const checks: { ok: boolean; reason?: string }[] = [];
    for (const r of rows) {
      const c = checkDeviceReply(r.raw, r.reference);
      const reason = c.ok ? undefined : c.reason;
      checks.push({ ok: c.ok, reason });
      const held = (r.heldOut ?? (r.slug && HELD_OUT_PROJECTS.includes(r.slug))) ? "held-out project" : "seen project/topic";
      for (const g of ["all", held, `kind:${r.kind}`]) bump(g, c.ok, reason);
      lines.push(`### ${c.ok ? "PASS" : `FAIL (${reason})`} · ${r.q} · ${held} · support ${support(r.raw, r.reference).toFixed(2)} · ${r.secs}s\n${r.raw}\n`);
    }
    const table = Object.entries(groups).map(([g, v]) => `| ${g} | ${v.ok}/${v.n} (${Math.round((100 * v.ok) / v.n)}%) | ${Object.entries(v.reasons).map(([k, n]) => `${k} ${n}`).join(", ")} |`);
    writeFileSync(`${f}.check.json`, JSON.stringify(checks));
    writeFileSync(`${f}.report.md`, ["| group | pass | failures |", "|---|---|---|", ...table, "", ...lines].join("\n"));
  }
});
