import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endSession, startVoice, stopVoice } from "@/lib/assistant/client";
import { useNexus } from "@/lib/store";

type Stream = { getTracks: () => { stop: () => void }[] };
let allow: (stream: Stream) => void;
let refuse: (error: Error) => void;

beforeEach(() => {
  vi.stubGlobal(
    "SpeechRecognition",
    class {
      start() {}
      stop() {}
      abort() {}
    },
  );
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: () =>
        new Promise<Stream>((resolve, reject) => {
          allow = resolve;
          refuse = reject;
        }),
    },
  });
});
afterEach(() => {
  endSession();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "mediaDevices");
});

describe("turning voice off while the browser is asking for the microphone", () => {
  it.each([
    ["the microphone button", stopVoice],
    ["End session", endSession],
  ])("releases a microphone allowed after %s", async (_, cancel) => {
    const stop = vi.fn();
    const started = startVoice();
    expect(useNexus.getState().voice).toBe("requesting");
    cancel();
    allow({ getTracks: () => [{ stop }] });
    await started;
    expect(stop).toHaveBeenCalledTimes(1);
    expect(useNexus.getState().voice).toBe("off");
  });

  it("adds no notice when the prompt is dismissed after the visitor cancelled", async () => {
    const before = useNexus.getState().transcript.length;
    const started = startVoice();
    stopVoice();
    refuse(new Error("NotAllowedError"));
    await started;
    expect(useNexus.getState().voice).toBe("off");
    expect(useNexus.getState().transcript).toHaveLength(before);
  });
});
