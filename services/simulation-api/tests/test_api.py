import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.limits import MAX_CELLS
from stochastic_inference_engine import GeometricBrownianMotion, MertonAssetPriceModel

client = TestClient(app)

BASE = {
    "model": "gbm", "x0": 100.0, "mu": 0.08, "sigma": 0.2, "horizon": 1.0,
    "steps": 252, "paths": 200, "seed": 42, "jump_lambda": 0.0, "jump_mu": 0.0, "jump_sigma": 0.0,
}


def post(**overrides):
    return client.post("/simulate", json={**BASE, **overrides})


def test_health_reports_library():
    body = client.get("/health").json()
    assert body["ok"] is True and body["library"] == "stochastic-inference-engine"


def test_gbm_matches_library_directly():
    res = post()
    assert res.status_code == 200
    body = res.json()
    expected = GeometricBrownianMotion(x0=100.0, mu=0.08, sigma=0.2).simulate(horizon=1.0, steps=252, paths=200, seed=42)
    assert body["terminal"]["summary"]["mean"] == pytest.approx(float(np.mean(expected[-1])))
    assert body["paths"][0][0] == pytest.approx(100.0)
    assert body["paths"][3][-1] == pytest.approx(float(expected[-1, 3]))
    assert body["provenance"]["kind"] == "live"


def test_merton_matches_library_directly():
    params = dict(model="merton", jump_lambda=2.0, jump_mu=-0.05, jump_sigma=0.1)
    body = post(**params).json()
    expected = MertonAssetPriceModel(x0=100.0, mu=0.08, sigma=0.2, jump_lambda=2.0, jump_mu=-0.05, jump_sigma=0.1).simulate(
        horizon=1.0, steps=252, paths=200, seed=42
    )
    assert body["terminal"]["summary"]["median"] == pytest.approx(float(np.median(expected[-1])))


def test_seeded_runs_are_deterministic():
    a, b = post().json(), post().json()
    assert a["paths"] == b["paths"] and a["terminal"] == b["terminal"]
    c = post(seed=43).json()
    assert c["paths"] != a["paths"]


def test_output_is_bounded():
    body = post(paths=500, steps=200).json()
    assert body["pathsShown"] == 40 and len(body["paths"]) == 40
    assert len(body["timeGrid"]) <= 160
    assert sum(body["terminal"]["histogram"]["counts"]) == 500


def test_gbm_calibration_recovers_sigma_roughly():
    body = post(steps=504, horizon=2.0, paths=100).json()
    sigma_hat = body["calibration"]["parameters"]["sigma"]
    assert abs(sigma_hat - 0.2) < 0.03


@pytest.mark.parametrize(
    "overrides",
    [
        {"sigma": 5.0}, {"sigma": 0.0}, {"paths": 0}, {"paths": 501}, {"steps": 1000},
        {"horizon": 100.0}, {"seed": -1}, {"model": "heston"}, {"mu": float("nan")}, {"extra": 1},
        {"steps": 504, "paths": 500},
    ],
)
def test_rejects_out_of_bounds(overrides):
    res = post(**overrides) if "mu" not in overrides else client.post(
        "/simulate", content=('{"model":"gbm","x0":100,"mu":NaN,"sigma":0.2,"horizon":1,"steps":252,"paths":10,"seed":1,'
                              '"jump_lambda":0,"jump_mu":0,"jump_sigma":0}'), headers={"content-type": "application/json"})
    assert res.status_code == 422


def test_budget_constant():
    assert 504 * 500 > MAX_CELLS
