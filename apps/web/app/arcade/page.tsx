import type { Metadata } from "next";
import { ArcadeGame } from "@/components/arcade/ArcadeGame";
import own from "@/components/arcade/Arcade.module.css";
import styles from "../page.module.css";

export const metadata: Metadata = {
  title: "Arcade",
  description: "Play EXODUS, a 2.5D fighting game by Ratul Chakraborty, in your browser.",
  alternates: { canonical: "/arcade" },
};

const KEYS = [
  ["A / D", "Move"],
  ["J", "Light attack"],
  ["K", "Heavy attack"],
  ["S", "Block"],
];

export default function ArcadePage() {
  return (
    <div className="page">
      <header className={styles.head}>
        <p className="eyebrow">Arcade</p>
        <h1>
          Play <em>EXODUS</em>
        </h1>
        <p className="lede">You are a robot fighting your way out of a hostile spacecraft, against three enemies on the way out.</p>
      </header>

      <ArcadeGame src="/arcade/exodus/index.html" title="EXODUS" />

      <section className={own.details} aria-labelledby="arcade-controls">
        <h2 id="arcade-controls">CONTROLS</h2>
        <ul className={own.keys}>
          {KEYS.map(([k, what]) => (
            <li key={k} style={{ display: "contents" }}>
              <kbd>{k}</kbd>
              <span>{what}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={own.details} aria-labelledby="arcade-about">
        <h2 id="arcade-about">ABOUT</h2>
        <div>
          <p>
            Each level is a different opponent. The Sentinel chooses its moves with a Markov chain, the Overseer uses an adaptive
            Markov chain, and the Scout is deterministic: it always reacts the same way to a given situation. You and every enemy
            share the same moves: fast light attacks, heavier attacks with more reach and a longer windup, blocking and movement.
          </p>
          <p>
            The game logic is Python. On this site it runs in your browser through Pyodide, so nothing is sent to a server; three.js
            draws the 3D scene.{" "}
            <a href="https://github.com/RatChakraborty/exodusGame">Source on GitHub</a>.
          </p>
        </div>
      </section>

      <section className={own.details} aria-labelledby="arcade-credits">
        <h2 id="arcade-credits">CREDITS</h2>
        <div>
          <p>
            3D models and textures: Quaternius&rsquo;s Modular Sci-Fi MegaKit and Sci-Fi Essentials Kit (CC0). Player character:
            RobotExpressive by Tomás Laulhé, modified by Don McCurdy, from the three.js examples (CC0). Fonts: Orbitron and Rajdhani
            (SIL Open Font License). Runtime: three.js (MIT) and Pyodide (MPL-2.0).
          </p>
        </div>
      </section>
    </div>
  );
}
