"""Bounded public API around the Stochastic Inference Engine."""

from __future__ import annotations

import asyncio
import hmac
import os

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .limits import LIMITS, MAX_CELLS
from .simulate import SimulationRequest, run

TIMEOUT_SECONDS = float(os.environ.get("SIMULATION_TIMEOUT_SECONDS", "8"))
MAX_CONCURRENT = int(os.environ.get("SIMULATION_MAX_CONCURRENT", "2"))
SHARED_SECRET = os.environ.get("SIMULATION_SHARED_SECRET", "")
ALLOWED_ORIGINS = [o for o in os.environ.get("SIMULATION_ALLOWED_ORIGINS", "").split(",") if o]

app = FastAPI(title="NEXUS simulation API", docs_url=None, redoc_url=None, openapi_url=None)
if ALLOWED_ORIGINS:
    app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["POST", "GET"], allow_headers=["content-type"])

_slots = asyncio.Semaphore(MAX_CONCURRENT)


@app.exception_handler(RequestValidationError)
async def _validation_error(_: Request, exc: RequestValidationError):
    issues = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"error": "invalid_parameters", "issues": issues})


@app.get("/health")
@app.get("/api/health")
def health():
    import stochastic_inference_engine as sie

    return {"ok": True, "library": "stochastic-inference-engine", "version": sie.__version__, "limits": LIMITS, "maxCells": MAX_CELLS}


@app.post("/simulate")
@app.post("/api/simulate")
async def simulate(req: SimulationRequest, x_nexus_key: str | None = Header(default=None)):
    if SHARED_SECRET and not hmac.compare_digest(x_nexus_key or "", SHARED_SECRET):
        raise HTTPException(status_code=401, detail="unauthorized")
    if _slots.locked():
        raise HTTPException(status_code=503, detail="busy")
    async with _slots:
        try:
            return await asyncio.wait_for(asyncio.to_thread(run, req), timeout=TIMEOUT_SECONDS)
        except asyncio.TimeoutError:
            raise HTTPException(status_code=504, detail="timeout")
        except (ValueError, FloatingPointError) as exc:
            # The library rejected the parameters or overflowed; report, never fabricate.
            raise HTTPException(status_code=422, detail=f"simulation_failed: {exc}")
