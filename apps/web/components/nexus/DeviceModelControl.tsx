"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEVICE_MODEL } from "@/lib/assistant/device/config";
import { deviceOptedIn, disableDevice, enableDevice } from "@/lib/assistant/device";
import { useNexus } from "@/lib/store";
import styles from "./Companion.module.css";

const NUDGE_KEY = "nexus.device-nudge-dismissed";

/** "about 240 MB" (or a range when the WebGPU and WebAssembly builds differ). */
export function deviceModelSize(): string {
  const [lo, hi] = [DEVICE_MODEL.sizeMb.webgpu, DEVICE_MODEL.sizeMb.wasm].map((mb) => Math.round(mb / 10) * 10);
  return lo === hi ? `about ${lo} MB` : `${lo}\u2013${hi} MB`;
}

/** A one-line invitation in the conversation, until the visitor turns the model on or says not now. */
const nudgeListeners = new Set<() => void>();
let nudgeHiddenThisVisit = false;
function subscribeNudge(fn: () => void) {
  nudgeListeners.add(fn);
  return () => nudgeListeners.delete(fn);
}
function nudgeDismissed(): boolean {
  if (nudgeHiddenThisVisit) return true;
  try {
    return window.localStorage.getItem(NUDGE_KEY) === "1" || deviceOptedIn();
  } catch {
    return false;
  }
}

export function DeviceNudge() {
  const device = useNexus((s) => s.device);
  // Hidden on the server and until the browser says otherwise, so it never flashes.
  const dismissed = useSyncExternalStore(subscribeNudge, nudgeDismissed, () => true);
  if (dismissed || device !== "off") return null;
  const notNow = () => {
    nudgeHiddenThisVisit = true;
    try {
      window.localStorage.setItem(NUDGE_KEY, "1");
    } catch {
      /* storage can be unavailable; it stays hidden for this visit */
    }
    nudgeListeners.forEach((fn) => fn());
  };
  return (
    <p className={styles.nudge}>
      <span>
        Let NEXUS write its own answers with a small AI model that runs in your browser ({deviceModelSize()}, downloaded once).
      </span>
      <span className={styles.nudgeActions}>
        <button type="button" className={styles.nudgeOn} onClick={enableDevice}>
          Turn it on
        </button>
        <button type="button" className={styles.linkBtn} onClick={notNow}>
          Not now
        </button>
      </span>
    </p>
  );
}

/** Opt-in switch for the small model that answers inside the visitor's browser. */
export function DeviceModelControl() {
  const device = useNexus((s) => s.device);
  const progress = useNexus((s) => s.deviceProgress);
  const backend = useNexus((s) => s.deviceBackend);

  useEffect(() => {
    // A visitor who turned it on before gets it back (from the browser cache) when they open NEXUS.
    if (deviceOptedIn() && useNexus.getState().device === "off") enableDevice();
  }, []);

  const size = deviceModelSize();

  return (
    <div className={styles.device} data-state={device}>
      {device === "off" ? (
        <>
          <span>
            Try a small AI model that runs on your device ({size}, downloaded once). Your questions stay in your browser.
          </span>
          <button type="button" className={styles.linkBtn} onClick={enableDevice} aria-label="Turn on the on-device model">
            Turn on
          </button>
        </>
      ) : device === "loading" ? (
        <>
          <span id="device-progress-label">Loading the on-device model… {progress}%</span>
          <progress max={100} value={progress} aria-labelledby="device-progress-label" />
          <button type="button" className={styles.linkBtn} onClick={disableDevice}>
            Cancel
          </button>
        </>
      ) : device === "ready" ? (
        <>
          <span>
            On-device model on ({DEVICE_MODEL.label}, {backend === "webgpu" ? "WebGPU" : "WebAssembly"}). Answers are written in your browser from the site&rsquo;s content.
          </span>
          <button type="button" className={styles.linkBtn} onClick={disableDevice}>
            Turn off
          </button>
        </>
      ) : device === "unsupported" ? (
        <span>This device doesn&rsquo;t have enough memory for the on-device model. NEXUS still answers from the site index.</span>
      ) : (
        <>
          <span>The on-device model couldn&rsquo;t start. NEXUS still answers from the site index.</span>
          <button type="button" className={styles.linkBtn} onClick={() => (disableDevice(), enableDevice())}>
            Try again
          </button>
        </>
      )}
    </div>
  );
}
