"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { AvatarState } from "@/lib/store";
import styles from "./RobotFace.module.css";

const LABEL: Record<AvatarState, string> = {
  dormant: "asleep",
  idle: "ready",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
  happy: "happy",
  curious: "curious",
  error: "offline",
};

type Props = {
  state: AvatarState;
  /** 0..1 audio level (microphone while listening, speech boundaries while speaking). */
  level?: number;
  followPointer?: boolean;
  className?: string;
  decorative?: boolean;
};

/**
 * Original 2D companion: rounded off-white shell, glossy black faceplate,
 * soft blue-white eyes, peach cheek accents. Expressions follow real state only.
 */
export function RobotFace({ state, level = 0, followPointer = false, className, decorative = false }: Props) {
  const uid = useId().replace(/:/g, "");
  const ref = useRef<SVGSVGElement>(null);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!followPointer || state === "dormant") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1;
        const k = Math.min(1, d / 600);
        setGaze({ x: (dx / d) * 5 * k, y: (dy / d) * 4 * k });
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [followPointer, state]);

  const g = state === "thinking" ? { x: 5, y: -5 } : state === "listening" || state === "speaking" ? { x: gaze.x * 0.4, y: gaze.y * 0.4 } : gaze;
  const lv = Math.max(0, Math.min(1, level));
  const eyesOpen = state !== "dormant" && state !== "happy" && state !== "error";
  const eyeScale = state === "listening" ? 1.08 + lv * 0.12 : 1;
  const mouthRy = state === "speaking" ? 1.6 + lv * 7.5 : 0;

  return (
    <svg
      ref={ref}
      viewBox="0 0 200 200"
      className={[styles.robot, styles[state], className].filter(Boolean).join(" ")}
      role={decorative ? undefined : "img"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : `NEXUS robot, ${LABEL[state]}`}
      data-state={state}
    >
      <defs>
        <radialGradient id={`shell-${uid}`} cx="38%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="var(--shell)" />
          <stop offset="100%" stopColor="#dcd8cc" />
        </radialGradient>
        <radialGradient id={`face-${uid}`} cx="40%" cy="30%" r="85%">
          <stop offset="0%" stopColor="#2a2e33" />
          <stop offset="70%" stopColor="var(--face)" />
          <stop offset="100%" stopColor="#0b0c0d" />
        </radialGradient>
        <filter id={`glow-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* listening ring, driven by real microphone level */}
      <circle className={styles.ring} cx="100" cy="102" r={92 + lv * 6} fill="none" stroke="var(--robot-blue)" strokeWidth="2" opacity={state === "listening" ? 0.25 + lv * 0.6 : 0} />

      <g className={styles.head}>
        {/* side discs */}
        <circle cx="19" cy="106" r="15" fill={`url(#shell-${uid})`} stroke="#d4d0c3" strokeWidth="1" />
        <circle cx="19" cy="106" r="7" fill="none" stroke="var(--robot-blue)" strokeWidth="2.5" className={styles.disc} />
        <circle cx="181" cy="106" r="15" fill={`url(#shell-${uid})`} stroke="#d4d0c3" strokeWidth="1" />
        <circle cx="181" cy="106" r="7" fill="none" stroke="var(--robot-blue)" strokeWidth="2.5" className={styles.disc} />

        {/* shell */}
        <rect x="26" y="30" width="148" height="146" rx="64" fill={`url(#shell-${uid})`} stroke="#d4d0c3" strokeWidth="1" />
        <path d="M60 44 Q100 30 140 44" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.9" />

        {/* faceplate */}
        <ellipse cx="100" cy="106" rx="61" ry="50" fill={`url(#face-${uid})`} />
        <ellipse cx="78" cy="78" rx="24" ry="9" fill="#fff" opacity="0.08" transform="rotate(-18 78 78)" />

        {/* cheeks */}
        <ellipse className={styles.cheek} cx="60" cy="124" rx="8.5" ry="4.2" fill="var(--peach)" />
        <ellipse className={styles.cheek} cx="140" cy="124" rx="8.5" ry="4.2" fill="var(--peach)" />

        {/* eyes */}
        <g filter={`url(#glow-${uid})`} fill="#e3f4f8" stroke="#e3f4f8">
          <g transform={`translate(${g.x} ${g.y})`} className={styles.gaze}>
            {eyesOpen ? (
              <g className={styles.eyes}>
                <rect className={styles.eye} x="68" y="88" width="20" height="28" rx="10" stroke="none" style={{ transform: `scale(${eyeScale})` }} />
                <rect
                  className={styles.eye}
                  x="112"
                  y="88"
                  width="20"
                  height="28"
                  rx="10"
                  stroke="none"
                  style={{ transform: `scale(${state === "curious" ? 1.18 : eyeScale})` }}
                />
              </g>
            ) : state === "happy" ? (
              <g fill="none" strokeWidth="6" strokeLinecap="round">
                <path d="M67 106 Q78 90 89 106" />
                <path d="M111 106 Q122 90 133 106" />
              </g>
            ) : state === "error" ? (
              <g fill="none" strokeWidth="5" strokeLinecap="round" opacity="0.7">
                <path d="M69 102 H87" />
                <path d="M113 102 H131" />
              </g>
            ) : (
              <g fill="none" strokeWidth="4.5" strokeLinecap="round" opacity="0.75">
                <path d="M68 102 Q78 109 88 102" />
                <path d="M112 102 Q122 109 132 102" />
              </g>
            )}
          </g>
          {/* mouth */}
          {state === "speaking" ? (
            <ellipse cx="100" cy="132" rx={6 + lv * 2} ry={mouthRy} stroke="none" />
          ) : state === "happy" || state === "idle" ? (
            <path d="M93 130 Q100 136 107 130" fill="none" strokeWidth="3" strokeLinecap="round" />
          ) : null}
        </g>
      </g>
    </svg>
  );
}
