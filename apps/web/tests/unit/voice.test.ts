import { describe, expect, it } from "vitest";
import { bestVoice } from "@/lib/voice/speech";
import { chunks } from "@/lib/voice/natural/text";
import { decodeWav } from "@/lib/voice/natural/wav";

const voice = (name: string, lang = "en-US") => ({ name, lang }) as SpeechSynthesisVoice;

describe("voice", () => {
  it("prefers natural English voices over novelty and local ones", () => {
    const vs = [voice("Fred"), voice("Thomas", "fr-FR"), voice("Samantha"), voice("Microsoft Aria Online (Natural) - English (United States)"), voice("Zarvox")];
    expect(bestVoice(vs)?.name).toMatch(/Aria/);
    expect(bestVoice([voice("Fred"), voice("Samantha")])?.name).toBe("Samantha");
  });
  it("splits replies into sentences, merging very short ones", () => {
    expect(chunks("Hi. This is NEXUS. It answers from the site's own content, and opens pages.")).toEqual([
      "Hi. This is NEXUS.",
      "It answers from the site's own content, and opens pages.",
    ]);
  });
  it("decodes 16-bit mono WAV", () => {
    const n = 4;
    const buf = new ArrayBuffer(44 + n * 2);
    const v = new DataView(buf);
    const put = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    put(0, "RIFF");
    v.setUint32(4, 36 + n * 2, true);
    put(8, "WAVE");
    put(12, "fmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 22050, true);
    v.setUint32(28, 44100, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    put(36, "data");
    v.setUint32(40, n * 2, true);
    [0, 16384, -32768, 32767].forEach((x, i) => v.setInt16(44 + i * 2, x, true));
    const { samples, rate } = decodeWav(buf);
    expect(rate).toBe(22050);
    expect(Array.from(samples).map((x) => +x.toFixed(3))).toEqual([0, 0.5, -1, 1]);
  });
});
