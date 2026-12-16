"use client";

import { useEffect } from "react";
import { DEVICE_MODEL } from "@/lib/assistant/device/config";
import { deviceOptedIn, disableDevice, enableDevice } from "@/lib/assistant/device";
import { useNexus } from "@/lib/store";
import styles from "./Companion.module.css";

/** Opt-in switch for the small model that answers inside the visitor's browser. */
export function DeviceModelControl() {
  const device = useNexus((s) => s.device);
  const progress = useNexus((s) => s.deviceProgress);
  const backend = useNexus((s) => s.deviceBackend);

  useEffect(() => {
    // A visitor who turned it on before gets it back (from the browser cache) when they open NEXUS.
    if (deviceOptedIn() && useNexus.getState().device === "off") enableDevice();
  }, []);

  const [lo, hi] = [DEVICE_MODEL.sizeMb.webgpu, DEVICE_MODEL.sizeMb.wasm].map((mb) => Math.round(mb / 10) * 10);
  const size = lo === hi ? `about ${lo} MB` : `${lo}–${hi} MB`;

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
