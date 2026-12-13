"use client";

import { useEffect, useRef } from "react";
import { useNexus } from "@/lib/store";
import { RobotFace } from "./RobotFace";
import styles from "./Companion.module.css";

/** Marks where the full-size companion sits on the home page. The companion itself is persistent. */
export function HeroAnchor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      useNexus.setState({ hero: { top: r.top + window.scrollY, left: r.left + window.scrollX, size: Math.min(r.width, r.height) } });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    const io = new IntersectionObserver(([e]) => useNexus.setState({ heroVisible: e.intersectionRatio > 0.35 }), { threshold: [0, 0.35, 0.6, 1] });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("resize", measure);
      useNexus.setState({ hero: null, heroVisible: false });
    };
  }, []);

  // Before hydration (or without JS) a static robot occupies the space.
  return (
    <div ref={ref} className={styles.anchor} data-hero-anchor>
      <noscript>
        <RobotFace state="idle" decorative />
      </noscript>
    </div>
  );
}
