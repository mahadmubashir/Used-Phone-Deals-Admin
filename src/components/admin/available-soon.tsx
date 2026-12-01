"use client";

import { Hourglass } from "lucide-react";

/**
 * What a finished screen shows while the service behind it is not live yet.
 *
 * Shown by routes whose section sits in COMING_SOON_SECTIONS (src/lib/launch.ts).
 * The screen's real code stays in the repo untouched; this is a notice, not a
 * replacement.
 */
export function AvailableSoon({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mx-auto max-w-md rounded-card border border-border bg-card p-8 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-primary/10 text-primary">
        <Hourglass className="size-5" />
      </span>
      <h1 className="mt-3 font-display text-lg font-bold tracking-tight">
        {title} — available soon
      </h1>
      <p className="mt-1.5 text-sm text-fg-muted">
        {description ??
          "This part of the portal arrives with a later release of the platform. Your account is fine — the screen appears here the day the service behind it goes live."}
      </p>
    </div>
  );
}
