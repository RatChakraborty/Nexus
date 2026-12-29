import { expect, test } from "@playwright/test";
import { DEFAULT_PARAMS, LIMITS } from "../../lib/demo/params";

test("each demo slider starts on its default and reaches both limits", async ({ page }) => {
  await page.goto("/work/stochastic-inference-engine#demo", { waitUntil: "networkidle" });
  await page.getByRole("radio", { name: "Merton jump-diffusion" }).check();
  for (const key of ["mu", "sigma", "horizon", "steps", "paths", "jump_lambda", "jump_mu", "jump_sigma"] as const) {
    const slider = page.locator(`#sim-${key}`);
    await expect(slider, key).toHaveValue(String(DEFAULT_PARAMS[key]));
    await slider.press("End");
    await expect(slider, key).toHaveValue(String(LIMITS[key][1]));
    await slider.press("Home");
    await expect(slider, key).toHaveValue(String(LIMITS[key][0]));
  }
});
