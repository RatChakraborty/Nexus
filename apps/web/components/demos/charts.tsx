"use client";

import { useMemo, useState } from "react";
import styles from "./StochasticDemo.module.css";

const W = 640;
const H = 300;
const M = { top: 14, right: 16, bottom: 34, left: 56 };

function ticks(min: number, max: number, count = 5): number[] {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

const fmt = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));

export function PathChart({ time, paths, expected }: { time: number[]; paths: number[][]; expected: (t: number) => number }) {
  const [hover, setHover] = useState<number | null>(null);
  const { x, y, yTicks, xTicks, d } = useMemo(() => {
    const all = paths.flat();
    const exp = time.map(expected);
    const lo = Math.min(...all, ...exp);
    const hi = Math.max(...all, ...exp);
    const pad = (hi - lo) * 0.04;
    const y0 = lo - pad;
    const y1 = hi + pad;
    const t1 = time[time.length - 1] || 1;
    const x = (t: number) => M.left + (t / t1) * (W - M.left - M.right);
    const y = (v: number) => H - M.bottom - ((v - y0) / (y1 - y0)) * (H - M.top - M.bottom);
    const line = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(time[i]).toFixed(1)},${y(v).toFixed(1)}`).join("");
    return { x, y, yTicks: ticks(y0, y1), xTicks: ticks(0, t1, 4), d: { paths: paths.map(line), expected: line(exp) } };
  }, [time, paths, expected]);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 0; i < time.length; i++) if (Math.abs(x(time[i]) - px) < Math.abs(x(time[best]) - px)) best = i;
    setHover(best);
  };

  const median = (i: number) => {
    const col = paths.map((p) => p[i]).sort((a, b) => a - b);
    const m = col.length >> 1;
    return col.length % 2 ? col[m] : (col[m - 1] + col[m]) / 2;
  };

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartTitle}>
        Simulated price paths <span>({paths.length} shown)</span>
      </figcaption>
      <ul className={styles.legend}>
        <li>
          <span className={styles.swatchLine} data-kind="path" /> simulated paths
        </li>
        <li>
          <span className={styles.swatchLine} data-kind="first" /> path 0 (used for calibration)
        </li>
        <li>
          <span className={styles.swatchLine} data-kind="expected" /> analytic E[Sₜ]
        </li>
      </ul>
      <div className={styles.plot}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line chart of simulated price paths over time" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={styles.grid} />
              <text x={M.left - 8} y={y(t)} className={styles.tickY}>
                {fmt(t)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={H - M.bottom + 20} className={styles.tickX}>
              {fmt(t)}y
            </text>
          ))}
          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} className={styles.axis} />
          {d.paths.slice(1).map((p, i) => (
            <path key={i} d={p} className={styles.path} />
          ))}
          <path d={d.expected} className={styles.expected} />
          {d.paths[0] ? <path d={d.paths[0]} className={styles.first} /> : null}
          {hover !== null ? (
            <g>
              <line x1={x(time[hover])} x2={x(time[hover])} y1={M.top} y2={H - M.bottom} className={styles.crosshair} />
              <circle cx={x(time[hover])} cy={y(paths[0][hover])} r="4.5" className={styles.dot} />
            </g>
          ) : null}
        </svg>
        {hover !== null ? (
          <div className={styles.tooltip} style={{ left: `${(x(time[hover]) / W) * 100}%` }} role="status">
            <strong>t = {time[hover].toFixed(2)} y</strong>
            <span>path 0: {fmt(paths[0][hover])}</span>
            <span>median shown: {fmt(median(hover))}</span>
            <span>E[S]: {fmt(expected(time[hover]))}</span>
          </div>
        ) : null}
      </div>
    </figure>
  );
}

export function Histogram({ counts, edges, median }: { counts: number[]; edges: number[]; median: number | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...counts, 1);
  const lo = edges[0];
  const hi = edges[edges.length - 1];
  const x = (v: number) => M.left + ((v - lo) / (hi - lo || 1)) * (W - M.left - M.right);
  const y = (c: number) => H - M.bottom - (c / max) * (H - M.top - M.bottom);
  const xTicks = ticks(lo, hi, 5);
  const yTicks = ticks(0, max, 4).filter((t) => Number.isInteger(t));

  return (
    <figure className={styles.chart}>
      <figcaption className={styles.chartTitle}>
        Terminal price distribution <span>(all {counts.reduce((a, b) => a + b, 0)} paths)</span>
      </figcaption>
      <div className={styles.plot}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Histogram of terminal prices across all simulated paths" onPointerLeave={() => setHover(null)}>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={styles.grid} />
              <text x={M.left - 8} y={y(t)} className={styles.tickY}>
                {t}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={H - M.bottom + 20} className={styles.tickX}>
              {fmt(t)}
            </text>
          ))}
          {counts.map((c, i) => {
            const x0 = x(edges[i]) + 1;
            const w = Math.max(1, x(edges[i + 1]) - x(edges[i]) - 2);
            const top = y(c);
            const h = H - M.bottom - top;
            return (
              <g key={i} onPointerEnter={() => setHover(i)}>
                <rect x={x0 - 1} y={M.top} width={w + 2} height={H - M.top - M.bottom} fill="transparent" />
                {c > 0 ? <path d={`M${x0},${H - M.bottom}V${top + Math.min(4, h)}q0,-${Math.min(4, h)} ${Math.min(4, w / 2)},-${Math.min(4, h)}H${x0 + w - Math.min(4, w / 2)}q${Math.min(4, w / 2)},0 ${Math.min(4, w / 2)},${Math.min(4, h)}V${H - M.bottom}Z`} className={hover === i ? styles.barHover : styles.bar} /> : null}
              </g>
            );
          })}
          <line x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} className={styles.axis} />
          {median !== null ? (
            <g>
              <line x1={x(median)} x2={x(median)} y1={M.top} y2={H - M.bottom} className={styles.medianLine} />
              <text x={x(median) + 6} y={M.top + 12} className={styles.medianLabel}>
                median {fmt(median)}
              </text>
            </g>
          ) : null}
        </svg>
        {hover !== null ? (
          <div className={styles.tooltip} style={{ left: `${(x((edges[hover] + edges[hover + 1]) / 2) / W) * 100}%` }} role="status">
            <strong>
              {fmt(edges[hover])} – {fmt(edges[hover + 1])}
            </strong>
            <span>{counts[hover]} paths</span>
          </div>
        ) : null}
      </div>
    </figure>
  );
}
