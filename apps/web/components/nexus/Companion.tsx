"use client";

import { motion, useReducedMotion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { bindContext, greet, interrupt } from "@/lib/assistant/client";
import { profile } from "@/lib/content/registry";
import { useNexus } from "@/lib/store";
import { ConversationPanel } from "./ConversationPanel";
import { RobotFace } from "./RobotFace";
import styles from "./Companion.module.css";

const INTRO_KEY = "nexus.seen-intro";

export function Companion() {
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const first = useRef(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  const avatar = useNexus((s) => s.avatar);
  const level = useNexus((s) => s.level);
  const hero = useNexus((s) => s.hero);
  const heroVisible = useNexus((s) => s.heroVisible);
  const presentation = useNexus((s) => s.presentation);
  const panelOpen = useNexus((s) => s.panelOpen);
  const activated = useNexus((s) => s.activated);

  useEffect(() => bindContext({ router, pathname }), [router, pathname]);

  // Returning visitors skip the dormant intro; first-time visitors see NEXUS wake up.
  useEffect(() => {
    const seen = window.localStorage.getItem(INTRO_KEY) === "1";
    const t = window.setTimeout(
      () => {
        if (useNexus.getState().avatar === "dormant") useNexus.setState({ avatar: "idle" });
        window.localStorage.setItem(INTRO_KEY, "1");
      },
      seen ? 0 : 1400,
    );
    return () => window.clearTimeout(t);
  }, []);

  // Track manual navigation so stale assistant actions are cancelled.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const s = useNexus.getState();
    if (s.assistantNavTarget === pathname) useNexus.setState({ assistantNavTarget: null });
    else useNexus.setState({ navSeq: s.navSeq + 1, assistantNavTarget: null });
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const s = useNexus.getState();
      if (s.avatar === "speaking" || s.pending || s.avatar === "listening") interrupt();
      else if (s.panelOpen) useNexus.setState({ panelOpen: false });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Closing the conversation removes whatever had focus in it. Hand focus to the robot (or the pill that replaces
  // it) so keyboard and screen-reader visitors aren't sent back to the top of the page.
  useEffect(() => {
    if (wasOpen.current && !panelOpen && document.activeElement === document.body) trigger.current?.focus({ preventScroll: true });
    wasOpen.current = panelOpen;
  }, [panelOpen]);

  // With the conversation open, the robot docks beside it (as on every page) rather than covering it in the hero.
  // The home page always shows its robot; "Hide NEXUS" only collapses the docked one.
  const full = pathname === "/" && hero !== null && heroVisible && !panelOpen;
  const collapsed = presentation === "collapsed" && !full;

  const onRobot = () => {
    if (!activated) greet(profile.shortName);
    else useNexus.setState({ panelOpen: !panelOpen });
  };

  const style =
    full && hero
      ? { position: "absolute" as const, top: hero.top, left: hero.left, width: hero.size, height: hero.size }
      : undefined;

  return (
    <>
      {collapsed ? (
        <button ref={trigger} type="button" className={styles.pill} onClick={() => useNexus.setState({ presentation: "docked" })} aria-label="Show NEXUS companion">
          <span className={styles.pillDot} aria-hidden /> NEXUS
        </button>
      ) : (
        <motion.button
          ref={trigger}
          type="button"
          layout
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22, mass: 0.9 }}
          className={full ? styles.robotFull : styles.robotDocked}
          style={style}
          onClick={onRobot}
          aria-label={!activated ? "Talk to NEXUS" : panelOpen ? "Hide conversation" : "Open conversation with NEXUS"}
          aria-expanded={activated ? panelOpen : undefined}
          aria-controls="nexus-panel"
          data-presentation={full ? "full" : "docked"}
          data-nexus-robot
        >
          <RobotFace state={avatar} level={level} followPointer={full} decorative />
          <span className="visually-hidden">NEXUS is {avatar === "dormant" ? "asleep" : avatar}</span>
        </motion.button>
      )}
      {panelOpen && !collapsed ? <ConversationPanel heroMode={full} /> : null}
    </>
  );
}
