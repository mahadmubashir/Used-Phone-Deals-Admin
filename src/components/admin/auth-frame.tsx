import * as React from "react";
import { Logo } from "@/components/brand/logo";

/**
 * The frame around sign-in and the other signed-out pages (password reset,
 * email confirmation, supplier application): brand panel on the left on large
 * screens, the form on the right. `wide` drops the panel for long forms.
 */
export function AuthFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  if (wide) {
    return (
      <div className="min-h-dvh bg-background px-4 py-10">
        <div className="mx-auto w-full max-w-2xl">
          <Logo className="mb-8 w-fit" />
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="readout grid-field relative hidden overflow-hidden p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 top-0 size-80 rounded-full bg-primary/25 blur-3xl" aria-hidden />
        <Logo inverse className="relative w-fit" />
        <div className="relative">
          <h2 className="max-w-sm font-display text-3xl font-bold leading-tight">
            Supplier, service and platform administration.
          </h2>
          <p className="mt-4 max-w-sm text-sm opacity-80">
            Suppliers sign in here too. Suppliers and customer service staff confirm
            every sign-in with a code we email them.
          </p>
        </div>
        <p className="micro-label relative">Staff and supplier access only</p>
      </div>

      <div className="flex items-center justify-center bg-background px-6 py-10">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}

/** Shared styles for the signed-out forms. */
export const authStyles = {
  field:
    "h-11 w-full rounded-lg border border-border bg-surface px-3.5 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30 sm:text-sm",
  label: "text-xs font-semibold text-fg-muted",
  button:
    "focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-50",
  error:
    "rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive",
  notice: "rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success",
  link: "font-semibold text-primary hover:underline",
};
