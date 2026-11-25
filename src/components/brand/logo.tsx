import Link from "next/link";
import { cn } from "@/lib/utils";

/** Brand mark: a copper tile holding a white phone wrapped in a dark
 *  renewal arrow. Filled shapes, not strokes, so it stays legible at
 *  header size. The gradient id is namespaced per variant so two marks
 *  on one page (header + footer) don't collide. */
export function Mark({
  className,
  id = "upd-mark",
}: {
  className?: string;
  id?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden
      className={cn("size-9", className)}
    >
      <defs>
        <linearGradient
          id={id}
          x1="0"
          y1="0"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#E9A06B" />
          <stop offset="1" stopColor="#9A5526" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10.5" fill={`url(#${id})`} />
      <path
        d="M29 18 A11 11 0 1 1 25.78 10.22"
        stroke="#2A1507"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M25 6.9 L30.2 7.7 L27.3 12.1 Z" fill="#2A1507" />
      <rect x="13.6" y="10.4" width="8.8" height="15.2" rx="2.4" fill="#fff" />
      <rect x="16.4" y="12" width="3.2" height="1.1" rx="0.55" fill="#D98A52" />
    </svg>
  );
}

/** Compact mark-only lockup for tight spots (kept for existing callers). */
export function Monogram({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-grid size-9 place-items-center text-foreground",
        className,
      )}
      aria-hidden
    >
      <Mark id="upd-mark-mono" className="size-8" />
    </span>
  );
}

/** `inverse` is for dark panels (`.readout`): light wordmark instead of ink. */
export function Logo({
  className,
  withMonogram = true,
  inverse = false,
}: {
  className?: string;
  withMonogram?: boolean;
  inverse?: boolean;
}) {
  const ink = inverse ? "text-[var(--readout-fg)]" : "text-foreground";
  return (
    <Link
      href="/"
      className={cn(
        "focus-ring flex items-center gap-2.5 rounded-md",
        ink,
        className,
      )}
      aria-label="UsedPhoneDeals home"
    >
      {withMonogram && <Mark id="upd-mark-logo" className="size-8 shrink-0" />}
      <span className={cn("font-display text-base font-bold leading-none tracking-tight sm:text-lg", ink)}>
        UsedPhoneDeals<span className="text-copper-bright">.</span>
      </span>
    </Link>
  );
}
