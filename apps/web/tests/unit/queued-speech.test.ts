import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endSession, interrupt, sendMessage, setSpeakReplies, stopVoice } from "@/lib/assistant/client";
import { useNexus } from "@/lib/store";

const spoken: string[] = [];
const ctx = { router: { push: vi.fn() }, pathname: "/" };

beforeEach(() => {
  spoken.length = 0;
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      onstart?: () => void;
      constructor(public text: string) {}
    },
  );
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [],
    cancel: () => {},
    speak: (u: { text: string; onstart?: () => void }) => {
      spoken.push(u.text);
      u.onstart?.();
    },
  });
  vi.stubGlobal("fetch", async () => Response.json({ reply: "Here is the answer.", sources: [], actions: [], mode: "local" }));
  endSession();
  useNexus.setState({ speakReplies: true, naturalVoice: "off" });
});
afterEach(() => vi.unstubAllGlobals());

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("a reply waiting for the natural voice to load", () => {
  it("is spoken once the voice settles", async () => {
    useNexus.setState({ naturalVoice: "loading" });
    await sendMessage("hello", ctx);
    expect(spoken).toEqual([]);
    useNexus.setState({ naturalVoice: "error" });
    await settle();
    expect(spoken).toEqual(["Here is the answer."]);
  });

  it.each([
    ["Stop", interrupt],
    ["End session", endSession],
    ["muting replies and unmuting", () => (setSpeakReplies(false), setSpeakReplies(true))],
  ])("is dropped by %s", async (_, cancel) => {
    useNexus.setState({ naturalVoice: "loading" });
    await sendMessage("hello", ctx);
    cancel();
    useNexus.setState({ naturalVoice: "error" });
    await settle();
    expect(spoken).toEqual([]);
  });
});

it("returns to ready when voice is turned off in the middle of a reply", async () => {
  await sendMessage("hello", ctx);
  expect(useNexus.getState().avatar).toBe("speaking");
  stopVoice();
  expect(useNexus.getState().avatar).toBe("idle");
});
