import { z } from "zod";

/** Mirrors services/simulation-api/app/limits.py. The server re-validates everything. */
export const LIMITS = {
  x0: [1, 10_000],
  mu: [-0.5, 0.5],
  sigma: [0.01, 1],
  horizon: [0.25, 5],
  steps: [12, 504],
  paths: [1, 500],
  seed: [0, 2 ** 31 - 1],
  jump_lambda: [0, 10],
  jump_mu: [-0.5, 0.5],
  jump_sigma: [0, 0.5],
} as const;
export const MAX_CELLS = 100_000;

const num = (k: keyof typeof LIMITS) => z.number().finite().min(LIMITS[k][0]).max(LIMITS[k][1]);
const int = (k: keyof typeof LIMITS) => z.number().int().min(LIMITS[k][0]).max(LIMITS[k][1]);

export const simulationParamsSchema = z
  .object({
    model: z.enum(["gbm", "merton"]),
    x0: num("x0"),
    mu: num("mu"),
    sigma: num("sigma"),
    horizon: num("horizon"),
    steps: int("steps"),
    paths: int("paths"),
    seed: int("seed"),
    jump_lambda: num("jump_lambda"),
    jump_mu: num("jump_mu"),
    jump_sigma: num("jump_sigma"),
  })
  .strict()
  .refine((p) => p.steps * p.paths <= MAX_CELLS, { message: `steps × paths must be at most ${MAX_CELLS.toLocaleString("en-US")}`, path: ["paths"] });
export type SimulationParams = z.infer<typeof simulationParamsSchema>;

export const DEFAULT_PARAMS: SimulationParams = {
  model: "gbm",
  x0: 100,
  mu: 0.08,
  sigma: 0.2,
  horizon: 1,
  steps: 252,
  paths: 200,
  seed: 42,
  jump_lambda: 1.5,
  jump_mu: -0.05,
  jump_sigma: 0.1,
};

/** Partial overrides the assistant may propose; merged and then fully validated. */
export const simulationOverridesSchema = z
  .object({
    model: z.enum(["gbm", "merton"]).optional(),
    mu: num("mu").optional(),
    sigma: num("sigma").optional(),
    horizon: num("horizon").optional(),
    steps: int("steps").optional(),
    paths: int("paths").optional(),
    seed: int("seed").optional(),
    jump_lambda: num("jump_lambda").optional(),
    jump_mu: num("jump_mu").optional(),
    jump_sigma: num("jump_sigma").optional(),
  })
  .strict();

export const simulationResultSchema = z.object({
  provenance: z.object({ kind: z.literal("live"), library: z.string(), version: z.string(), computeMs: z.number() }),
  timeGrid: z.array(z.number()),
  paths: z.array(z.array(z.number())),
  pathsShown: z.number(),
  terminal: z.object({
    summary: z.record(z.string(), z.number().nullable()),
    histogram: z.object({ counts: z.array(z.number()), edges: z.array(z.number()) }),
  }),
  analytic: z.object({ expectedTerminal: z.number().nullable() }).nullable(),
  risk: z.object({ var95: z.number().nullable(), es95: z.number().nullable(), meanMaxDrawdown: z.number().nullable() }),
  calibration: z
    .object({
      fittedModel: z.literal("gbm"),
      onPath: z.number(),
      nObservations: z.number(),
      parameters: z.record(z.string(), z.number().nullable()),
      standardErrors: z.record(z.string(), z.number().nullable()),
      logLikelihood: z.number().nullable(),
      aic: z.number().nullable(),
    })
    .nullable(),
  annualizedVolatility: z.number().nullable(),
});
export type SimulationResult = z.infer<typeof simulationResultSchema>;
