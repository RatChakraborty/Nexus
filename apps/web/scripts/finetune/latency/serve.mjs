// Static server for the browser latency test. Serves the harness page, transformers.js and onnxruntime-web from
// node_modules, the site's own /ort/ runtime files, and local model folders under /models/.
// Usage: node serve.mjs PORT MODELS_DIR [--isolate]   (--isolate adds COOP/COEP, enabling WebAssembly threads)
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const web = join(here, "../../..");
const [port, models] = [Number(process.argv[2]), process.argv[3]];
const isolate = process.argv.includes("--isolate");
const roots = { "/nm/": join(web, "node_modules"), "/ort/": join(web, "public/ort"), "/models/": models, "/": here };
const types = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm" };

createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const prefix = Object.keys(roots).find((p) => url.startsWith(p));
  const file = normalize(join(roots[prefix], url.slice(prefix.length)));
  if (!file.startsWith(normalize(roots[prefix]))) return res.writeHead(403).end();
  let st;
  try { st = statSync(file); } catch { return res.writeHead(404).end(); }
  if (!st.isFile()) return res.writeHead(404).end();
  const h = { "Content-Type": types[extname(file)] ?? "application/octet-stream", "Content-Length": st.size };
  if (isolate) Object.assign(h, { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" });
  res.writeHead(200, h);
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`serving on ${port}${isolate ? " (cross-origin isolated)" : ""}`));
