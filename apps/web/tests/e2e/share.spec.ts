import { expect, test } from "@playwright/test";

const meta = (html: string, key: string) => html.match(new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`))?.[1];

// What a link preview shows: the page being shared, not the home page.
for (const [path, name] of [
  ["/about", "About"],
  ["/radio", "Radio"],
  ["/resume", "Résumé"],
  ["/work/nautilus", "Nautilus"],
  ["/perimeter", "Perimeter"],
] as const) {
  test(`${path} shares with its own title and description`, async ({ request }) => {
    const html = await (await request.get(path)).text();
    const home = meta(await (await request.get("/")).text(), "description");
    for (const kind of ["og", "twitter"]) {
      expect(meta(html, `${kind}:title`)).toContain(name);
      expect(meta(html, `${kind}:description`)).toBeTruthy();
      expect(meta(html, `${kind}:description`)).not.toBe(home);
    }
    // og:url is optional; when it is there it must not point at another page.
    expect(meta(html, "og:url") ?? path).toContain(path);
  });
}

test("the home page still shares as the site", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(meta(html, "og:title")).toBe("Ratul Chakraborty");
  expect(meta(html, "twitter:title")).toBe("Ratul Chakraborty");
  expect(meta(html, "og:site_name")).toBe("Ratul Chakraborty");
  expect(meta(html, "twitter:card")).toBe("summary_large_image");
});
