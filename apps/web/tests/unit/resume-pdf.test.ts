import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import resumes from "@content/resumes.json";
import cv from "@content/cv.json";

// The committed PDFs from scripts/resumes/build-pdfs.mjs. These checks are about ATS parsing: real embedded
// TrueType text (no Type 3 glyph drawings), a tagged structure in reading order, and a document title.
const dir = join(__dirname, "../../public");
const load = (href: string) => readFileSync(join(dir, href)).toString("latin1");
const pages = (pdf: string) => pdf.match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;

describe("résumé PDFs are ATS readable", () => {
  const files = [...resumes.tracks.map((t) => ({ href: t.pdf, onePage: true })), { href: cv.pdf, onePage: false }];
  it.each(files)("$href", ({ href, onePage }) => {
    const pdf = load(href);
    expect(pdf).not.toMatch(/\/Subtype\s*\/Type3/);
    expect(pdf).toMatch(/\/FontFile2/);
    expect(pdf).toMatch(/\/StructTreeRoot/);
    expect(pdf).toMatch(/\/Title/);
    if (onePage) expect(pages(pdf)).toBe(1);
    else expect(pages(pdf)).toBeGreaterThan(1);
  });
});
