import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chat } from "@/app/api/assistant/chat/route";
import { POST as simulate } from "@/app/api/demo/simulate/route";
import { _resetForTests } from "@/lib/assistant/rate-limit";
import { DEFAULT_PARAMS } from "@/lib/demo/params";

/** A chunked request: no content-length, and a count of how much of it was read. */
function streamed(url: string, head: string, chunks: number) {
  const encoder = new TextEncoder();
  const sent = { chunks: 0 };
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (sent.chunks === 0) controller.enqueue(encoder.encode(head));
        else if (sent.chunks <= chunks) controller.enqueue(encoder.encode(" ".repeat(10_000)));
        else controller.close();
        sent.chunks++;
      },
    },
    { highWaterMark: 0 },
  );
  const request = new Request(`http://localhost${url}`, { method: "POST", headers: { "x-forwarded-for": "7.7.7.7" }, body, duplex: "half" } as RequestInit);
  return { request, sent };
}

beforeEach(() => {
  _resetForTests();
  process.env.SIMULATION_API_URL = "http://sim.test";
});
afterEach(() => {
  delete process.env.SIMULATION_API_URL;
  vi.unstubAllGlobals();
});

describe("request size limits", () => {
  const question = JSON.stringify({ messages: [{ role: "user", text: "hello" }], pathname: "/" });

  it("stops reading a chat request that passes 24 kB without declaring its length", async () => {
    const { request, sent } = streamed("/api/assistant/chat", question, 200);
    expect(request.headers.get("content-length")).toBeNull();
    const res = await chat(request);
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ error: "too_large" });
    expect(sent.chunks).toBeLessThan(6);
  });

  it("stops reading an oversized simulation request and never forwards it", async () => {
    const forward = vi.fn();
    vi.stubGlobal("fetch", forward);
    const { request, sent } = streamed("/api/demo/simulate", JSON.stringify(DEFAULT_PARAMS), 200);
    expect((await simulate(request)).status).toBe(413);
    expect(sent.chunks).toBeLessThan(6);
    expect(forward).not.toHaveBeenCalled();
  });

  it("still answers a small chunked request, and reports broken JSON", async () => {
    expect((await chat(streamed("/api/assistant/chat", question, 0).request)).status).toBe(200);
    const broken = await chat(streamed("/api/assistant/chat", "{", 0).request);
    expect(broken.status).toBe(400);
    expect(await broken.json()).toEqual({ error: "invalid_json" });
  });
});
