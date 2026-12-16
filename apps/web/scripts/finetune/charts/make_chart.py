"""Accuracy vs size chart for the research report. Usage: python make_chart.py DATA.json OUT.html"""
import json, sys, html

data = json.load(open(sys.argv[1]))
pts, title, subtitle = data["points"], data["title"], data["subtitle"]
groups = data.get("groups") or list(dict.fromkeys(p["group"] for p in pts))
W, H, ml, mr, mt, mb = 760, 460, 64, 24, 24, 56
x0, x1, y0, y1 = data.get("xmin", 300), data.get("xmax", 800), data.get("ymin", 0), 100
X = lambda v: ml + (v - x0) / (x1 - x0) * (W - ml - mr)
Y = lambda v: mt + (1 - (v - y0) / (y1 - y0)) * (H - mt - mb)
svg = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="{html.escape(title)}">']
for t in range(y0, 101, data.get("ystep", 20)):
    svg.append(f'<line class="grid" x1="{ml}" x2="{W-mr}" y1="{Y(t):.1f}" y2="{Y(t):.1f}"/><text class="tick" x="{ml-8}" y="{Y(t)+4:.1f}" text-anchor="end">{t}%</text>')
for t in range(x0, x1 + 1, data.get("xstep", 100)):
    svg.append(f'<text class="tick" x="{X(t):.1f}" y="{H-mb+18}" text-anchor="middle">{t}</text>')
svg.append(f'<line class="axis" x1="{ml}" x2="{W-mr}" y1="{Y(y0)}" y2="{Y(y0)}"/>')
svg.append(f'<text class="axlabel" x="{(ml+W-mr)/2}" y="{H-12}" text-anchor="middle">Download size (MB, 4-bit model files)</text>')
svg.append(f'<text class="axlabel" transform="translate(16 {(mt+H-mb)/2}) rotate(-90)" text-anchor="middle">Answers shown &amp; faithful</text>')
svg.append(f'<text class="hint" x="{W-mr-4}" y="{H-mb-10}" text-anchor="end">best corner: top left (small and accurate)</text>')
for p in pts:
    gi = groups.index(p["group"]) + 1
    cx, cy = X(p["size"]), Y(p["faithful"])
    tip = f'{p["name"]} · {p["size"]} MB · shown {p["shown"]}% · shown & faithful {p["faithful"]}% · fabrication shown {p["fab"]}%'
    svg.append(f'<g class="pt" tabindex="0" data-tip="{html.escape(tip)}"><circle class="hit" cx="{cx:.1f}" cy="{cy:.1f}" r="14"/>'
               f'<circle class="mark s{gi}" cx="{cx:.1f}" cy="{cy:.1f}" r="6"/></g>')
    if not p.get("label"): continue
    dx, dy = p.get("dx", 10), p.get("dy", 4)
    anchor = "end" if dx < 0 else "start"
    svg.append(f'<text class="lbl" x="{cx+dx:.1f}" y="{cy+dy:.1f}" text-anchor="{anchor}">{html.escape(p["label"])}</text>')
svg.append("</svg>")
present = {p["group"] for p in pts}
legend = "".join(f'<span class="key"><i class="sw s{i+1}"></i>{html.escape(g)}</span>' for i, g in enumerate(groups) if g in present)
def esc(x): return html.escape(str(x))
status_html = ""
if data.get("status"):
    status_html = '<div class="steps">' + "".join(
        f'<div class="step {esc(st["state"])}"><b>{esc(st["phase"])}</b><span class="badge">{esc(st["label"])}</span><p>{esc(st["detail"])}</p></div>'
        for st in data["status"]) + "</div>"
bars_html = ""
if data.get("bars"):
    b = data["bars"]; BW, rh, lw, rw = 760, 34, 230, 60
    mx = b.get("max") or max(max(r["a"], r["b"]) for r in b["rows"]) * 1.05
    BX = lambda v: lw + v / mx * (BW - lw - rw)
    bh = len(b["rows"]) * rh + 30
    g = [f'<svg viewBox="0 0 {BW} {bh}" role="img" aria-label="{esc(b["title"])}">']
    for i, r in enumerate(b["rows"]):
        y = 10 + i * rh
        g.append(f'<text class="lbl" x="{lw-8}" y="{y+15}" text-anchor="end">{esc(r["name"])}</text>')
        for k, cls, dy in (("a", "s1", 0), ("b", "s4", 13)):
            w = BX(r[k]) - lw
            tip = f'{r["name"]} · {b["a"] if k=="a" else b["b"]}: {r[k]} {b.get("unit","MB")}'
            g.append(f'<g class="pt" tabindex="0" data-tip="{esc(tip)}"><rect class="mark {cls}" x="{lw}" y="{y+dy}" width="{w:.1f}" height="11" rx="2"/>'
                     f'<text class="tick" x="{lw+w+6:.1f}" y="{y+dy+10}">{r[k]:{b.get("fmt",".0f")}}</text></g>')
    g.append("</svg>")
    leg = f'<div class="legend"><span class="key"><i class="sw s1"></i>{esc(b["a"])}</span><span class="key"><i class="sw s4"></i>{esc(b["b"])}</span></div>'
    trows = "".join(f'<tr><td>{esc(r["name"])}</td><td>{r["a"]}</td><td>{r["b"]}</td></tr>' for r in b["rows"])
    bars_html = (f'<h2>{esc(b["title"])}</h2><p class="sub">{esc(b["subtitle"])}</p>{leg}{"".join(g)}'
                 f'<details><summary>Table</summary><table><thead><tr><th>Model</th><th>{esc(b["a"])} ({esc(b.get("unit","MB"))})</th><th>{esc(b["b"])} ({esc(b.get("unit","MB"))})</th></tr></thead><tbody>{trows}</tbody></table></details>')
for t in data.get("tables", []):
    head = "".join(f"<th>{esc(c)}</th>" for c in t["cols"])
    body = "".join("<tr>" + "".join(f"<td>{esc(c)}</td>" for c in r) + "</tr>" for r in t["rows"])
    bars_html += f'<h2>{esc(t["title"])}</h2><p class="sub">{esc(t.get("subtitle",""))}</p><table class="plain"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'
rows = "".join(f'<tr><td>{html.escape(p["name"])}</td><td>{html.escape(p["group"])}</td><td>{p["size"]}</td><td>{p["shown"]}%</td><td>{p["faithful"]}%</td><td>{p["fab"]}%</td></tr>' for p in pts)
page = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><style>
:root{{--bg:#fff;--fg:#1a1a1a;--fg2:#666;--grid:#e6e6e6;--s1:#257de0;--s2:#f47230;--s3:#00b894;--s4:#f2a600;--s5:#ee7fac}}
@media (prefers-color-scheme:dark){{:root{{--bg:#191919;--fg:#efefef;--fg2:#9c9c9c;--grid:#333;--s1:#338ced;--s2:#e76624;--s3:#00a888;--s4:#d28e05;--s5:#e24d8b}}}}
body{{margin:0;background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}}
main{{max-width:800px;margin:0 auto;padding:24px 16px}} h1{{font-size:18px;margin:0 0 4px}} .sub{{color:var(--fg2);margin:0 0 12px}}
.legend{{display:flex;flex-wrap:wrap;gap:16px;margin:0 0 8px;color:var(--fg)}} .key{{display:inline-flex;align-items:center;gap:6px}}
.sw{{width:10px;height:10px;border-radius:50%;display:inline-block}} .sw.s1,.mark.s1{{background:var(--s1);fill:var(--s1)}} .sw.s2,.mark.s2{{background:var(--s2);fill:var(--s2)}}
.sw.s3,.mark.s3{{background:var(--s3);fill:var(--s3)}} .sw.s4,.mark.s4{{background:var(--s4);fill:var(--s4)}} .sw.s5,.mark.s5{{background:var(--s5);fill:var(--s5)}}
svg{{width:100%;height:auto;display:block}} .grid{{stroke:var(--grid);stroke-width:1}} .axis{{stroke:var(--fg2);stroke-width:1}}
.tick,.hint{{fill:var(--fg2);font-size:11px}} .axlabel{{fill:var(--fg2);font-size:12px}} .lbl{{fill:var(--fg);font-size:11.5px}}
.mark{{stroke:var(--bg);stroke-width:2}} .hit{{fill:transparent}} .pt{{cursor:default;outline:none}} .pt:hover .mark,.pt:focus .mark{{r:8}}
#tip{{position:fixed;pointer-events:none;background:var(--fg);color:var(--bg);padding:6px 8px;border-radius:6px;font-size:12px;display:none;max-width:280px}}
table{{border-collapse:collapse;width:100%;margin-top:16px;font-size:13px}} th,td{{text-align:left;padding:4px 8px;border-bottom:1px solid var(--grid)}}
th{{color:var(--fg2);font-weight:600}} td:nth-child(n+3),th:nth-child(n+3){{text-align:right;font-variant-numeric:tabular-nums}}
details{{margin-top:12px}} h2{{font-size:15px;margin:28px 0 4px}}
.steps{{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin:12px 0 4px}}
.step{{border:1px solid var(--grid);border-radius:8px;padding:8px 10px}} .step p{{margin:4px 0 0;color:var(--fg2);font-size:12.5px}}
.step b{{display:block;font-size:13px}} .badge{{display:inline-block;margin-top:4px;font-size:11.5px;padding:1px 7px;border-radius:9px;border:1px solid var(--fg2);color:var(--fg)}}
.step.done .badge::before{{content:"✓ "}} .step.running .badge::before{{content:"▶ "}} .step.queued .badge::before{{content:"… "}} .step.deferred .badge::before{{content:"⏸ "}}
.step.running{{border-color:var(--fg)}} table.plain td:nth-child(n+2),table.plain th:nth-child(n+2){{text-align:left}} .note{{color:var(--fg2);font-size:12.5px;margin-top:10px}}
</style></head><body><main><h1>{html.escape(title)}</h1><p class="sub">{html.escape(subtitle)}</p>
{status_html}<h2>{html.escape(data.get("chart_title",""))}</h2>
<div class="legend">{legend}</div>{"".join(svg)}<div id="tip"></div>
<p class="note">{html.escape(data.get("note",""))}</p>
<details open><summary>Table</summary><table><thead><tr><th>Model</th><th>Group</th><th>MB</th><th>Shown</th><th>Shown &amp; faithful</th><th>Fabrication shown</th></tr></thead><tbody>{rows}</tbody></table></details>
{bars_html}
</main><script>
const tip=document.getElementById("tip");
document.querySelectorAll(".pt").forEach(g=>{{const show=e=>{{tip.textContent=g.dataset.tip;tip.style.display="block";const r=g.getBoundingClientRect();
tip.style.left=Math.min(innerWidth-290,r.left+r.width/2+12)+"px";tip.style.top=(r.top-8)+"px"}};
g.addEventListener("mouseenter",show);g.addEventListener("focus",show);g.addEventListener("mouseleave",()=>tip.style.display="none");g.addEventListener("blur",()=>tip.style.display="none")}});
</script></body></html>'''
open(sys.argv[2], "w").write(page)
