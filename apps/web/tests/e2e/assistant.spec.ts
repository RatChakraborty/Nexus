import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nexus.seen-intro", "1"));
});

async function openPanel(page: import("@playwright/test").Page) {
  await page.locator("[data-nexus-robot]").click();
  const panel = page.locator("#nexus-panel");
  await expect(panel).toBeVisible();
  return panel;
}

test("companion persists across navigation", async ({ page }) => {
  await page.goto("/about");
  const robot = page.locator("[data-nexus-robot]");
  await expect(robot).toBeVisible();
  await page.goto("/work");
  await expect(robot).toBeVisible();
});

test("text conversation opens a grounded project page", async ({ page }) => {
  await page.goto("/work");
  const panel = await openPanel(page);
  await panel.getByRole("textbox").fill("Tell me about the underwater robot");
  await panel.getByRole("textbox").press("Enter");
  await expect(page).toHaveURL(/\/work\/nautilus$/, { timeout: 10_000 });
  await expect(panel.getByRole("link", { name: /Nautilus/ }).first()).toBeVisible();
});

test("unknown facts are refused, not invented", async ({ page }) => {
  await page.goto("/about");
  const panel = await openPanel(page);
  await panel.getByRole("textbox").fill("What was his GPA?");
  await panel.getByRole("textbox").press("Enter");
  await expect(panel.getByText(/approved material|haven't been published/).first()).toBeVisible();
});

test("the assistant can be hidden and restored", async ({ page }) => {
  await page.goto("/about");
  const panel = await openPanel(page);
  await panel.getByRole("button", { name: "Hide NEXUS" }).click();
  await expect(page.locator("#nexus-panel")).toHaveCount(0);
  await page.getByRole("button", { name: "Show NEXUS companion" }).click();
  await expect(page.locator("[data-nexus-robot]")).toBeVisible();
});

test("reduced motion still renders the robot", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator("[data-nexus-robot]").first()).toBeVisible();
  await ctx.close();
});

test("on-device model and natural voice are opt-in and download nothing until turned on", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (/huggingface\.co|hf\.co/.test(r.url())) external.push(r.url());
  });
  await page.goto("/");
  const panel = await openPanel(page);
  // The model and voice switches live behind the settings gear.
  await panel.getByRole("button", { name: "NEXUS settings" }).click();
  await expect(panel.getByRole("button", { name: "Turn on the on-device model" })).toBeVisible();
  await expect(panel).toContainText("runs on your device");
  await expect(panel.getByRole("button", { name: "Turn on the natural voice" })).toBeVisible();
  // Nothing (such as the hero robot) may cover the panel's controls.
  await panel.getByRole("button", { name: "Turn on the natural voice" }).click({ trial: true });
  await panel.getByRole("button", { name: "Turn on the on-device model" }).click({ trial: true });
  await panel.getByRole("textbox").fill("Tell me about Nautilus");
  await panel.getByRole("textbox").press("Enter");
  await expect(page).toHaveURL(/\/work\/nautilus$/, { timeout: 10_000 });
  expect(external).toEqual([]);
});

test("the conversation invites visitors to try the on-device model until they say not now", async ({ page }) => {
  const external: string[] = [];
  page.on("request", (r) => {
    if (/huggingface\.co|hf\.co/.test(r.url())) external.push(r.url());
  });
  await page.goto("/");
  const panel = await openPanel(page);
  const invite = panel.getByText(/small AI model that runs in your browser/);
  await expect(invite).toBeVisible();
  // Opening settings shows the full switch instead, never both.
  await panel.getByRole("button", { name: "NEXUS settings" }).click();
  await expect(invite).toHaveCount(0);
  await panel.getByRole("button", { name: "NEXUS settings" }).click();
  await panel.getByRole("button", { name: "Not now" }).click();
  await expect(invite).toHaveCount(0);
  await page.reload();
  const again = await openPanel(page);
  await expect(again.getByText(/small AI model that runs in your browser/)).toHaveCount(0);
  expect(external).toEqual([]);
});

test("away from the home page NEXUS greets briefly, without suggestions", async ({ page }) => {
  await page.goto("/about");
  const panel = await openPanel(page);
  await expect(panel.getByText(/Ask me any questions you have about/)).toBeVisible();
  await expect(panel.getByRole("button", { name: "What are the featured projects?" })).toHaveCount(0);
});
