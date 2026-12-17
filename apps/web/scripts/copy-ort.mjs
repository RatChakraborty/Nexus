// Copies the ONNX Runtime WebAssembly files the on-device assistant needs into
// public/ort, so they are served from this site rather than a third-party CDN.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const modules = join(here, "..", "node_modules");
const transformers = join(modules, "@huggingface", "transformers");
const wanted = JSON.parse(readFileSync(join(transformers, "package.json"), "utf8")).dependencies["onnxruntime-web"];
// The runtime transformers.js was built against: nested copy first, then the hoisted one.
const ortRoot = [join(transformers, "node_modules", "onnxruntime-web"), join(modules, "onnxruntime-web")].find((d) => existsSync(d));
if (!ortRoot) throw new Error("onnxruntime-web is not installed");
const found = JSON.parse(readFileSync(join(ortRoot, "package.json"), "utf8")).version;
if (found !== wanted) throw new Error(`onnxruntime-web ${found} does not match the ${wanted} transformers.js expects`);
const ortDist = join(ortRoot, "dist");
const out = join(here, "..", "public", "ort");
mkdirSync(out, { recursive: true });
for (const f of ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  const src = join(ortDist, f);
  if (!existsSync(src)) throw new Error(`missing ${src}`);
  copyFileSync(src, join(out, f));
}
console.log("copied ONNX Runtime files to public/ort");

// Piper's phonemizer (the natural voice on devices without WebGPU), likewise served from this site.
const piperBuild = join(modules, "@diffusionstudio", "piper-wasm", "build");
const piperOut = join(here, "..", "public", "piper");
mkdirSync(piperOut, { recursive: true });
for (const f of ["piper_phonemize.wasm", "piper_phonemize.data"]) {
  const src = join(piperBuild, f);
  if (!existsSync(src)) throw new Error(`missing ${src}`);
  copyFileSync(src, join(piperOut, f));
}
console.log("copied Piper phonemizer files to public/piper");

// The Arcade's EXODUS game: Pyodide (its Python runs in the browser), three.js 0.170 and its fonts, served from this site.
const vendor = join(here, "..", "public", "arcade", "vendor");
const copies = [
  [join(modules, "pyodide"), join(vendor, "pyodide"), ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"]],
  [join(modules, "three", "build"), join(vendor, "three", "build"), ["three.module.js"]],
  [join(modules, "three", "examples", "jsm"), join(vendor, "three", "examples", "jsm"), ["loaders/GLTFLoader.js", "utils/BufferGeometryUtils.js"]],
  [join(modules, "@fontsource", "orbitron", "files"), join(vendor, "fonts"), ["orbitron-latin-500-normal.woff2", "orbitron-latin-700-normal.woff2", "orbitron-latin-900-normal.woff2"]],
  [join(modules, "@fontsource", "rajdhani", "files"), join(vendor, "fonts"), ["rajdhani-latin-500-normal.woff2", "rajdhani-latin-600-normal.woff2"]],
];
for (const [from, to, files] of copies) {
  for (const f of files) {
    const src = join(from, f);
    if (!existsSync(src)) throw new Error(`missing ${src}`);
    mkdirSync(dirname(join(to, f)), { recursive: true });
    copyFileSync(src, join(to, f));
  }
}
console.log("copied the Arcade's Pyodide, three.js and font files to public/arcade/vendor");
