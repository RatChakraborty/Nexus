import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chat } from "@/app/api/assistant/chat/route";
import { POST as simulate } from "@/app/api/demo/simulate/route";
import { _resetForTests } from "@/lib/assistant/rate-limit";
import { DEFAULT_PARAMS } from "@/lib/demo/params";

const req = (url: string, body: unknown, ip = "1.2.3.4") =>
  new Request(`http://localhost${url}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) });

beforeEach(() => {
  _resetForTests();
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.SIMULATION_API_URL;
});
afterEach(() => vi.unstubAllGlobals());

describe("POST /api/assistant/chat", () => {
  it("answers from the local responder when no model is configured", async () => {
    const res = await chat(req("/api/assistant/chat", { messages: [{ role: "user", text: "open pact" }], pathname: "/" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.mode).toBe("local");
    expect(body.actions[0].action).toEqual({ type: "open_project", slug: "pact" });
  });
  it("rejects malformed and oversized requests", async () => {
    expect((await chat(req("/api/assistant/chat", { messages: [], pathname: "/" }))).status).toBe(400);
    expect((await chat(req("/api/assistant/chat", { messages: [{ role: "user", text: "x".repeat(700) }], pathname: "/" }))).status).toBe(400);
    expect((await chat(req("/api/assistant/chat", { messages: [{ role: "user", text: "hi" }], pathname: "javascript:alert(1)" }))).status).toBe(400);
  });
  it("rate limits a single client", async () => {
    const body = { messages: [{ role: "user", text: "hello" }], pathname: "/" };
    const codes = [];
    for (let i = 0; i < 10; i++) codes.push((await chat(req("/api/assistant/chat", body, "9.9.9.9"))).status);
    expect(codes.filter((c) => c === 429).length).toBeGreaterThan(0);
  });
});

describe("POST /api/demo/simulate", () => {
  it("reports the service as unavailable rather than faking output", async () => {
    const res = await simulate(req("/api/demo/simulate", DEFAULT_PARAMS));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "demo_unavailable" });
  });
  it("validates parameters before forwarding", async () => {
    process.env.SIMULATION_API_URL = "http://sim.test";
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const res = await simulate(req("/api/demo/simulate", { ...DEFAULT_PARAMS, paths: 500, steps: 504 }));
    expect(res.status).toBe(422);
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects a malformed service response", async () => {
    process.env.SIMULATION_API_URL = "http://sim.test";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ paths: "nope" }), { status: 200 })));
    const res = await simulate(req("/api/demo/simulate", DEFAULT_PARAMS));
    expect(res.status).toBe(502);
  });
});
