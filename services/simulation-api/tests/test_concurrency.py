"""A run that times out keeps its slot until its thread has finished."""
import asyncio
import threading

import httpx

from app import main

BODY = {
    "model": "gbm", "x0": 100.0, "mu": 0.08, "sigma": 0.2, "horizon": 1.0,
    "steps": 12, "paths": 1, "seed": 1, "jump_lambda": 0.0, "jump_mu": 0.0, "jump_sigma": 0.0,
}


def test_timed_out_runs_still_count_against_the_limit(monkeypatch):
    finish = threading.Event()
    lock = threading.Lock()
    running = 0
    most = 0

    def slow_run(_req):
        nonlocal running, most
        with lock:
            running += 1
            most = max(most, running)
        finish.wait(10)
        with lock:
            running -= 1
        return {"ok": True}

    monkeypatch.setattr(main, "run", slow_run)
    monkeypatch.setattr(main, "TIMEOUT_SECONDS", 0.05)
    monkeypatch.setattr(main, "_slots", asyncio.Semaphore(2))

    async def scenario():
        transport = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transport, base_url="http://sim") as client:
            post = lambda: client.post("/simulate", json=BODY)
            timed_out = [r.status_code for r in await asyncio.gather(post(), post())]
            refused = [(await post()).status_code for _ in range(3)]
            finish.set()
            monkeypatch.setattr(main, "TIMEOUT_SECONDS", 5)
            for _ in range(100):
                if not main._slots.locked():
                    break
                await asyncio.sleep(0.01)
            return timed_out, refused, (await post()).status_code

    try:
        timed_out, refused, after = asyncio.run(scenario())
    finally:
        finish.set()

    assert timed_out == [504, 504]
    assert refused == [503, 503, 503]
    assert most == 2
    assert after == 200
