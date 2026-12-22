// Builds the résumé PDFs in public/resume/, in the layout of Ratul's own résumé: Garamond, centred name and
// contact line, ruled all-caps section headings, bold entry titles with the dates on the right, round bullets,
// and papers with "(Published …)" in smaller type after the title.
//   - one one-page PDF per version in content/resumes.json
//   - one longer CV (content/cv.json) with every project and paper
// Run: node scripts/resumes/build-pdfs.mjs
//
// ATS: every PDF is one column of real text in reading order (no tables, text boxes or images), set in a static
// TrueType font with ligatures off so it extracts letter for letter. tests/unit/resume-pdf.test.ts checks this.
//
// Email and phone come from content/resume-contact.json ({ "email": "…", "phone": "…" }); Ratul approved publishing
// them (Dec 2026). Without that file they are left out, and the build fails if either turns up anywhere else.
import { chromium } from "@playwright/test";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../..");
const out = process.env.RESUME_OUT ?? join(here, "../../public/resume");
const read = (p) => JSON.parse(readFileSync(join(root, "content", p), "utf8"));
const profile = read("profile.json");
const resumes = read("resumes.json");
const cv = read("cv.json");
const contactFile = join(root, "content", "resume-contact.json");
const privateContact = existsSync(contactFile) ? JSON.parse(readFileSync(contactFile, "utf8")) : null;

// Static EB Garamond files: a variable font would be embedded as Type 3 glyphs, which many ATS parsers misread.
const require = createRequire(import.meta.url);
const fontDir = dirname(require.resolve("@fontsource/eb-garamond/files/eb-garamond-latin-400-normal.woff2"));
// Inlined, since a page set with setContent cannot load file:// URLs.
const font = (w) => `data:font/woff2;base64,${readFileSync(join(fontDir, `eb-garamond-latin-${w}-normal.woff2`)).toString("base64")}`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dash = (s) => s.replace(/\s*–\s*/g, " - ");

const EDUCATION = `
<div class="entry">
<div class="row"><b>Carnegie Mellon University</b><b>May 2029</b></div>
<div class="row"><span>Bachelor of Science in Computational and Applied Mathematics, Statistics and Machine Learning</span><span>Pittsburgh, PA</span></div>
<p><b>Relevant Coursework:</b> Matrix Algebra, Differential Equations, Computational Stochastics, Probability, Markov Chains, Principles of Real Analysis I, Fundamentals of Programming, Methods for Statistics and Data Science</p>
<p><b>Honors:</b> AIME Qualifier (2023, 2024)</p>
</div>`;

const RESEARCH = `
<div class="entry">
<div class="row"><b>Carnegie Mellon University: Department of Mathematical Sciences</b><b>August 2026 - Present</b></div>
<div class="row"><span>Undergraduate Researcher in Convex Geometry &amp; ML (Advisor: Prof. Konstantin Tikhomirov)</span><span>Pittsburgh, PA</span></div>
${bullets([
  "Formulated graph representations of high-dimensional polyhedral approximations and trained Graph Neural Networks (GNNs) with permutation-equivariant message passing to learn to predict minimal homothetic covering bounds.",
  "Combined RL-guided candidate selection with concentration-of-measure bounds to accelerate empirical discovery of tight covering configurations, verifying theoretical lower bounds across parameterized non-smooth convex hulls.",
])}
</div>`;

// The CV only (the one-page résumés are supplied by Ratul separately).
const PROFESSIONAL = `
<div class="entry">
<div class="row"><b>Netramind Innovations</b><b>December 2026 - Present</b></div>
<div class="row"><span>Software &amp; Machine Learning Engineer</span></div>
${bullets([
  "Contributing to the development of AI-based tools for ophthalmic image analysis.",
  "Optimizing the computational efficiency of the company's machine learning models, reducing their memory requirements and inference latency.",
])}
</div>`;

function bullets(list) {
  // The bullet is a real character before the text, so extracted text reads "● Formulated …".
  return list.map((b) => `<p class="li"><span class="dot">●</span>${esc(b)}</p>`).join("\n");
}

function contact() {
  const links = ["linkedin", "github"]
    .map((k) => profile.links.find((l) => l.kind === k))
    .filter(Boolean)
    .map((l) => `<a href="${l.href}">${esc(l.href)}</a>`);
  const personal = privateContact ? [esc(privateContact.email), esc(privateContact.phone)] : [];
  return [...personal, ...links].join(" | ");
}

const section = (title, body) => `<section><h2>${esc(title.toUpperCase())}</h2>\n${body}\n</section>`;

function entry(e) {
  const period = e.period ? dash(e.period) : "";
  if (/^Published /.test(e.period ?? "")) {
    // Papers: the title wraps across the line, then the date follows it in smaller type, as on the owner's résumé.
    return `<div class="entry"><p class="paper"><b>${esc(e.title)}</b> <span class="pub">(${esc(period)})</span></p>
${bullets(e.bullets)}</div>`;
  }
  return `<div class="entry">
<div class="row"><b>${esc(e.title)}</b>${period ? `<b>${esc(period)}</b>` : ""}</div>
${e.subtitle ? `<div class="row"><span>${esc(e.subtitle)}</span></div>` : ""}
${bullets(e.bullets)}</div>`;
}

function skills(list) {
  return list.map((s) => `<p><b>${esc(s.group)}:</b> ${esc(s.items.join(", "))}</p>`).join("\n");
}

function doc(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="author" content="${esc(profile.name)}">
<style>
@font-face { font-family: "Resume Garamond"; font-weight: 400; src: url("${font(400)}") format("woff2"); }
@font-face { font-family: "Resume Garamond"; font-weight: 700; src: url("${font(700)}") format("woff2"); }
@page { size: letter; margin: 0.45in 0.5in 0.4in; }
* { box-sizing: border-box; }
body { margin: 0; font: 10.9pt/1.2 "Resume Garamond", Garamond, serif; color: #000;
  font-variant-ligatures: none; font-feature-settings: "liga" 0, "clig" 0, "dlig" 0; }
h1 { font-size: 21pt; font-weight: 700; text-align: center; margin: 0; line-height: 1.05; }
.contact { text-align: center; font-size: 10pt; margin: 1pt 0 0; }
.contact a { color: inherit; text-decoration: none; }
h2 { font-size: 11.6pt; font-weight: 700; margin: 2pt 0 3pt; padding-bottom: 1pt; border-bottom: 0.9pt solid #000; break-after: avoid; }
.row { display: flex; justify-content: space-between; gap: 12pt; }
.row b { font-weight: 700; }
.row > :last-child:not(:first-child) { white-space: nowrap; text-align: right; }
p { margin: 0; }
.li { padding-left: 22pt; }
.dot { display: inline-block; width: 22pt; margin-left: -22pt; padding-left: 7pt; font: 6.5pt/1 Arial, "Liberation Sans", sans-serif; vertical-align: 1.6pt; }
.pub { font-size: 0.9em; }
.entry { break-inside: avoid; }
</style></head><body>
<h1>${esc(profile.name)}</h1>
<p class="contact">${contact()}</p>
${body}
</body></html>`;
}

function trackHtml(track) {
  return doc(`${profile.name} Résumé`, [
    section("Education", EDUCATION),
    section("Research Experience", RESEARCH),
    ...track.sections.map((s) => section(s.heading, s.entries.map(entry).join("\n"))),
    section("Skills", skills(track.skills)),
  ].join("\n"));
}

function cvHtml() {
  return doc(`${profile.name} CV`, [
    section("Education", EDUCATION),
    section("Professional Experience", PROFESSIONAL),
    section("Research Experience", RESEARCH),
    section("Software Project Experience", cv.projects.map(entry).join("\n")),
    section("Papers", cv.papers.map(entry).join("\n")),
    section("Skills", skills(cv.skills)),
  ].join("\n"));
}

function checkPrivate(name, html) {
  if (privateContact) return;
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}|\(\d{3}\)\s*\d{3}-\d{4}/i.test(html.replace(/<[^>]+>/g, " "))) throw new Error(`${name}: contact details found`);
}

async function render(page, html, file, { onePage }) {
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  let size = 10.9;
  if (onePage) {
    // Keep each version on one page: shrink the type a little if it would spill over.
    const fits = () => page.evaluate(() => document.body.scrollHeight <= (11 - 0.85) * 96);
    while (!(await fits()) && size > 9.4) {
      size -= 0.1;
      await page.evaluate((s) => (document.body.style.fontSize = `${s}pt`), size);
    }
  }
  await page.pdf({ path: file, format: "Letter", printBackground: true, preferCSSPageSize: true, tagged: true });
  console.log(`${size.toFixed(1)}pt`, file);
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
// Lay out at the printed width (8.5in less the side margins) so the one-page check measures what prints.
const page = await browser.newPage({ viewport: { width: 720, height: 1000 } });
for (const t of resumes.tracks) {
  const html = trackHtml(t);
  checkPrivate(t.id, html);
  await render(page, html, join(out, `ratul-chakraborty-resume-${t.id}.pdf`), { onePage: true });
}
const html = cvHtml();
checkPrivate("cv", html);
await render(page, html, join(out, "ratul-chakraborty-cv.pdf"), { onePage: false });
await browser.close();
