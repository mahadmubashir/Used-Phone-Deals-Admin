"use client";

import * as React from "react";
import { Loader2, Landmark, CheckCircle2, AlertTriangle, Clock, ExternalLink } from "lucide-react";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/fulfilment-api";
import type { PayoutSetup } from "@/lib/api/fulfilment-api";
import type { useActingSupplier } from "@/components/admin/acting-supplier";

/**
 * "Get paid": the supplier's payout setup with Stripe.
 *
 * Stripe checks the supplier's identity and bank account on its own pages; we
 * only send them there and show the result. The status is read from Stripe
 * every time this loads, so coming back from Stripe shows where things stand.
 *
 * Only the supplier can complete the checks. An administrator looking at a
 * supplier sees the status but no button; the platform's own selling account
 * needs no setup at all, so nothing is shown for it.
 */
export function PayoutSetupCard({ acting }: { acting: ReturnType<typeof useActingSupplier> }) {
  const [setup, setSetup] = React.useState<PayoutSetup | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [opening, setOpening] = React.useState(false);

  const hidden = acting.blocked || !acting.ready || acting.isOwnStock;

  React.useEffect(() => {
    if (hidden) return;
    let active = true;
    api
      .payoutSetup(acting.supplierId)
      .then((s) => active && setSetup(s))
      .catch((err) => active && setError(err instanceof ApiError ? err.message : "Could not load payout setup."));
    return () => {
      active = false;
    };
  }, [hidden, acting.supplierId]);

  async function openStripe() {
    setOpening(true);
    setError(null);
    try {
      // Leaves the portal for Stripe; Stripe sends them back to this page.
      window.location.assign(await api.payoutOnboardingLink());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not open Stripe. Try again in a moment.");
      setOpening(false);
    }
  }

  if (hidden) return null;

  const view = setup ? describe(setup, acting.isAdmin) : null;

  return (
    <section className="flex flex-col gap-3 rounded-panel border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          {view ? <view.Icon className="size-5" /> : <Landmark className="size-5" />}
        </span>
        <div>
          <h2 className="font-display text-base font-bold">{view?.title ?? "Payouts"}</h2>
          <p className="mt-0.5 max-w-xl text-sm text-fg-muted">
            {view?.body ?? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="size-3.5 animate-spin" /> Checking with Stripe…
              </span>
            )}
          </p>
          {error && <p role="alert" className="mt-2 text-sm font-medium text-destructive">{error}</p>}
        </div>
      </div>

      {view?.action && (
        <button
          type="button"
          onClick={openStripe}
          disabled={opening}
          className="focus-ring inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
        >
          {opening ? <Loader2 className="size-4 animate-spin" /> : <ExternalLink className="size-4" />}
          {view.action}
        </button>
      )}
    </section>
  );
}

function describe(s: PayoutSetup, isAdmin: boolean) {
  const who = isAdmin ? "This supplier" : "You";
  if (s.status === "VERIFIED") {
    return {
      Icon: CheckCircle2,
      title: "Payouts are set up",
      body: `Stripe has verified ${isAdmin ? "this supplier's" : "your"} details. Earnings are paid to the bank account held with Stripe once each return window closes.`,
      action: null,
    };
  }
  if (s.status === "REJECTED") {
    return {
      Icon: AlertTriangle,
      title: "Stripe could not verify this account",
      body: "Payouts can't be made to this account. Please contact us so we can help sort it out.",
      action: null,
    };
  }
  if (!s.connected) {
    return {
      Icon: Landmark,
      title: "Set up payouts",
      body: `${who} need${isAdmin ? "s" : ""} to confirm identity and bank details with Stripe, our payment provider, before any earnings can be paid out. It takes about five minutes.`,
      action: isAdmin ? null : "Set up payouts with Stripe",
    };
  }
  if (s.actionRequired) {
    return {
      Icon: AlertTriangle,
      title: "Stripe needs more information",
      body: `Payout setup isn't finished. ${isAdmin ? "The supplier needs" : "You need"} to give Stripe a few more details before earnings can be paid out.`,
      action: isAdmin ? null : "Continue with Stripe",
    };
  }
  return {
    Icon: Clock,
    title: "Stripe is checking the details",
    body: "Everything has been sent. Stripe usually finishes checking within a day or two; this page updates on its own.",
    action: null,
  };
}
