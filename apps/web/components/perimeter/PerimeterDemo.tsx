"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { PerimeterPage } from "@/lib/content/schema";
import styles from "./Perimeter.module.css";

type Step = PerimeterPage["demo"][number];

/**
 * A three-step walkthrough of the deck's demo. It is an illustration of the
 * behaviour, not a live system: nothing is sent anywhere.
 */
export function PerimeterDemo({ steps, flow }: { steps: Step[]; flow: string[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const step = steps[active];

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const last = steps.length - 1;
    let next = active;
    if (e.key === "ArrowRight") next = active === last ? 0 : active + 1;
    else if (e.key === "ArrowLeft") next = active === 0 ? last : active - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  }

  const blocked = step.id === "blocked";
  const learned = step.id === "learned";

  return (
    <div className={styles.demo}>
      <div role="tablist" aria-label="Demo steps" className={styles.tabs} onKeyDown={onKey}>
        {steps.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            role="tab"
            type="button"
            id={`perimeter-tab-${s.id}`}
            aria-selected={i === active}
            aria-controls="perimeter-demo-panel"
            tabIndex={i === active ? 0 : -1}
            className={styles.tab}
            onClick={() => setActive(i)}
          >
            <span className={styles.tabNum}>{String(i + 1).padStart(2, "0")}</span> {s.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="perimeter-demo-panel" aria-labelledby={`perimeter-tab-${step.id}`} className={styles.panel} data-step={step.id}>
        <h3>{step.title}</h3>
        <ol className={styles.lane} aria-label="Path of the request">
          <li className={styles.node}>
            <span className={styles.nodeLabel}>{flow[0]}</span>
            <span className={styles.request}>{learned ? "Plan, revised" : "Requested action"}</span>
          </li>
          <li className={`${styles.node} ${styles.guard}`} data-verdict={blocked ? "blocked" : "allowed"}>
            <span className={styles.nodeLabel}>{flow[1]}</span>
            <span className={styles.verdict}>{step.verdict}</span>
          </li>
          <li className={styles.node} data-reached={!blocked}>
            <span className={styles.nodeLabel}>{flow[flow.length - 1]}</span>
            <span className={styles.request}>{blocked ? "Never reached" : "Reached"}</span>
          </li>
        </ol>
        <p className={styles.quote}>
          <span className="visually-hidden">{learned ? "Feedback to the agent: " : "Requested action: "}</span>“{step.request}”
        </p>
        <p className={styles.caption} aria-live="polite">
          {step.caption}
        </p>
      </div>
      <p className={styles.illustration}>Illustration of the behaviour described in the deck, not a live system.</p>
    </div>
  );
}
