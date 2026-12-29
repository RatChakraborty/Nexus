"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_PARAMS, LIMITS, simulationParamsSchema, simulationResultSchema, type SimulationParams, type SimulationResult } from "@/lib/demo/params";
import { useNexus } from "@/lib/store";
import { Histogram, PathChart } from "./charts";
import styles from "./StochasticDemo.module.css";

type Status = { kind: "idle" } | { kind: "running" } | { kind: "done"; result: SimulationResult; ran: SimulationParams } | { kind: "error"; message: string };

type Field = { key: keyof typeof LIMITS; label: string; step: number; hint: string; format?: (v: number) => string };
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;
const FIELDS: Field[] = [
  { key: "mu", label: "Drift μ", step: 0.01, hint: "annual expected growth rate", format: pct },
  { key: "sigma", label: "Volatility σ", step: 0.01, hint: "annual diffusion volatility", format: pct },
  { key: "horizon", label: "Horizon", step: 0.25, hint: "years", format: (v) => `${v} y` },
  { key: "steps", label: "Steps", step: 12, hint: "time steps on the grid" },
  // A step of 10 counts from the minimum of 1, so 200 and 500 would fall between two stops.
  { key: "paths", label: "Paths", step: 1, hint: "simulated trajectories" },
];
const JUMP_FIELDS: Field[] = [
  { key: "jump_lambda", label: "Jump rate λ", step: 0.1, hint: "expected jumps per year" },
  { key: "jump_mu", label: "Jump mean", step: 0.01, hint: "mean log jump size" },
  { key: "jump_sigma", label: "Jump volatility", step: 0.01, hint: "std. dev. of log jump size" },
];

const fmt = (v: number | null | undefined, d = 2) => (v === null || v === undefined ? "—" : v.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d }));

export function StochasticDemo({ repoHref }: { repoHref: string | null }) {
  const [params, setParams] = useState<SimulationParams>(DEFAULT_PARAMS);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [suggested, setSuggested] = useState<string | null>(null);
  const demoConfig = useNexus((s) => s.demoConfig);
  const runRequest = useNexus((s) => s.runRequest);
  const mountedAt = useRef(Number.POSITIVE_INFINITY);
  const paramsRef = useRef(params);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    mountedAt.current = Date.now();
    useNexus.setState({ demoMounted: true });
    return () => useNexus.setState({ demoMounted: false });
  }, []);

  // Parameters proposed by NEXUS are merged, fully validated, and never run automatically.
  useEffect(() => {
    if (!demoConfig) return;
    const merged = { ...paramsRef.current, ...demoConfig };
    const parsed = simulationParamsSchema.safeParse(merged);
    if (parsed.success) {
      paramsRef.current = parsed.data;
      setParams(parsed.data);
      setSuggested("NEXUS filled in these parameters. Nothing runs until you press Run.");
    } else {
      setSuggested(`NEXUS suggested parameters outside the allowed range (${parsed.error.issues[0]?.message}); they were not applied.`);
    }
    useNexus.setState({ demoConfig: null });
  }, [demoConfig]);

  const run = useCallback(async () => {
    const parsed = simulationParamsSchema.safeParse(paramsRef.current);
    if (!parsed.success) {
      setStatus({ kind: "error", message: parsed.error.issues[0]?.message ?? "Invalid parameters." });
      return;
    }
    setStatus({ kind: "running" });
    try {
      const res = await fetch("/api/demo/simulate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data) });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const message =
          res.status === 503 && body?.error === "demo_unavailable"
            ? "The simulation service isn't connected in this deployment, so nothing was computed. The source code is linked below."
            : res.status === 429
              ? "Too many runs in a short time. Try again in a minute."
              : res.status === 504
                ? "The simulation timed out. Try fewer paths or steps."
                : (body?.message ?? "The simulation service returned an error, so no result is shown.");
        setStatus({ kind: "error", message });
        report(false, message);
        return;
      }
      const result = simulationResultSchema.parse(body);
      setStatus({ kind: "done", result, ran: parsed.data });
      report(true, `ran ${parsed.data.model.toUpperCase()} with ${parsed.data.paths} paths: median terminal ${fmt(result.terminal.summary.median)}, mean ${fmt(result.terminal.summary.mean)}`);
    } catch {
      const message = "Couldn't reach the simulation service. No result is shown.";
      setStatus({ kind: "error", message });
      report(false, message);
    }
  }, []);

  useEffect(() => {
    if (runRequest > mountedAt.current) void run();
  }, [runRequest, run]);

  const set = (key: keyof SimulationParams, value: number | string) => setParams((p) => ({ ...p, [key]: value }));
  const cells = params.steps * params.paths;
  const overBudget = cells > 100_000;

  return (
    <div className={styles.demo} data-demo>
      <p className={styles.provenance}>
        <span className="tag">Live computation</span> Each run calls the actual <code>stochastic-inference-engine</code> Python library on a
        bounded server. Results are educational simulations of model dynamics, <strong>not financial forecasts</strong>.
      </p>

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <fieldset className={styles.models}>
          <legend>Model</legend>
          {(["gbm", "merton"] as const).map((m) => (
            <label key={m}>
              <input type="radio" name="model" value={m} checked={params.model === m} onChange={() => set("model", m)} />
              {m === "gbm" ? "Geometric Brownian motion" : "Merton jump-diffusion"}
            </label>
          ))}
        </fieldset>

        <div className={styles.fields}>
          {[...FIELDS, ...(params.model === "merton" ? JUMP_FIELDS : [])].map((f) => {
            const [lo, hi] = LIMITS[f.key];
            const value = params[f.key] as number;
            return (
              <div key={f.key} className={styles.field}>
                <label htmlFor={`sim-${f.key}`}>
                  {f.label} <output htmlFor={`sim-${f.key}`}>{f.format ? f.format(value) : value}</output>
                </label>
                <input
                  id={`sim-${f.key}`}
                  type="range"
                  min={lo}
                  max={hi}
                  step={f.step}
                  value={value}
                  aria-describedby={`sim-${f.key}-hint`}
                  onChange={(e) => set(f.key, Number(e.target.value))}
                />
                <span id={`sim-${f.key}-hint`} className={styles.hint}>
                  {f.hint}
                </span>
              </div>
            );
          })}
          <div className={styles.field}>
            <label htmlFor="sim-seed">Seed</label>
            <div className={styles.seedRow}>
              <input id="sim-seed" type="number" min={0} max={LIMITS.seed[1]} value={params.seed} onChange={(e) => set("seed", Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
              <button type="button" className="btn btn-quiet" onClick={() => set("seed", Math.floor(Math.random() * 1_000_000))}>
                New seed
              </button>
            </div>
            <span className={styles.hint}>same seed, same paths</span>
          </div>
        </div>

        {suggested ? <p className={styles.suggested}>{suggested}</p> : null}
        <div className={styles.runRow}>
          <button type="submit" className="btn btn-primary" disabled={status.kind === "running" || overBudget}>
            {status.kind === "running" ? "Running…" : "Run simulation"}
          </button>
          <span className={styles.budget} data-over={overBudget}>
            {cells.toLocaleString("en-US")} / 100,000 grid cells
          </span>
          <button type="button" className="btn btn-quiet" onClick={() => setParams(DEFAULT_PARAMS)}>
            Reset
          </button>
        </div>
      </form>

      <div aria-live="polite">
        {status.kind === "error" ? <p className={styles.error}>{status.message}</p> : null}
        {status.kind === "done" ? <Results result={status.result} ran={status.ran} /> : null}
        {status.kind === "idle" ? <p className={styles.empty}>Choose parameters and press Run. Nothing is precomputed.</p> : null}
      </div>

      <p className={styles.codeLink}>
        {repoHref ? (
          <>
            Simulator source: <a href={repoHref}>stochastic_inference_engine/dynamics/sdes.py</a> /{" "}
          </>
        ) : null}
        Service: <code>services/simulation-api</code> in this site&apos;s repository.
      </p>
    </div>
  );
}

function report(ok: boolean, detail: string) {
  const s = useNexus.getState();
  useNexus.setState({ unreportedResults: [...s.unreportedResults, { id: `demo_${Date.now().toString(36)}`, type: "run_demo", ok, detail: detail.slice(0, 200) }].slice(-10) });
}

function Results({ result, ran }: { result: SimulationResult; ran: SimulationParams }) {
  const s = result.terminal.summary;
  const cal = result.calibration;
  const expected = (t: number) => ran.x0 * Math.exp(ran.mu * t);
  return (
    <div className={styles.results} data-demo-results>
      <p className={styles.runMeta}>
        Computed live by {result.provenance.library} v{result.provenance.version} in {result.provenance.computeMs.toFixed(0)} ms / {ran.model === "gbm" ? "GBM" : "Merton"} / seed {ran.seed} / {ran.paths} paths × {ran.steps} steps
      </p>
      <div className={styles.charts}>
        <PathChart time={result.timeGrid} paths={result.paths} expected={expected} />
        <Histogram counts={result.terminal.histogram.counts} edges={result.terminal.histogram.edges} median={s.median ?? null} />
      </div>

      <div className={styles.tables}>
        <table>
          <caption>Terminal prices (S₀ = {ran.x0})</caption>
          <tbody>
            <tr>
              <th scope="row">Mean</th>
              <td>{fmt(s.mean)}</td>
            </tr>
            <tr>
              <th scope="row">Analytic E[S_T]</th>
              <td>{fmt(result.analytic?.expectedTerminal)}</td>
            </tr>
            <tr>
              <th scope="row">Median</th>
              <td>{fmt(s.median)}</td>
            </tr>
            <tr>
              <th scope="row">5th – 95th pct.</th>
              <td>
                {fmt(s.q05)} – {fmt(s.q95)}
              </td>
            </tr>
            <tr>
              <th scope="row">Std. dev.</th>
              <td>{fmt(s.std)}</td>
            </tr>
          </tbody>
        </table>
        <table>
          <caption>Risk (pooled log returns)</caption>
          <tbody>
            <tr>
              <th scope="row">95% VaR (log loss per step)</th>
              <td>{fmt(result.risk.var95, 4)}</td>
            </tr>
            <tr>
              <th scope="row">95% expected shortfall</th>
              <td>{fmt(result.risk.es95, 4)}</td>
            </tr>
            <tr>
              <th scope="row">Mean max drawdown</th>
              <td>{result.risk.meanMaxDrawdown === null ? "—" : `${(result.risk.meanMaxDrawdown * 100).toFixed(1)}%`}</td>
            </tr>
            <tr>
              <th scope="row">Realised annual volatility</th>
              <td>{result.annualizedVolatility === null ? "—" : `${(result.annualizedVolatility * 100).toFixed(1)}%`}</td>
            </tr>
          </tbody>
        </table>
        {cal ? (
          <table>
            <caption>GBM maximum-likelihood fit on path 0 ({cal.nObservations} returns)</caption>
            <thead>
              <tr>
                <th scope="col">Parameter</th>
                <th scope="col">True</th>
                <th scope="col">Fitted ± s.e.</th>
              </tr>
            </thead>
            <tbody>
              {(["mu", "sigma"] as const).map((k) => (
                <tr key={k}>
                  <th scope="row">{k === "mu" ? "μ" : "σ"}</th>
                  <td>{fmt(ran[k], 3)}</td>
                  <td>
                    {fmt(cal.parameters[k], 3)} ± {fmt(cal.standardErrors[k], 3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
      {cal ? (
        <p className={styles.note}>
          {ran.model === "merton"
            ? "The data came from a jump-diffusion, but this fit assumes plain GBM: jumps get absorbed into a larger σ. That misspecification is the point of the comparison."
            : "Drift is hard to estimate from one path: its standard error shrinks with the time span observed, not the number of steps. Volatility is recovered much more tightly."}
        </p>
      ) : null}
    </div>
  );
}
