// Browser latency test (headless Chromium, the site's real runtime files). WebGPU here is SwiftShader (software,
// no shader-f16): use it only to check that a model loads on the WebGPU path, never for speed.
// Usage: node run.mjs MODELS_DIR QUESTIONS.jsonl N OUT.json model:dtype[:device][,...]   (ISOLATE=only-off: skip COOP/COEP)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [models, qfile, n, outFile, list] = process.argv.slice(2);
const questions = readFileSync(qfile, "utf8").trim().split("\n").slice(0, Number(n)).map((l) => JSON.parse(l).messages);
const here = fileURLToPath(new URL(".", import.meta.url));
const results = [];
for (const isolate of process.env.ISOLATE === "only-off" ? [false] : [false, true]) {
  const port = isolate ? 8768 : 8767;
  const srv = spawn("node", [here + "serve.mjs", String(port), models, ...(isolate ? ["--isolate"] : [])], { stdio: "inherit" });
  await new Promise((r) => setTimeout(r, 800));
  for (const spec of list.split(",")) {
    const [model, dtype, device = "wasm"] = spec.split(":");
    const browser = await chromium.launch({ args: ["--enable-unsafe-webgpu"] });
    const page = await browser.newPage();
    page.on("pageerror", (e) => console.log("pageerror", e.message));
    await page.goto(`http://localhost:${port}/page.html?model=${model}&dtype=${dtype}&device=${device}`);
    await page.waitForFunction(() => window.ready === true);
    let r;
    try {
      r = await page.evaluate((qs) => window.run(qs), questions);
    } catch (e) {
      const row = { model, dtype, device, isolated: isolate, error: String(e.message).split("\n")[0].slice(0, 220) };
      console.log(JSON.stringify(row)); results.push(row); await browser.close(); continue;
    }
    if (!r.answers.length) { const row = { model, dtype, device, isolated: r.isolated, load_ms: Math.round(r.load_ms), warmup_ms: Math.round(r.warmup_ms) };
      console.log(JSON.stringify(row)); results.push(row); await browser.close(); continue; }
    const med = (k) => r.answers.map((a) => a[k]).sort((a, b) => a - b)[Math.floor(r.answers.length / 2)];
    const row = { model, dtype, device, isolated: r.isolated, threads: r.threads, cores: r.cores, load_ms: Math.round(r.load_ms),
      warmup_ms: Math.round(r.warmup_ms), first_token_ms: Math.round(med("first_ms")), answer_ms: Math.round(med("total_ms")),
      pieces_per_s: +(r.answers.reduce((a, x) => a + x.pieces, 0) / (r.answers.reduce((a, x) => a + x.total_ms, 0) / 1000)).toFixed(1),
      sample: r.answers[0].text };
    console.log(JSON.stringify(row));
    results.push(row);
    await browser.close();
  }
  srv.kill();
}
writeFileSync(outFile, JSON.stringify(results, null, 1));
