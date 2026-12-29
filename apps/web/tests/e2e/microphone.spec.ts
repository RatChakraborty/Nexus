import { expect, test, type Page } from "@playwright/test";

type Fake = { tracks: MediaStreamTrack[]; hear: (text: string) => void };

// Stands in for the browser's recogniser and microphone, so the test can speak and see whether the microphone is live.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("nexus.seen-intro", "1");
    const fake = { tracks: [] as MediaStreamTrack[], hear: () => {} } as Fake;
    class Recognition {
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        fake.hear = (text) => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text } }] });
          this.onend?.();
        };
      }
      stop() {}
      abort() {
        fake.hear = () => {};
      }
    }
    Object.assign(window, { fake, SpeechRecognition: Recognition });
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          const { stream } = new AudioContext().createMediaStreamDestination();
          fake.tracks.push(...stream.getTracks());
          return stream;
        },
      },
    });
  });
});

const micState = (page: Page) => page.evaluate(() => (window as unknown as { fake: Fake }).fake.tracks.map((t) => t.readyState));

async function listen(page: Page) {
  await page.goto("/about");
  await page.locator("[data-nexus-robot]").click();
  const panel = page.locator("#nexus-panel");
  await panel.getByRole("button", { name: "Spoken replies" }).click();
  await panel.getByRole("button", { name: "Talk with your voice" }).click();
  await expect(panel.getByRole("status")).toContainText("listening");
  expect(await micState(page)).toEqual(["live"]);
  return panel;
}

test("Escape closes the microphone while NEXUS is listening", async ({ page }) => {
  const panel = await listen(page);
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("button", { name: "Talk with your voice" })).toHaveAttribute("aria-pressed", "false");
  expect(await micState(page)).toEqual(["ended"]);
  // Anything said afterwards is not sent as a question.
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.hear("What is Nautilus?"));
  await expect(panel).not.toContainText("What is Nautilus?");
});

test("hiding NEXUS closes the microphone", async ({ page }) => {
  const panel = await listen(page);
  await panel.getByRole("button", { name: "Hide NEXUS" }).click();
  await expect(panel).toHaveCount(0);
  expect(await micState(page)).toEqual(["ended"]);
});
