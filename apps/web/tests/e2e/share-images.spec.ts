import { expect, test } from "@playwright/test";

const meta = (html: string, key: string) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

for (const path of ["/work/nautilus", "/work/intent", "/perimeter"]) {
  test(`${path} has a link-preview image that loads`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    const image = meta(html, "og:image");
    expect(image).toMatch(/^https?:\/\/[^/]+\/work\/[a-z-]+\.png$/);
    expect(meta(html, "twitter:image")).toBe(image);
    expect(meta(html, "og:image:alt")).toBeTruthy();
    const res = await request.get(new URL(image!).pathname);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
  });
}

test("a case study without a gallery image names none", async ({ request }) => {
  const html = await (await request.get("/work/exodus")).text();
  expect(meta(html, "og:title")).toBe("EXODUS");
  expect(meta(html, "og:image")).toBeUndefined();
});
