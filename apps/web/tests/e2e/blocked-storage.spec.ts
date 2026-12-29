import { expect, test } from "@playwright/test";

test("the site works when the browser blocks storage", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // What Chrome does when a visitor blocks all cookies: reading the property throws.
  await page.addInitScript(() => {
    for (const name of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException("Access is denied for this document.", "SecurityError");
        },
      });
    }
  });
  await page.goto("/about");
  await page.locator("[data-nexus-robot]").click();
  const panel = page.locator("#nexus-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("Ask me any questions");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("I study math");
  await expect(page.locator("[data-nexus-robot]")).toBeVisible();
  expect(errors).toEqual([]);
});
