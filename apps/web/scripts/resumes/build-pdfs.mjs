// Builds one PDF per résumé version in content/resumes.json, in the layout of Ratul's own résumé
// (Garamond, centred name, ruled section headings, dates on the right). Run: node scripts/resumes/build-pdfs.mjs
// The PDFs are committed to public/resume/. Email and phone are left out until Ratul chooses to publish them.
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../../..");
const out = join(here, "../../public/resume");
const read = (p) => JSON.parse(readFileSync(join(root, "content", p), "utf8"));
const profile = read("profile.json");
const resumes = read("resumes.json");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const dash = (s) => s.replace(/\s*–\s*/g, " - ");

// Shared blocks, worded as on the owner's résumé.
const EDUCATION = `
<div class="row"><b>Carnegie Mellon University</b><b>May 2029</b></div>
<div class="row"><span>Bachelor of Science in Computational and Applied Mathematics, Statistics and Machine Learning</span><span>Pittsburgh, PA</span></div>
<p><b>Relevant Coursework:</b> Matrix Algebra, Differential Equations, Computational Stochastics, Probability, Markov Chains, Principles of Real Analysis I, Fundamentals of Programming, Methods for Statistics and Data Science</p>
<p><b>Honors:</b> AIME Qualifier (2023, 2024)</p>`;

const RESEARCH = `
<div class="row"><b>Carnegie Mellon University: Department of Mathematical Sciences</b><b>August 2026 - Present</b></div>
<div class="row"><span>Undergraduate Researcher in Convex Geometry &amp; ML (Advisor: Prof. Konstantin Tikhomirov)</span><span>Pittsburgh, PA</span></div>
<ul>
<li>Formulated graph representations of high-dimensional polyhedral approximations and trained Graph Neural Networks (GNNs) with permutation-equivariant message passing to learn to predict minimal homothetic covering bounds.</li>
<li>Combined RL-guided candidate selection with concentration-of-measure bounds to accelerate empirical discovery of tight covering configurations, verifying theoretical lower bounds across parameterized non-smooth convex hulls.</li>
</ul>`;

function contact() {
  // LinkedIn, then GitHub, as on the owner's résumé.
  return ["linkedin", "github"]
    .map((k) => profile.links.find((l) => l.kind === k))
    .filter(Boolean)
    .map((l) => `<a href="${l.href}">${esc(l.href)}</a>`)
    .join(" | ");
}

function section(title, body) {
  return `<h2>${esc(title.toUpperCase())}</h2>${body}`;
}

function html(track) {
  const sections = track.sections
    .map((s) =>
      section(
        s.heading,
        s.entries
          .map(
            (e) => `<div class="row"><b>${esc(e.title)}</b><b>${esc(dash(e.period))}</b></div>
<ul>${e.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`,
          )
          .join(""),
      ),
    )
    .join("");
  const skills = track.skills.map((s) => `<p><b>${esc(s.group)}:</b> ${esc(s.items.join(", "))}</p>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;700&display=block" rel="stylesheet">
<style>
@page { size: letter; margin: 0.45in 0.5in 0.4in; }
* { box-sizing: border-box; }
body { margin: 0; font: 10.9pt/1.2 "EB Garamond", Garamond, serif; color: #000; }
h1 { font-size: 21pt; font-weight: 700; text-align: center; margin: 0; line-height: 1.05; }
.contact { text-align: center; font-size: 10pt; margin: 1pt 0 0; }
.contact a { color: inherit; text-decoration: none; }
h2 { font-size: 11.6pt; font-weight: 700; margin: 2pt 0 3pt; padding-bottom: 1pt; border-bottom: 0.9pt solid #000; }
.row { display: flex; justify-content: space-between; gap: 12pt; }
.row b { font-weight: 700; }
p { margin: 0; }
ul { margin: 0; padding-left: 22pt; list-style: none; }
li { position: relative; }
li::before { content: "●"; position: absolute; left: -15pt; font: 6.5pt/1 Arial, sans-serif; top: 4pt; }
</style></head><body>
<h1>${esc(profile.name)}</h1>
<p class="contact">${contact()}</p>
${section("Education", EDUCATION)}
${section("Research Experience", RESEARCH)}
${sections}
${section("Skills", skills)}
</body></html>`;
}

mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
// Lay out at the printed width (8.5in less the side margins) so the one-page check measures what prints.
const page = await browser.newPage({ viewport: { width: 720, height: 1000 } });
for (const t of resumes.tracks) {
  const doc = html(t);
  // Email and phone stay private until the owner publishes them.
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}|\(\d{3}\)\s*\d{3}-\d{4}/i.test(doc.replace(/<[^>]+>/g, " "))) throw new Error(`${t.id}: contact details found`);
  await page.setContent(doc, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  // Keep each version on one page: shrink the type a little if it would spill over.
  const fits = async () => page.evaluate(() => document.body.scrollHeight <= (11 - 0.85) * 96);
  let size = 10.9;
  while (!(await fits()) && size > 9.4) {
    size -= 0.1;
    await page.evaluate((s) => (document.body.style.fontSize = `${s}pt`), size);
  }
  const file = join(out, `ratul-chakraborty-resume-${t.id}.pdf`);
  await page.pdf({ path: file, format: "Letter", printBackground: true, preferCSSPageSize: true });
  console.log(t.id, `${size.toFixed(1)}pt`, file);
}
await browser.close();
