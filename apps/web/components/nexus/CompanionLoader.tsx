"use client";

import dynamic from "next/dynamic";

// The companion (avatar, voice, assistant) is browser-only and never blocks content rendering.
export const CompanionLoader = dynamic(() => import("./Companion").then((m) => m.Companion), { ssr: false });
