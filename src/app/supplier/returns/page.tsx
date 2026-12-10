"use client";

import * as React from "react";
import { Loader2, PackageOpen, Clock, AlertTriangle, RotateCcw, Truck } from "lucide-react";
import { ConditionBadge, StatusBadge } from "@/shared/components/badges";
import { formatPrice, formatDateTime } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import { ActingForBar, useActingSupplier } from "@/components/admin/acting-supplier";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/supplier-returns-api";
import type { CaseActionStatus, SupplierReturnAction } from "@/lib/api/supplier-returns-api";

/**
 * Returns coming back to the supplier.
 *
 * Customer service approves a return and sends the buyer a prepaid label;
 * once it is on its way, the return lands here with a two-business-day
 * clock. The supplier confirms they have it and either refunds the buyer
 * (the money goes back through Stripe immediately) or arranges a
 * replacement. Missing the deadline refunds the buyer automatically and is
 * flagged to the platform. The buyer is never named: the platform handles
 * them.
 */

const TABS: { key: CaseActionStatus | "ALL"; label: string }[] = [
  { key: "ACTION_REQUIRED", label: "To handle" },
  { key: "RESOLVED", label: "Handled" },
  { key: "EXPIRED", label: "Missed" },
  { key: "ALL", label: "All" },
];

const TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  ACTION_REQUIRED: "warning",
  RESPONDED: "info",
  RESOLVED: "success",
  EXPIRED: "danger",
};

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/_/g, " ");

export default function SupplierReturnsPage() {
  const acting = useActingSupplier();
  const [tab, setTab] = React.useState<CaseActionStatus | "ALL">("ACTION_REQUIRED");
  const [actions, setActions] = React.useState<SupplierReturnAction[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    if (acting.blocked) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.listReturnActions({
        status: tab === "ALL" ? undefined : tab,
        supplierId: acting.supplierId,
      });
      setActions(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load returns.");
    } finally {
      setLoading(false);
    }
  }, [tab, acting.supplierId, acting.blocked]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function handle(action: SupplierReturnAction, resolution: "REFUND" | "REPLACEMENT", notes: string) {
    const amount = action.return ? formatPrice(action.return.refundPence) : "";
    const question =
      resolution === "REFUND"
        ? `Confirm you have received the return for ${action.subOrderReference} and refund the buyer ${amount}? The refund goes out immediately and cannot be undone.`
        : `Confirm you have received the return for ${action.subOrderReference} and will send a replacement?`;
    if (!window.confirm(question)) return;
    setError(null);
    setNotice(null);
    try {
      await api.confirmReturn(action.id, { resolution, notes: notes.trim() || undefined }, acting.supplierId);
      setNotice(
        resolution === "REFUND"
          ? `Refunded ${amount} for ${action.subOrderReference}.`
          : `Replacement recorded for ${action.subOrderReference}.`,
      );
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not go through. Try again.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHead
        title="Returns"
        description="Returns on their way back to you. Confirm receipt and refund or replace within 2 business days."
      />

      <ActingForBar acting={acting} id="acting-for" />

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-current={active ? "true" : undefined}
              className={
                "focus-ring inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors " +
                (active ? "bg-primary text-primary-foreground" : "border border-border text-fg-muted hover:bg-surface-inset")
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success">
          {notice}
        </p>
      )}

      {acting.blocked ? (
        <p className="rounded-panel border border-border bg-card px-5 py-10 text-center text-sm text-fg-muted">
          Choose a supplier above to see their returns.
        </p>
      ) : loading ? (
        <p className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
          <Loader2 className="size-4 animate-spin" /> Loading returns…
        </p>
      ) : actions.length === 0 ? (
        <p className="rounded-panel border border-border bg-card px-5 py-10 text-center text-sm text-fg-muted">
          {tab === "ACTION_REQUIRED" ? "No returns are waiting for you." : "Nothing here. Try another tab."}
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {actions.map((a) => (
            <ReturnCard key={a.id} action={a} onHandle={handle} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReturnCard({
  action,
  onHandle,
}: {
  action: SupplierReturnAction;
  onHandle: (a: SupplierReturnAction, resolution: "REFUND" | "REPLACEMENT", notes: string) => Promise<void>;
}) {
  const [notes, setNotes] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const r = action.return;
  const open = action.status === "ACTION_REQUIRED";
  const overdue = open && action.dueAt && new Date(action.dueAt) < new Date();

  async function run(resolution: "REFUND" | "REPLACEMENT") {
    setBusy(true);
    try {
      await onHandle(action, resolution, notes);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex flex-col gap-4 rounded-panel border border-border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-display text-base font-bold">
            <RotateCcw className="size-4 text-primary" />
            {action.subOrderReference}
          </h2>
          <p className="text-xs text-fg-muted">Case {action.caseReference}</p>
        </div>
        <StatusBadge label={label(action.status)} tone={TONE[action.status] ?? "neutral"} />
      </header>

      {r && (
        <div className="flex flex-col gap-2">
          {r.items.map((item, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
              <PackageOpen className="size-4 text-fg-muted" />
              <span className="font-semibold">{item.title}</span>
              <ConditionBadge grade={item.conditionGrade as "PREMIUM" | "EXCELLENT" | "GOOD" | "FAIR"} />
              {item.quantity > 1 && <span className="text-fg-muted">× {item.quantity}</span>}
            </div>
          ))}
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-fg-muted">Reason</dt>
              <dd className="font-medium">{label(r.reason)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">Buyer asked for</dt>
              <dd className="font-medium">
                {r.requestedResolution === "REFUND" ? `Refund (${formatPrice(r.refundPence)})` : "Replacement"}
              </dd>
            </div>
            {r.buyerNotes && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-fg-muted">What the buyer reported</dt>
                <dd className="text-pretty">{r.buyerNotes}</dd>
              </div>
            )}
            {r.parcel?.trackingNumber && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-fg-muted">Return parcel</dt>
                <dd className="flex items-center gap-1.5 font-medium">
                  <Truck className="size-4 text-fg-muted" />
                  {r.parcel.trackingUrl ? (
                    <a href={r.parcel.trackingUrl} target="_blank" rel="noreferrer" className="underline">
                      {r.parcel.trackingNumber}
                    </a>
                  ) : (
                    r.parcel.trackingNumber
                  )}
                  <span className="text-fg-muted">· {label(r.parcel.status)}</span>
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {action.dueAt && open && (
        <p
          className={
            "flex items-center gap-2 text-sm font-medium " + (overdue ? "text-destructive" : "text-warning")
          }
        >
          {overdue ? <AlertTriangle className="size-4" /> : <Clock className="size-4" />}
          {overdue ? "Overdue: the buyer will be refunded automatically" : `Respond by ${formatDateTime(action.dueAt)}`}
        </p>
      )}
      {!open && action.respondedAt && (
        <p className="text-sm text-fg-muted">Handled {formatDateTime(action.respondedAt)}</p>
      )}

      {open && (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Notes for customer service (optional)</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="e.g. Received, screen fault confirmed."
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => run("REFUND")}
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              Received: refund {r ? formatPrice(r.refundPence) : "buyer"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("REPLACEMENT")}
              className="focus-ring inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-surface-inset disabled:opacity-60"
            >
              Received: send a replacement
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
