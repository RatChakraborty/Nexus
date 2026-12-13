import { expect, test } from "@playwright/test";

test("demo shows live results or an honest unavailable state", async ({ page }) => {
  await page.goto("/work/stochastic-inference-engine#demo");
  const run = page.getByRole("button", { name: /^run simulation/i });
  await run.click();
  const live = page.locator("[data-demo-results]");
  const down = page.getByText(/isn't connected/i);
  await expect(live.or(down).first()).toBeVisible({ timeout: 15_000 });
  // No fabricated output when the service is down.
  if (await down.first().isVisible()) await expect(page.locator("[data-demo-results]")).toHaveCount(0);
});

test("simulation API rejects over-budget requests", async ({ request }) => {
  const res = await request.post("/api/demo/simulate", { data: { model: "gbm", x0: 100, mu: 0.1, sigma: 0.2, horizon: 1, steps: 504, paths: 500, seed: 1 } });
  expect([422, 503]).toContain(res.status());
});
