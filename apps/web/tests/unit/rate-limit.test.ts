import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as chat } from "@/app/api/assistant/chat/route";
import { _resetForTests } from "@/lib/assistant/rate-limit";

const ask = (post: typeof chat) =>
  post(
    new Request("http://localhost/api/assistant/chat", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "5.5.5.5" },
      body: JSON.stringify({ messages: [{ role: "user", text: "hello" }], pathname: "/" }),
    }),
  );

beforeEach(() => {
  _resetForTests();
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("assistant rate limits", () => {
  it("does not count questions refused by the minute limit against the hour", async () => {
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    const codes = [];
    for (let i = 0; i < 80; i++) codes.push((await ask(chat)).status);
    expect(codes.filter((c) => c === 200)).toHaveLength(8);
    vi.setSystemTime(new Date("2026-12-01T12:01:01Z"));
    expect((await ask(chat)).status).toBe(200);
  });

  it("still stops a client at 60 answered questions an hour", async () => {
    let answered = 0;
    for (let minute = 0; minute < 10; minute++) {
      vi.setSystemTime(new Date(Date.UTC(2026, 11, 1, 12, minute, minute)));
      for (let i = 0; i < 8; i++) if ((await ask(chat)).status === 200) answered++;
    }
    expect(answered).toBe(60);
  });

  it("uses the default limit when the environment value is not a number", async () => {
    vi.stubEnv("ASSISTANT_RATE_PER_MINUTE", "8/min");
    vi.resetModules();
    const { POST } = await import("@/app/api/assistant/chat/route");
    const codes = [];
    for (let i = 0; i < 10; i++) codes.push((await ask(POST)).status);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
  });
});
