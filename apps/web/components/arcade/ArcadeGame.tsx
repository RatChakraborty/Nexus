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
          <button type="button" className="btn btn-primary" onClick={() => setPlaying(true)}>
            Play {title}
          </button>
          <p className={styles.coverNote}>About 55 MB, downloaded when you press Play. Needs a keyboard.</p>
        </div>
      )}
    </div>
  );
}
