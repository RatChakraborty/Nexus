"use client";

import { greet } from "@/lib/assistant/client";

export function TalkButton({ name, className = "btn btn-primary", children }: { name: string; className?: string; children?: React.ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => greet(name)}>
      {children ?? (
        <>
          <span aria-hidden>●</span> Talk to NEXUS
        </>
      )}
    </button>
  );
}
