"""Run the actual Stochastic Inference Engine and summarise its output."""

from __future__ import annotations

import math
import time
from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator

from stochastic_inference_engine import (
    GBMCalibrator,
    GeometricBrownianMotion,
    MertonAssetPriceModel,
    RiskEvaluator,
    SimulationConfig,
    SyntheticDataGenerator,
)
import stochastic_inference_engine as sie

from .limits import HISTOGRAM_BINS, LIMITS, MAX_CELLS, MAX_PLOTTED_PATHS, MAX_PLOTTED_POINTS


def _bounded(name: str):
    lo, hi = LIMITS[name]
    return Field(ge=lo, le=hi, allow_inf_nan=False) if isinstance(lo, float) else Field(ge=lo, le=hi)


class SimulationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    model: Literal["gbm", "merton"]
    x0: float = _bounded("x0")
    mu: float = _bounded("mu")
    sigma: float = _bounded("sigma")
    horizon: float = _bounded("horizon")
    steps: int = _bounded("steps")
    paths: int = _bounded("paths")
    seed: int = _bounded("seed")
    jump_lambda: float = _bounded("jump_lambda")
    jump_mu: float = _bounded("jump_mu")
    jump_sigma: float = _bounded("jump_sigma")

    @model_validator(mode="after")
    def _budget(self) -> "SimulationRequest":
        if self.steps * self.paths > MAX_CELLS:
            raise ValueError(f"steps × paths must be at most {MAX_CELLS:,}")
        return self


def _thin(index_count: int, limit: int) -> np.ndarray:
    if index_count <= limit:
        return np.arange(index_count)
    idx = np.unique(np.linspace(0, index_count - 1, limit).round().astype(int))
    return idx


def _clean(value: float) -> float | None:
    value = float(value)
    return value if math.isfinite(value) else None


def run(req: SimulationRequest) -> dict:
    started = time.perf_counter()
    if req.model == "gbm":
        model = GeometricBrownianMotion(x0=req.x0, mu=req.mu, sigma=req.sigma)
    else:
        model = MertonAssetPriceModel(
            x0=req.x0,
            mu=req.mu,
            sigma=req.sigma,
            jump_lambda=req.jump_lambda,
            jump_mu=req.jump_mu,
            jump_sigma=req.jump_sigma,
        )

    config = SimulationConfig(horizon=req.horizon, steps=req.steps, paths=req.paths, seed=req.seed)
    dataset = SyntheticDataGenerator.generate(model, config)
    prices = dataset.prices
    times = dataset.time_grid
    log_returns = dataset.log_returns

    t_idx = _thin(len(times), MAX_PLOTTED_POINTS)
    p_idx = np.arange(min(req.paths, MAX_PLOTTED_PATHS))
    plotted = prices[np.ix_(t_idx, p_idx)]

    terminal = dataset.terminal_prices
    counts, edges = np.histogram(terminal, bins=HISTOGRAM_BINS)

    risk = {
        "var95": _clean(RiskEvaluator.value_at_risk(log_returns, confidence=0.95)),
        "es95": _clean(RiskEvaluator.expected_shortfall(log_returns, confidence=0.95)),
        "meanMaxDrawdown": _clean(np.mean(RiskEvaluator.maximum_drawdown(prices))),
    }

    # Closed-form GBM maximum likelihood on the first path, to show parameter recovery
    # (and, for Merton data, what a misspecified diffusion-only fit concludes).
    calibration = None
    try:
        fit = GBMCalibrator.fit(log_returns[:, 0], dt=dataset.dt)
        calibration = {
            "fittedModel": "gbm",
            "onPath": 0,
            "nObservations": fit.n_observations,
            "parameters": {k: _clean(v) for k, v in fit.parameters.items()},
            "standardErrors": {k: _clean(v) for k, v in fit.standard_errors.items()},
            "logLikelihood": _clean(fit.log_likelihood),
            "aic": _clean(fit.aic),
        }
    except ValueError:
        calibration = None

    analytic = None
    if isinstance(model, MertonAssetPriceModel):
        analytic = {"expectedTerminal": _clean(model.expected_value(req.horizon))}
    else:
        analytic = {"expectedTerminal": _clean(req.x0 * math.exp(req.mu * req.horizon))}

    summary = {k: _clean(v) for k, v in dataset.terminal_summary().items()}

    return {
        "provenance": {
            "kind": "live",
            "library": "stochastic-inference-engine",
            "version": sie.__version__,
            "computeMs": round((time.perf_counter() - started) * 1000, 1),
        },
        "request": req.model_dump(),
        "timeGrid": [float(t) for t in times[t_idx]],
        "paths": [[float(v) for v in plotted[:, j]] for j in range(plotted.shape[1])],
        "pathsShown": int(plotted.shape[1]),
        "terminal": {
            "summary": summary,
            "histogram": {"counts": counts.tolist(), "edges": [float(e) for e in edges]},
        },
        "analytic": analytic,
        "risk": risk,
        "calibration": calibration,
        "annualizedVolatility": _clean(dataset.annualized_volatility(periods_per_year=max(1, round(req.steps / req.horizon)))),
    }
