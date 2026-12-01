"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, AlertTriangle, Store, LifeBuoy, Banknote, Timer } from "lucide-react";
import { formatPrice } from "@/shared/lib/format";
import { StatTile } from "@/components/admin/stat-tile";
import { Button, LoadingState, ErrorState } from "@/shared/components/primitives";
import { ConfirmationModal } from "@/shared/components/ConfirmationModal";
import { StatusBadge } from "@/shared/components/badges";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

/** The dashboard's API (/admin/dashboard, /payments/escrow) is not live yet. */
export default function AdminDashboardRoute() {
  if (isComingSoon("admin:home")) {
    return (
      <AvailableSoon
        title="Platform dashboard"
        description="The trading overview arrives with the payments and reporting services. Catalogue, suppliers and the supplier portal are live from the menu."
      />
    );
  }
  return <AdminDashboard />;
}

/**
 * The trading position, from the live platform. Every figure on this screen
 * is a query, not a fixture; the one chart this page used to carry was a
 * sine wave and is gone until a real daily series exists to draw.
 */
function AdminDashboard() {
  const [kpis, setKpis] = React.useState<data.DashboardKpis | null>(null);
  const [queues, setQueues] = React.useState<data.DashboardQueues | null>(null);
  const [escrow, setEscrow] = React.useState<data.EscrowOverview | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmPayouts, setConfirmPayouts] = React.useState(false);
  const [paying, setPaying] = React.useState(false);
  const [payoutNote, setPayoutNote] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      const [d, e] = await Promise.all([data.getDashboard(), data.getEscrow()]);
      setKpis(d.kpis);
      setQueues(d.queues);
      setEscrow(e);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the dashboard.");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function releasePayouts() {
    setPaying(true);
    try {
      const res = await data.runPayouts();
      setPayoutNote(res.result);
      await load();
    } catch (err) {
      setPayoutNote(err instanceof ApiError ? err.message : "Payout run failed.");
    } finally {
      setPaying(false);
      setConfirmPayouts(false);
    }
  }

  if (error) return <ErrorState title="Dashboard unavailable" message={error} onRetry={load} />;
  if (!kpis || !queues || !escrow) return <LoadingState label="Reading the platform…" />;

  const queueCards = [
    { label: "Supplier applications awaiting review", count: queues.pendingSupplierApprovals, href: "/suppliers", Icon: Store },
    { label: "Open customer service cases", count: queues.openCsrCases, href: "/cases", Icon: LifeBuoy },
    { label: "Shipment exceptions unacknowledged", count: queues.shipmentExceptions, href: "/orders", Icon: AlertTriangle },
    { label: "SLA breaches unacknowledged", count: queues.slaBreaches, href: "/cases", Icon: Timer },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Live trading position. Figures are gross and VAT-inclusive; refunds shown alongside, never netted.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Gross revenue" value={formatPrice(kpis.grossRevenuePence)} sub={`${kpis.paidOrders} paid orders`} />
        <StatTile label="Commission earned" value={formatPrice(kpis.commissionEarnedPence)} sub={`refunded ${formatPrice(kpis.refundedPence)}`} />
        <StatTile label="Orders today" value={String(kpis.ordersToday)} sub={`${kpis.ordersThisWeek} this week`} />
        <StatTile label="Active listings" value={String(kpis.activeListings)} sub={`${kpis.pendingSupplierApprovals} suppliers pending`} />
      </section>

      {/* Action queues */}
      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {queueCards.map(({ label, count, href, Icon }) => (
          <Link
            key={label}
            href={href}
            className="group flex items-center justify-between rounded-xl border border-border bg-card p-4 transition-colors hover:border-border-strong"
          >
            <span className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-surface-inset text-primary">
                <Icon className="size-5" />
              </span>
              <span className="text-sm font-semibold">{label}</span>
            </span>
            <span className="flex items-center gap-2">
              <span className="font-display text-xl font-bold tabular-nums">{count}</span>
              <ArrowRight className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </section>

      {/* Escrow & payouts */}
      <section className="mt-6 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-lg bg-surface-inset text-primary">
              <Banknote className="size-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold">Escrow &amp; payouts</h2>
              <p className="text-xs text-fg-muted">
                {escrow.heldCount} holds · {formatPrice(escrow.heldGrossPence)} held ·{" "}
                {formatPrice(escrow.heldCommissionPence)} commission · {escrow.dueNow} due now
              </p>
            </div>
          </div>
          <Button onClick={() => setConfirmPayouts(true)} disabled={paying}>
            Release due payouts
          </Button>
        </div>
        {payoutNote && <p className="mt-3 text-sm text-fg-muted">{payoutNote}</p>}
        {escrow.recentPayouts.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-t border-border">
            {escrow.recentPayouts.slice(0, 6).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{p.supplier}</span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="tabular-nums font-semibold">{formatPrice(p.amountPence)}</span>
                  <StatusBadge label={p.status} tone={p.status === "PAID" ? "success" : p.status === "FAILED" ? "danger" : "info"} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmationModal
        open={confirmPayouts}
        onClose={() => setConfirmPayouts(false)}
        onConfirm={releasePayouts}
        loading={paying}
        destructive={false}
        title="Release due payouts?"
        description={`Suppliers whose 30-day escrow window has passed are paid what they are owed (${escrow.dueNow} hold${escrow.dueNow === 1 ? "" : "s"} due). This moves money and cannot be undone.`}
        confirmLabel="Release payouts"
      />
    </div>
  );
}
