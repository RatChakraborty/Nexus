import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/work", "/work/stochastic-inference-engine", "/work/nautilus", "/nexus", "/perimeter", "/about", "/resume", "/radio", "/screening-room", "/contact", "/privacy"];

test.describe("pages", () => {
  for (const route of ROUTES) {
    test(`${route} renders with one h1 and no console errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator("main#main")).toBeVisible();
      expect(errors).toEqual([]);
    });
  }

  test("unknown project returns 404", async ({ page }) => {
    const res = await page.goto("/work/not-a-project");
    expect(res?.status()).toBe(404);
  });

  test("skip link moves focus to main content", async ({ page, isMobile }) => {
    test.skip(isMobile, "keyboard only");
    await page.goto("/about");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: /skip to content/i });
    await expect(skip).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });

  test("security headers are set", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["permissions-policy"]).toContain("microphone=(self)");
  });
});

test.describe("perimeter", () => {
  test("old case-study URL redirects to the dedicated page", async ({ page }) => {
    await page.goto("/work/perimeter");
    await expect(page).toHaveURL(/\/perimeter$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Perimeter");
  });

  test("demo steps are keyboard operable", async ({ page }) => {
    await page.goto("/perimeter");
    const first = page.getByRole("tab", { name: /Allowed/ });
    await first.focus();
    await page.keyboard.press("ArrowRight");
    const blocked = page.getByRole("tab", { name: /Blocked/ });
    await expect(blocked).toBeFocused();
    await expect(blocked).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText("Never reached");
  });

  test("deck download is served as a PDF", async ({ request }) => {
    const res = await request.get("/perimeter/perimeter-pitch-deck.pdf");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });
});

test.describe("navigation", () => {
  test("work index links to case studies", async ({ page }) => {
    await page.goto("/work");
    await page.getByRole("link", { name: /Stochastic Inference Engine/ }).first().click();
    await expect(page).toHaveURL(/\/work\/stochastic-inference-engine$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Stochastic");
  });

  test("mobile menu opens and navigates", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("/");
    await page.getByRole("button", { name: "Menu" }).click();
    await page.locator("#site-nav").getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
  });
});
