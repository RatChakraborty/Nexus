"use client";

import { useRef, useState } from "react";
import styles from "./Arcade.module.css";

/** The game loads only when the visitor presses Play: about 55 MB of models, textures and the Python runtime. */
export function ArcadeGame({ src, title }: { src: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  const focusGame = () => frame.current?.contentWindow?.focus();

  return (
    <div className={styles.stage}>
      {playing ? (
        <>
          <iframe
            ref={frame}
            className={styles.frame}
            src={src}
            title={title}
            allow="fullscreen"
            onLoad={focusGame}
          />
          <div className={styles.frameBar}>
            <span>Click the game first so it gets your key presses.</span>
            <button type="button" className="btn btn-quiet" onClick={() => void frame.current?.requestFullscreen?.()}>
              Full screen
            </button>
          </div>
        </>
      ) : (
        <div className={styles.cover}>
          <p className={styles.coverTitle}>{title}</p>
          {/* Phones and tablets without a keyboard get told up front; the game can still be loaded there. */}
          <p className={`${styles.coverNote} ${styles.touchOnly}`}>
            {title} is played with a keyboard. Open this page on a computer to play.
          </p>
          <button type="button" className={`btn btn-primary ${styles.play}`} onClick={() => setPlaying(true)}>
            <span className={styles.keyboardOnly}>Play {title}</span>
            <span className={styles.touchOnly}>Load it anyway</span>
          </button>
          <p className={styles.coverNote}>
            About 55 MB, downloaded only when you start it.<span className={styles.keyboardOnly}> Needs a keyboard.</span>
          </p>
        </div>
      )}
    </div>
  );
}
