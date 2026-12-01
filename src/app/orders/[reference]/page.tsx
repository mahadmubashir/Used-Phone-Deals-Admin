"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Banknote, SlidersHorizontal } from "lucide-react";
import { StatusBadge } from "@/shared/components/badges";
import { Button, LoadingState, ErrorState, Field } from "@/shared/components/primitives";
import { ConfirmationModal } from "@/shared/components/ConfirmationModal";
import { formatPrice, formatDateTime } from "@/shared/lib/format";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

const label = (s: string | null | undefined) =>
  s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ") : "—";

/** The admin order book's API (/admin/orders) is not live yet. */
export default function AdminOrderDetailRoute() {
  if (isComingSoon("admin:orders")) return <AvailableSoon title="Orders" />;
  return <AdminOrderDetail />;
}

/** One order, complete: who paid what, which supplier ships which line, where
 *  the money sits, and the two override tools the agreement gives the admin. */
function AdminOrderDetail() {
  const { reference } = useParams<{ reference: string }>();
  const [order, setOrder] = React.useState<data.AdminOrderDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Refund tool
  const [refundOpen, setRefundOpen] = React.useState(false);
  const [refundAmount, setRefundAmount] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [refundBusy, setRefundBusy] = React.useState(false);
  const [refundError, setRefundError] = React.useState<string | null>(null);

  // Override tool
  const [overrideOpen, setOverrideOpen] = React.useState(false);
  const [overrideSub, setOverrideSub] = React.useState("");
  const [overrideStatus, setOverrideStatus] = React.useState("CONFIRMED");
  const [overrideReason, setOverrideReason] = React.useState("");
  const [overrideBusy, setOverrideBusy] = React.useState(false);
  const [overrideError, setOverrideError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      setOrder(await data.getOrder(reference));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the order.");
    }
  }, [reference]);

  React.useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState title="Order unavailable" message={error} onRetry={load} />;
  if (!order) return <LoadingState label="Loading the order…" />;

  const refundable = order.payments.some((p) => ["SUCCEEDED", "PARTIALLY_REFUNDED"].includes(p.status));

  async function doRefund() {
    setRefundBusy(true);
    setRefundError(null);
    try {
      const amount = refundAmount.trim() ? Math.round(Number(refundAmount) * 100) : undefined;
      await data.refundOrder(order!.reference, {
        amountPence: Number.isFinite(amount) ? amount : undefined,
        subOrderId: overrideSub || undefined,
        reason: refundReason,
      });
      setRefundOpen(false);
      setRefundAmount("");
      setRefundReason("");
      await load();
    } catch (err) {
      setRefundError(err instanceof ApiError ? err.message : "The refund failed.");
    } finally {
      setRefundBusy(false);
    }
  }

  async function doOverride() {
    setOverrideBusy(true);
    setOverrideError(null);
    try {
      await data.overrideOrderStatus(order!.reference, {
        subOrderId: overrideSub || undefined,
        status: overrideStatus,
        reason: overrideReason,
      });
      setOverrideOpen(false);
      setOverrideReason("");
      await load();
    } catch (err) {
      setOverrideError(err instanceof ApiError ? err.message : "The override failed.");
    } finally {
      setOverrideBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <Link href="/orders" className="focus-ring inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> Orders
      </Link>

      <header className="mt-3 mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{order.reference}</h1>
          <p className="mt-1 text-sm text-fg-muted">
            {order.contact.name} · {order.contact.email}
            {order.contact.phone ? ` · ${order.contact.phone}` : ""}
            {order.buyer ? "" : " · guest"}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge label={label(order.status)} tone={order.status === "CANCELLED" ? "neutral" : order.status === "REFUNDED" ? "danger" : "info"} />
            <StatusBadge label={label(order.paymentStatus)} tone={order.paymentStatus === "HELD_IN_ESCROW" ? "info" : order.paymentStatus === "RELEASED" ? "success" : "warning"} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOverrideOpen(true)}>
            <SlidersHorizontal className="size-4" /> Override status
          </Button>
          <Button variant="outline" onClick={() => setRefundOpen(true)} disabled={!refundable}>
            <Banknote className="size-4" /> Refund
          </Button>
        </div>
      </header>

      {/* Money */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total", formatPrice(order.totalPence)],
          ["Delivery", formatPrice(order.shippingPence)],
          ["VAT in price", formatPrice(order.vatPence)],
          ["Refunded", formatPrice(order.refundedPence)],
        ].map(([l, v]) => (
          <div key={l} className="rounded-xl border border-border bg-card p-3">
            <p className="text-xs text-fg-subtle">{l}</p>
            <p className="font-display text-lg font-bold tabular-nums">{v}</p>
          </div>
        ))}
      </section>

      {/* Sub-orders */}
      {order.subOrders.map((sub) => (
        <section key={sub.id} className="mt-5 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold">{sub.reference}</h2>
              <p className="text-xs text-fg-subtle">
                Supplier: {sub.supplier?.businessName ?? "—"} · net {formatPrice(sub.supplierNetPence)} · commission {formatPrice(sub.commissionPence)}
              </p>
            </div>
            <div className="flex gap-2">
              <StatusBadge label={label(sub.status)} size="sm" tone={sub.status === "DELIVERED" || sub.status === "COMPLETED" ? "success" : sub.status === "CANCELLED" ? "neutral" : "info"} />
              {sub.escrow[0] && (
                <StatusBadge
                  label={`Escrow ${label(sub.escrow[0].status)}`}
                  size="sm"
                  tone={sub.escrow[0].status === "HELD" ? "info" : sub.escrow[0].status === "RELEASED" ? "success" : "warning"}
                />
              )}
            </div>
          </div>

          <ul className="mt-3 divide-y divide-border border-t border-border">
            {order.items.filter((i) => i.subOrderId === sub.id).map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">
                  {item.title} <span className="text-fg-subtle">· {label(item.conditionGrade)} × {item.quantity}</span>
                </span>
                <span className="tabular-nums font-semibold">{formatPrice(item.lineTotalPence)}</span>
              </li>
            ))}
          </ul>

          {sub.shipments.length > 0 && (
            <div className="mt-3 rounded-lg bg-surface-inset p-3 text-sm">
              {sub.shipments.map((s) => (
                <div key={s.id} className="flex flex-col gap-1">
                  <p className="font-medium">
                    {s.direction === "OUTBOUND" ? "Parcel" : "Return parcel"} · {s.carrier} · {s.trackingNumber ?? "no tracking"} ·{" "}
                    <span className="text-fg-subtle">{label(s.status)}</span>
                  </p>
                  {s.events.length > 0 && (
                    <ol className="ml-4 list-disc text-xs text-fg-muted">
                      {s.events.slice(-4).map((e, i) => (
                        <li key={i}>
                          {formatDateTime(e.occurredAt)} — {label(e.status)}
                          {e.description ? ` · ${e.description}` : ""}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      ))}

      {/* Payments & refunds */}
      <section className="mt-5 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-sm font-bold">Payments</h3>
          <ul className="mt-2 divide-y divide-border text-sm">
            {order.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span className="text-fg-muted">
                  {p.provider} · {label(p.method)} · {formatDateTime(p.createdAt)}
                </span>
                <span className="flex items-center gap-2">
                  <span className="tabular-nums font-semibold">{formatPrice(p.amountPence)}</span>
                  <StatusBadge label={label(p.status)} size="sm" tone={p.status === "SUCCEEDED" ? "success" : p.status === "FAILED" ? "danger" : "info"} />
                </span>
              </li>
            ))}
            {order.payments.length === 0 && <li className="py-2 text-fg-subtle">No payment attempts.</li>}
          </ul>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <h3 className="font-display text-sm font-bold">Refunds</h3>
          <ul className="mt-2 divide-y divide-border text-sm">
            {order.refunds.map((r) => (
              <li key={r.id} className="py-2">
                <div className="flex items-center justify-between">
                  <span className="tabular-nums font-semibold">{formatPrice(r.amountPence)}</span>
                  <StatusBadge label={`${r.source} · ${label(r.status)}`} size="sm" tone={r.status === "SUCCEEDED" ? "success" : "danger"} />
                </div>
                <p className="mt-0.5 text-xs text-fg-muted">{r.reason}</p>
              </li>
            ))}
            {order.refunds.length === 0 && <li className="py-2 text-fg-subtle">No refunds.</li>}
          </ul>
        </div>
      </section>

      {/* History */}
      <section className="mt-5 rounded-xl border border-border bg-card p-4">
        <h3 className="font-display text-sm font-bold">Status history</h3>
        <ol className="mt-2 divide-y divide-border text-sm">
          {order.history.map((h, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 truncate text-fg-muted">
                {h.fromStatus ? `${label(h.fromStatus)} → ` : ""}
                <span className="font-medium text-foreground">{label(h.toStatus)}</span>
                {h.reason ? ` · ${h.reason}` : ""}
              </span>
              <span className="shrink-0 text-xs text-fg-subtle">
                {h.source} · {formatDateTime(h.createdAt)}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* Refund modal */}
      <ConfirmationModal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        onConfirm={doRefund}
        loading={refundBusy}
        error={refundError}
        title="Refund this order"
        description="Money goes back to the buyer's payment method and the supplier's escrow is adjusted. Leave the amount empty to refund everything still refundable."
        confirmLabel="Issue refund"
      >
        <Field id="refund-amount" label="Amount in pounds (empty = full remaining)">
          <input
            id="refund-amount"
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            inputMode="decimal"
            placeholder="e.g. 49.00"
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
        <Field id="refund-reason" label="Reason (recorded in the audit log)" required>
          <input
            id="refund-reason"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Why this refund is being issued"
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
      </ConfirmationModal>

      {/* Override modal */}
      <ConfirmationModal
        open={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        onConfirm={doOverride}
        loading={overrideBusy}
        error={overrideError}
        title="Override order status"
        description="Moves a sub-order along the normal transition graph with an ADMIN-sourced history entry. Use when a carrier or supplier is stuck."
        confirmLabel="Apply override"
      >
        <Field id="ov-sub" label="Sub-order">
          <select
            id="ov-sub"
            value={overrideSub}
            onChange={(e) => setOverrideSub(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          >
            <option value="">Whole order (first sub-order)</option>
            {order.subOrders.map((s) => (
              <option key={s.id} value={s.id}>
                {s.reference} — {label(s.status)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="ov-status" label="New status">
          <select
            id="ov-status"
            value={overrideStatus}
            onChange={(e) => setOverrideStatus(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          >
            {["CONFIRMED", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED"].map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </Field>
        <Field id="ov-reason" label="Reason (recorded in the audit log)" required>
          <input
            id="ov-reason"
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="Why the normal flow is being overridden"
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
      </ConfirmationModal>
    </div>
  );
}
