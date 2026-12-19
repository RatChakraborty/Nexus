"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./PortraitIntro.module.css";

export const INTRO_SENTENCE = "Hi, I'm Ratul, an AI researcher/engineer and co-founder of Perimeter.";
const SEEN_KEY = "nexus-intro-seen";
const PORTRAIT = "/portrait/ratul-dither.png";
const SIZE = 240; // the portrait's width and height in pixels
const PRINT_MS = 2200;
const TYPE_DELAY_MS = 1100;
const TYPE_STEP_MS = 42;

// Runs before the first paint of a full page load of the home page.
// - First home-page load of a visit: the portrait screen shows; with motion allowed, the portrait prints in and the
//   sentence types out, so their finished copies start hidden.
// - Any later load (a reload, or a new load within the visit): the page opens on the description below the portrait.
//   The portrait screen stays hidden until the page has been scrolled past it, so it never flashes.
const PLAY_SCRIPT = `try{var d=document,m=matchMedia("(prefers-reduced-motion: reduce)").matches,add=function(id,css){var s=d.createElement("style");s.id=id;s.textContent=css;d.head.appendChild(s)};if(!m)add("intro-avatar-hide","[data-intro-avatar]{opacity:0}");if(!sessionStorage.getItem("${SEEN_KEY}")){window.__introFirst=true;if(!m&&scrollY<40){add("intro-play","#intro-stage [data-final]{visibility:hidden}");window.__introPlay=true}}else if(!location.hash){add("intro-return","#intro-stage{visibility:hidden}");var go=function(){var h=d.getElementById("hero-title");h&&h.closest("section").scrollIntoView({block:"start"});var r=d.getElementById("intro-return");r&&r.remove()};d.addEventListener("DOMContentLoaded",go);setTimeout(go,2500)}}catch(e){}`;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 2.2;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * The first screen of the home page: the dithered portrait and one sentence. Scrolling down sweeps the portrait
 * along a curve into its place beside the name in the header while the page rises; scrolling back up brings it out
 * again. On the first view of a visit the portrait prints in and the sentence types out.
 */
export function PortraitIntro() {
  const stage = useRef<HTMLElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const toPage = useRef<(() => void) | null>(null);
  const [typed, setTyped] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  // Arriving at the home page any time but the start of a visit opens on the description, not the portrait.
  useLayoutEffect(() => {
    const w = window as { __introFirst?: boolean };
    const first = w.__introFirst;
    w.__introFirst = false;
    if (first || location.hash) return;
    const toDescription = () => {
      document.getElementById("hero-title")?.closest("section")?.scrollIntoView({ block: "start", behavior: "instant" });
      document.getElementById("intro-return")?.remove();
    };
    toDescription();
    // The router may scroll to the top after this runs; correct it before the next frame is painted.
    const id = requestAnimationFrame(toDescription);
    return () => cancelAnimationFrame(id);
  }, []);

  // First view: print the portrait, then type the sentence.
  useEffect(() => {
    const w = window as { __introPlay?: boolean };
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {}
    if (!w.__introPlay) {
      const id = requestAnimationFrame(() => setReady(true));
      return () => cancelAnimationFrame(id);
    }
    w.__introPlay = false;
    const timers: number[] = [];
    let frame = 0;
    const finish = () => {
      document.getElementById("intro-play")?.remove();
      setTyped(null);
      setReady(true);
    };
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
        const k = Math.min(1, (now - start) / PRINT_MS);
        for (let i = 0; i < when.length; i++) out.data.set(when[i] <= k && src[i * 4] < 128 ? [34, 35, 32, 255] : [0, 0, 0, 0], i * 4);
        g.putImageData(out, 0, 0);
        if (k < 1) frame = requestAnimationFrame(paint);
      };
      frame = requestAnimationFrame(paint);
    };
    timers.push(
      window.setTimeout(() => {
        let n = 0;
        const tick = () => {
          n++;
          setTyped(n);
          if (n < INTRO_SENTENCE.length) timers.push(window.setTimeout(tick, TYPE_STEP_MS));
          else timers.push(window.setTimeout(finish, 400));
        };
        tick();
      }, TYPE_DELAY_MS),
    );
    // Scrolling away early skips straight to the finished state.
    const skip = () => {
      if (window.scrollY > 10) {
        timers.forEach(clearTimeout);
        cancelAnimationFrame(frame);
        finish();
      }
    };
    window.addEventListener("scroll", skip, { passive: true });
    return () => {
      timers.forEach(clearTimeout);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", skip);
      document.getElementById("intro-play")?.remove();
    };
  }, []);

  // Scroll: sweep the portrait into the header and back.
  useEffect(() => {
    const el = stage.current;
    const f = face.current;
    const avatar = document.querySelector<HTMLElement>("[data-intro-avatar]");
    if (!el || !f || !avatar || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    avatar.style.opacity = "0";
    document.getElementById("intro-avatar-hide")?.remove();
    const update = () => {
      raf = 0;
      const distance = el.offsetHeight * 0.85;
      const p = clamp(window.scrollY / distance);
      // Where the portrait would sit without any transform, and where the header avatar is.
      f.style.transform = "";
      const r0 = f.getBoundingClientRect();
      const r1 = avatar.getBoundingClientRect();
      const s = 1 + (r1.width / r0.width - 1) * easeInOut(p);
      // The portrait's place on screen before any scrolling; the page has since moved it up by scrollY.
      const startTop = r0.top + window.scrollY;
      // Different easing on each axis bends the path into a swoop: sideways first, then up into the header.
      const x = (r1.left - r0.left) * easeOut(p);
      const y = startTop + (r1.top - startTop) * easeIn(p) - r0.top;
      f.style.transform = p > 0 ? `translate(${x}px, ${y}px) scale(${s})` : "";
      f.style.borderRadius = `${50 * easeInOut(clamp(p * 1.4))}%`;
      f.style.visibility = p >= 1 ? "hidden" : "";
      avatar.style.opacity = p >= 1 ? "1" : "0";
      el.style.setProperty("--intro-p", String(p));
    };
    // When scrolling stops part-way through the sweep, glide on to the end it was heading for.
    let settle = 0;
    let lastY = window.scrollY;
    let heading = 1;
    const glide = () => {
      const hero = document.getElementById("hero-title")?.closest("section");
      if (!hero) return;
      // Where the page rests once the description is at the top (the root's scroll padding keeps it below the header).
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const rest = hero.getBoundingClientRect().top + window.scrollY - pad;
      const y = window.scrollY;
      if (y <= 2 || y >= rest - 2) return;
      // A small scroll is enough to commit: a little way down goes to the page, a little way up brings the portrait back.
      const down = heading > 0 ? y > 24 : y > rest - 24;
      if (down) hero.scrollIntoView({ block: "start", behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const onScroll = () => {
      const y = window.scrollY;
      if (y !== lastY) heading = y > lastY ? 1 : -1;
      lastY = y;
      clearTimeout(settle);
      settle = window.setTimeout(glide, 160);
      if (!raf) raf = requestAnimationFrame(update);
    };
    // Going down is one step, not a free scroll: any downward wheel, swipe or key press while the portrait is showing
    // plays the whole sweep at a fixed pace and stops exactly on the description, whatever the size of the gesture.
    // A trackpad keeps sending wheel events after the fingers lift, so those are absorbed until the wheel goes quiet.
    let gliding = 0;
    let quietUntil = 0;
    let touchY = 0;
    const restY = () => {
      const hero = document.getElementById("hero-title")?.closest("section");
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      return hero ? hero.getBoundingClientRect().top + window.scrollY - pad : 0;
    };
    const inIntro = () => window.scrollY < restY() - 2;
    const stopGlide = () => {
      cancelAnimationFrame(gliding);
      gliding = 0;
    };
    const glideDown = () => {
      if (gliding) return;
      const from = window.scrollY;
      const to = restY();
      const start = performance.now();
      const duration = 650 + 450 * clamp((to - from) / (el.offsetHeight || 1));
      let last = from;
      const step = (now: number) => {
        // Something else moved the page (a link, the scrollbar): let it.
        if (Math.abs(window.scrollY - last) > 2) return stopGlide();
        const k = clamp((now - start) / duration);
        window.scrollTo({ top: from + (to - from) * easeInOut(k), behavior: "instant" });
        last = window.scrollY;
        if (k < 1) gliding = requestAnimationFrame(step);
        else {
          gliding = 0;
          quietUntil = performance.now() + 250;
        }
      };
      gliding = requestAnimationFrame(step);
    };
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch zoom
      if (e.deltaY < 0) {
        // Up stays a free scroll, and takes over from a glide.
        stopGlide();
        quietUntil = 0;
        return;
      }
      if (e.deltaY === 0) return;
      const now = performance.now();
      if (gliding || now < quietUntil) {
        e.preventDefault();
        if (!gliding) quietUntil = now + 250;
        return;
      }
      if (!inIntro()) return;
      e.preventDefault();
      glideDown();
    };
    const onTouchStart = (e: TouchEvent) => {
      touchY = e.touches[0]?.clientY ?? 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      const dy = touchY - (e.touches[0]?.clientY ?? touchY);
      if (gliding) {
        if (dy > 0) e.preventDefault();
        else stopGlide();
        return;
      }
      if (dy > 6 && inIntro()) {
        e.preventDefault();
        glideDown();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable]")) return;
      const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && !t?.closest("button, a"));
      if (!down || !inIntro()) return;
      e.preventDefault();
      glideDown();
    };
    toPage.current = glideDown;
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      stopGlide();
      clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
      avatar.style.opacity = "";
      toPage.current = null;
    };
  }, []);

  const goToPage = () =>
    toPage.current
      ? toPage.current()
      : document.getElementById("hero-title")?.closest("section")?.scrollIntoView({ behavior: "smooth" });

  return (
    <section id="intro-stage" ref={stage} className={styles.stage} aria-label="Introduction" data-ready={ready || undefined}>
      <script dangerouslySetInnerHTML={{ __html: PLAY_SCRIPT }} />
      <div ref={face} className={styles.face}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a 5 KB 1-bit image that must stay crisp, not resampled */}
        <img src={PORTRAIT} alt="Portrait of Ratul" width={SIZE} height={SIZE} className={styles.portrait} data-final />
        {!ready ? <canvas ref={canvas} width={SIZE} height={SIZE} className={styles.portrait} aria-hidden /> : null}
      </div>
      <p className={styles.sentence}>
        <span data-final>{INTRO_SENTENCE}</span>
        {typed !== null ? (
          <span className={styles.typed} aria-hidden>
            {INTRO_SENTENCE.slice(0, typed)}
            <span className={styles.cursor} />
          </span>
        ) : null}
      </p>
      <button type="button" className={styles.next} onClick={goToPage}>
        <span>Scroll</span>
        <span aria-hidden className={styles.arrow}>↓</span>
      </button>
    </section>
  );
}
