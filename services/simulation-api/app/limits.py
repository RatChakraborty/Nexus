"""Server-side bounds for the public simulation demo.

These limits are the contract with the web client (apps/web/lib/demo/params.ts
mirrors them). Every value is validated here regardless of what the client sent.
"""

LIMITS = {
    "x0": (1.0, 10_000.0),
    "mu": (-0.5, 0.5),
    "sigma": (0.01, 1.0),
    "horizon": (0.25, 5.0),
    "steps": (12, 504),
    "paths": (1, 500),
    "seed": (0, 2**31 - 1),
    "jump_lambda": (0.0, 10.0),
    "jump_mu": (-0.5, 0.5),
    "jump_sigma": (0.0, 0.5),
}

# steps * paths, a proxy for compute and response size.
MAX_CELLS = 100_000
MAX_PLOTTED_PATHS = 40
MAX_PLOTTED_POINTS = 160
HISTOGRAM_BINS = 30
