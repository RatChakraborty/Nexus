"use client";

import { useLayoutEffect, useRef, useState } from "react";
import styles from "./PortraitIntro.module.css";

export const INTRO_SENTENCE = "Hi, I'm Ratul, an AI researcher/engineer and co-founder of Perimeter.";
const SEEN_KEY = "nexus-intro-seen";
const PORTRAIT = "/portrait/ratul-dither.png";
const SIZE = 240; // the portrait's width and height in pixels
/** Set once the intro has played or been skipped, so returning to the home page within the visit never replays it. */
let settled = false;

// Runs before the page paints: visitors who have seen the intro this visit, or who ask for less motion, never see it.
const SKIP_SCRIPT = `try{if(sessionStorage.getItem("${SEEN_KEY}")||matchMedia("(prefers-reduced-motion: reduce)").matches){var s=document.createElement("style");s.textContent="#portrait-intro{display:none}";document.head.appendChild(s);window.__skipIntro=true}}catch(e){}`;

/**
 * The first thing on the home page: the dithered portrait prints in, one sentence types out, then the portrait
 * flies to its place beside the name in the header and the page appears. The page itself is in the HTML underneath,
 * so search engines, screen readers and visitors without JavaScript get it straight away.
 */
export function PortraitIntro() {
  const overlay = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [typed, setTyped] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // A layout effect, so a replay never flashes on screen before it is hidden.
  useLayoutEffect(() => {
    if (!overlay.current) return;
    let seen = settled || Boolean((window as { __skipIntro?: boolean }).__skipIntro);
    try {
      seen ||= Boolean(sessionStorage.getItem(SEEN_KEY)) || matchMedia("(prefers-reduced-motion: reduce)").matches;
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    settled = true;
    if (seen) {
      overlay.current.style.display = "none";
      return;
    }
    const timers: number[] = [];
    let frame = 0;
    let done = false;
    const avatar = document.querySelector<HTMLElement>("[data-intro-avatar]");
    if (avatar) avatar.style.visibility = "hidden";

    // 1. The portrait prints in: each dot appears at a random moment, a little later lower down.
    const img = new Image();
    img.src = PORTRAIT;
    img.onload = () => {
      const g = canvas.current?.getContext("2d");
      if (!g) return;
      const scratch = document.createElement("canvas");
      scratch.width = scratch.height = SIZE;
      const sg = scratch.getContext("2d")!;
      sg.drawImage(img, 0, 0);
      const src = sg.getImageData(0, 0, SIZE, SIZE).data;
      const out = g.createImageData(SIZE, SIZE);
      const when = new Float32Array(SIZE * SIZE);
      for (let i = 0; i < when.length; i++) when[i] = Math.random() * 0.55 + (Math.floor(i / SIZE) / SIZE) * 0.45;
      const start = performance.now();
      const paint = (now: number) => {
        const k = Math.min(1, (now - start) / 1100);
        for (let i = 0; i < when.length; i++) {
          const ink = when[i] <= k && src[i * 4] < 128;
          out.data.set(ink ? [34, 35, 32, 255] : [244, 241, 233, 255], i * 4);
        }
        g.putImageData(out, 0, 0);
        if (k < 1) frame = requestAnimationFrame(paint);
      };
      frame = requestAnimationFrame(paint);
    };

    // 2. The sentence types out.
    timers.push(
      window.setTimeout(() => {
        let n = 0;
        const tick = () => {
          n++;
          setTyped(n);
          if (n < INTRO_SENTENCE.length) timers.push(window.setTimeout(tick, 26));
        };
        tick();
      }, 900),
    );

    // 3. The portrait flies to the header and the page appears.
    const reveal = () => {
      if (done || !face.current) return;
      done = true;
      const from = face.current.getBoundingClientRect();
      const to = avatar?.getBoundingClientRect();
      setLeaving(true);
      document.body.dataset.introReveal = "";
      if (to && to.width) {
        face.current.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
      } else {
        face.current.style.opacity = "0";
      }
      timers.push(
        window.setTimeout(() => {
          if (avatar) avatar.style.visibility = "";
          if (overlay.current) overlay.current.style.display = "none";
          delete document.body.dataset.introReveal;
        }, 1000),
      );
    };
    timers.push(window.setTimeout(reveal, 3800));
    const events = ["wheel", "keydown", "pointerdown", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, reveal, { once: true, passive: true }));
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      events.forEach((e) => window.removeEventListener(e, reveal));
      if (avatar) avatar.style.visibility = "";
    };
  }, []);

  const shown = INTRO_SENTENCE.slice(0, typed);
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SKIP_SCRIPT }} />
      <noscript>
        <style>{"#portrait-intro{display:none}"}</style>
      </noscript>
      <div id="portrait-intro" ref={overlay} className={styles.overlay} data-leaving={leaving || undefined} aria-hidden="true">
        <div className={styles.wrap}>
          <div ref={face} className={styles.face}>
            <canvas ref={canvas} width={SIZE} height={SIZE} className={styles.canvas} />
          </div>
          <p className={styles.sentence}>
            {shown}
            {typed < INTRO_SENTENCE.length ? <span className={styles.cursor} /> : null}
          </p>
        </div>
        <button type="button" className={styles.skip} tabIndex={-1}>
          Skip intro
        </button>
      </div>
    </>
  );
}
