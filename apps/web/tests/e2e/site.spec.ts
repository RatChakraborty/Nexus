import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/work", "/weekly", "/work/stochastic-inference-engine", "/work/nautilus", "/work/halo", "/nexus", "/perimeter", "/about", "/resume", "/radio", "/screening-room", "/arcade", "/contact", "/privacy"];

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

  test("More menu opens and reaches the side rooms", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop header");
    await page.goto("/");
    const more = page.getByRole("button", { name: /More/ });
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await page.locator("#more-nav").getByRole("link", { name: "Radio" }).click();
    await expect(page).toHaveURL(/\/radio$/);
    await expect(page.getByRole("button", { name: /More/ })).toHaveAttribute("aria-expanded", "false");
  });

  test("work opens with professional experience, newest role first", async ({ page }) => {
    await page.goto("/work");
    const roles = page.locator("section[aria-labelledby='roles-title'] h3");
    await expect(roles).toHaveCount(2);
    await expect(roles.first()).toContainText("Netramind Innovations");
    await expect(roles.nth(1)).toContainText("Carnegie Mellon University");
    await expect(page.getByRole("link", { name: "Netramind Innovations" })).toHaveAttribute("href", "https://netramindinnovations.com");
  });

  test("work filter narrows the gallery and archive", async ({ page }) => {
    await page.goto("/work");
    await page.getByRole("button", { name: "Research", exact: true }).click();
    await expect(page.getByRole("button", { name: "Research", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("heading", { name: "MarketBugs" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nautilus" })).toHaveCount(0);
    await page.getByRole("button", { name: "All", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Nautilus" })).toBeVisible();
  });
});

test.describe("home", () => {
  test("bio links to Perimeter and the gallery shows six projects", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("I study math and machine learning");
    await expect(page.getByRole("heading", { level: 1 }).getByRole("link", { name: "Perimeter" })).toHaveAttribute("href", "/perimeter");
    await expect(page.locator("#selected-work article")).toHaveCount(6);
  });

  test("asking from the home page opens the conversation without starting the microphone", async ({ page, isMobile }) => {
    test.skip(isMobile, "the home page's ask box is desktop only");
    await page.goto("/", { waitUntil: "networkidle" });
    await page.getByLabel("Ask NEXUS about the work").fill("What is Perimeter?");
    const ask = page.getByRole("button", { name: "Ask", exact: true });
    await expect(ask).toBeEnabled();
    await ask.click();
    const panel = page.locator("#nexus-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("What is Perimeter?");
    await expect(panel.getByRole("button", { name: "Talk with your voice" })).toHaveAttribute("aria-pressed", "false");
  });

  test("the home robot stays after NEXUS was hidden elsewhere", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop header");
    await page.goto("/about", { waitUntil: "networkidle" });
    await page.locator("[data-nexus-robot]").click();
    await page.getByRole("button", { name: "Hide NEXUS" }).click();
    await expect(page.getByRole("button", { name: "Show NEXUS companion" })).toBeVisible();
    await page.getByRole("link", { name: "Ratul Chakraborty" }).first().click();
    await expect(page.locator('[data-nexus-robot][data-presentation="full"]')).toBeVisible();
  });

  test("on a phone, NEXUS stays the small robot in the corner until it is tapped", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone layout");
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByLabel("Ask NEXUS about the work")).toBeHidden();
    await expect(page.getByText(/engineered from a small language model/)).toBeHidden();
    const robot = page.locator("[data-nexus-robot]");
    await expect(robot).toHaveAttribute("data-presentation", "docked");
    await robot.click();
    await expect(page.locator("#nexus-panel")).toBeVisible();
  });

  test("tells visitors what NEXUS is and links to how it was built", async ({ page, isMobile }) => {
    test.skip(isMobile, "the home page explains NEXUS on desktop; phones go through the robot");
    await page.goto("/");
    await expect(page.getByText(/engineered from a small language model/)).toBeVisible();
    await page.getByRole("link", { name: /Learn more about how NEXUS was engineered/ }).click();
    await expect(page).toHaveURL(/\/nexus$/);
  });
});

test.describe("résumé", () => {
  test("every version can be downloaded from the top of the page", async ({ page, request }) => {
    await page.goto("/resume");
    const links = page.getByRole("navigation", { name: "Download a résumé" }).locator("a[download]");
    await expect(links).toHaveCount(4);
    for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")!))) {
      const res = await request.get(href);
      expect(res.status()).toBe(200);
      expect(res.headers()["content-type"]).toContain("application/pdf");
    }
  });

  test("the full CV is a separate download", async ({ page, request }) => {
    await page.goto("/resume");
    const link = page.getByRole("navigation", { name: "Download the full CV" }).locator("a[download]");
    await expect(link).toHaveCount(1);
    const res = await request.get((await link.getAttribute("href"))!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/pdf");
  });
});


test("the arcade downloads nothing until Play, then loads the game from this site", async ({ page, isMobile }) => {
  const game: string[] = [];
  page.on("request", (r) => r.url().includes("/arcade/") && game.push(r.url()));
  await page.goto("/arcade");
  // Touch-only phones are told the game needs a keyboard and get "Load it anyway" in place of "Play EXODUS".
  const play = page.getByRole("button", { name: isMobile ? "Load it anyway" : "Play EXODUS" });
  await expect(play).toBeVisible();
  expect(game.filter((u) => !u.endsWith("/arcade"))).toEqual([]);
  await play.click();
  await expect(page.locator("iframe[title=EXODUS]")).toBeVisible();
  const frame = page.frameLocator("iframe[title=EXODUS]");
  await expect(frame.locator("#overlay-title")).toHaveText("EXODUS");
});

test("no page scrolls sideways on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/work", "/about", "/resume", "/nexus", "/weekly", "/contact"]) {
    await page.goto(path);
    const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sw, path).toBeLessThanOrEqual(cw);
  }
});

test.describe("portrait intro", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });
  test("prints and types once, sweeps into the header on scroll, and comes back on scroll up", async ({ page }) => {
    await page.goto("/");
    const stage = page.locator("#intro-stage");
    await expect(stage.locator("canvas")).toBeVisible();
    await expect(stage.locator("[data-final]").last()).toBeVisible({ timeout: 8000 });
    await expect(stage.locator("canvas")).toHaveCount(0);
    const avatar = page.locator("header [data-intro-avatar]");
    await expect(avatar).toHaveCSS("opacity", "0");
    await page.mouse.wheel(0, 2000);
    await expect(avatar).toHaveCSS("opacity", "1");
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(avatar).toHaveCSS("opacity", "0");
    await expect(stage.getByText("Hi, I'm Ratul, an AI researcher/engineer and co-founder of Perimeter.")).toBeVisible();
    await page.reload();
    await expect(stage.locator("canvas")).toHaveCount(0);
    // Later arrivals open on the description, with the portrait still above it.
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    await expect(avatar).toHaveCSS("opacity", "1");
    await page.goto("/about");
    await page.getByRole("link", { name: "Ratul Chakraborty" }).first().click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(stage.getByText("Hi, I'm Ratul, an AI researcher/engineer and co-founder of Perimeter.")).toBeInViewport();
  });
});
