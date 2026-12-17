import { describe, expect, it } from "vitest";
import { localRespond } from "@/lib/assistant/local";
import { correctTypos, editDistance } from "@/lib/assistant/typos";
import { integerWords, numberWords, speakable, spokenReply, yearWords } from "@/lib/voice/spoken";

const ask = (text: string) => localRespond({ messages: [{ role: "user", text }], pathname: "/", actionResults: [] });

describe("speech text", () => {
  it("says numbers in words", () => {
    expect(integerWords(238)).toBe("two hundred thirty-eight");
    expect(integerWords(2048)).toBe("two thousand forty-eight");
    expect(numberWords("142.75")).toBe("one hundred forty-two point seven five");
    expect(yearWords(2026)).toBe("twenty twenty-six");
    expect(yearWords(2005)).toBe("two thousand five");
    expect(yearWords(1999)).toBe("nineteen ninety-nine");
  });
  it("reads units, multipliers, money, percentages and ranges", () => {
    expect(speakable("a 238 MB model")).toBe("a two hundred thirty-eight megabyte model");
    expect(speakable("142.75x faster")).toBe("one hundred forty-two point seven five times faster");
    expect(speakable("81–143x")).toBe("eighty-one to one hundred forty-three times");
    expect(speakable("from 63.64% → 77.44%")).toBe("from sixty-three point six four percent to seventy-seven point four four percent");
    expect(speakable("$300, then (−59%)")).toBe("three hundred dollars, then, minus fifty-nine percent");
    expect(speakable("328k molecules")).toBe("three hundred twenty-eight thousand molecules");
  });
  it("spells out abbreviations and months, and leaves model names alone", () => {
    expect(speakable("B.S. in Mathematics, expected May 2029")).toBe("bachelor's degree in Mathematics, expected May twenty twenty-nine");
    expect(speakable("Prof. Konstantin Tikhomirov since Aug 2026")).toBe("Professor Konstantin Tikho-meerov since August twenty twenty-six");
    expect(speakable("Qwen3-4B and YOLOv3")).toBe("Qwen3-4B and YOLOv3");
  });
  it("respells names so the voices say them right", () => {
    expect(speakable("Ratul Chakraborty built NEXUS and I.N.S.I.G.H.T.")).toBe("Rah-tool Chuckra-borty built Nexus and Insight");
  });
  it("drops links and paths", () => {
    expect(speakable("Code at https://github.com/x/y. Open /work/halo for more.")).not.toMatch(/https|\/work/);
  });
  it("keeps the spoken reply short and says the rest is on screen", () => {
    const long = Array.from({ length: 8 }, (_, i) => `Sentence number ${i + 1} is here with a few more words in it.`).join(" ");
    const said = spokenReply(long);
    expect(said.length).toBeLessThan(420);
    expect(said).toMatch(/The rest is on screen\.$/);
    expect(spokenReply("Short answer.")).toBe("Short answer.");
  });
});

describe("misspelled names", () => {
  it("measures edits, counting a swap as one", () => {
    expect(editDistance("raul", "ratul")).toBe(1);
    expect(editDistance("nautlius", "nautilus")).toBe(1);
  });
  it("corrects names one or two slips away", () => {
    expect(correctTypos("Tell me about Raul")).toBe("Tell me about Ratul");
    expect(correctTypos("Who is Rahul?")).toBe("Who is Ratul?");
    expect(correctTypos("what is minvera")).toBe("what is Minerva");
    expect(correctTypos("Tell me about Nautlius")).toBe("Tell me about Nautilus");
  });
  it("leaves ordinary words alone", () => {
    expect(correctTypos("the parameter of the hall, rather rational")).toBe("the parameter of the hall, rather rational");
  });
});

describe("questions about Ratul", () => {
  it("answers a misspelled name instead of refusing", () => {
    const r = ask("Can you tell me more about Raul");
    expect(r.reply).toMatch(/^Ratul studies computational and applied mathematics/);
    expect(r.reply).not.toMatch(/approved material/);
  });
  it("answers in sentences, not fields", () => {
    const r = ask("Can you tell me about Ratul");
    expect(r.reply).not.toMatch(/Education:|Research:|expected may/);
    expect(r.reply).toMatch(/Professor Konstantin Tikhomirov/);
  });
  it("answers education, research and roles separately", () => {
    expect(ask("Where does he study?").reply).toMatch(/graduating in May 2029/);
    expect(ask("What research does he do?").reply).toMatch(/^Ratul has done research in convex geometry and machine learning/);
    expect(ask("What's his experience?").reply).toMatch(/a co-founder of Perimeter/);
  });
});

describe("email addresses", () => {
  it("are read out", () => {
    expect(speakable("Email ratulc@andrew.cmu.edu (preferred), or imratulc@gmail.com.")).toContain("Rah-tool C at andrew dot C M U dot E D U");
    expect(speakable("or imratulc@gmail.com.")).toContain("I M Rah-tool C at gmail dot com");
  });
});
