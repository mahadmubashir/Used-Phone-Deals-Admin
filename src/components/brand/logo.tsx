import Link from "next/link";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The brand mark, matching the storefront: copper-gradient squircle tile, a
 * white handset and the espresso renewal arrow orbiting it. Filled shapes, not
 * strokes, so it stays legible at favicon sizes. The gradient id defaults to a
 * React-generated one so two marks on one page never collide; callers may
 * still pin their own.
 */
export function Mark({ className, id }: { className?: string; id?: string }) {
  const generated = React.useId();
  const gradientId = id ?? generated;
  return (
    <svg
      viewBox="0 0 36 36"
      className={cn("size-9", className)}
      aria-hidden
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E9A06B" />
          <stop offset="1" stopColor="#9A5526" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10.5" fill={`url(#${gradientId})`} />
      <path
        d="M29 18 A11 11 0 1 1 25.78 10.22"
        fill="none"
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

/** Kept for compatibility: the old text monogram is now the brand mark. */
export function Monogram({ className }: { className?: string }) {
  return <Mark className={className} />;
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
      className={cn("focus-ring flex items-center gap-2.5 rounded-md", ink, className)}
      aria-label="UsedPhoneDeals home"
    >
      {withMonogram && <Mark className="size-8 shrink-0" />}
      <span className={cn("font-display text-base font-bold leading-none sm:text-lg", ink)}>
        UsedPhoneDeals<span className="text-primary">.</span>
      </span>
    </Link>
  );
}
