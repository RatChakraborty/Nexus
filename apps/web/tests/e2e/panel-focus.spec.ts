import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("nexus.seen-intro", "1"));
  await page.goto("/about");
  const robot = page.locator("[data-nexus-robot]");
  await robot.focus();
  await page.keyboard.press("Enter");
  const panel = page.locator("#nexus-panel");
  await expect(panel).toBeVisible();
  // Wait out the spoken greeting, which would use up the first Escape.
  await panel.getByRole("button", { name: "Spoken replies" }).click();
  await expect(panel.getByRole("status")).toContainText("ready");
  await panel.getByRole("textbox").focus();
});

test("Escape closes the conversation and returns focus to the robot", async ({ page }) => {
  await page.keyboard.press("Escape");
  await expect(page.locator("#nexus-panel")).toHaveCount(0);
  await expect(page.locator("[data-nexus-robot]")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#nexus-panel")).toBeVisible();
});

test("hiding NEXUS moves focus to the button that brings it back", async ({ page }) => {
  const hide = page.getByRole("button", { name: "Hide NEXUS" });
  await hide.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Show NEXUS companion" })).toBeFocused();
});
