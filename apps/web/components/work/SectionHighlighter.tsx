"use client";

import { useEffect } from "react";
import { useNexus } from "@/lib/store";

/** Scrolls to and briefly marks a case-study section the assistant asked to highlight. */
export function SectionHighlighter() {
  const highlight = useNexus((s) => s.highlight);
  useEffect(() => {
    if (!highlight || Date.now() - highlight.at > 8000) return;
    let tries = 0;
    let timer = 0;
    const apply = () => {
      const el = document.getElementById(highlight.section);
      if (!el) {
        if (tries++ < 20) timer = window.setTimeout(apply, 100);
        return;
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      el.classList.remove("section-highlight");
      void el.offsetWidth;
      el.classList.add("section-highlight");
      useNexus.setState({ highlight: null });
    };
    apply();
    return () => window.clearTimeout(timer);
  }, [highlight]);
  return null;
}
