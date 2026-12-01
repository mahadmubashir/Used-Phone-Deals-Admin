"use client";

import * as React from "react";
import { FileDown, Loader2 } from "lucide-react";
import { PageHead } from "@/components/admin/page-head";
import { StatTile } from "@/components/admin/stat-tile";
import { Button, ErrorState, LoadingState } from "@/shared/components/primitives";
import { formatPrice } from "@/shared/lib/format";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

const REPORTS = [
  {
    name: "sales" as const,
    title: "Sales report",
    description: "One row per paid order: buyer, items, totals, refunds, status.",
  },
  {
    name: "commission" as const,
    title: "Commission report",
    description: "Per sub-order: supplier, gross, commission, supplier net, escrow state.",
  },
  {
    name: "supplier-performance" as const,
    title: "Supplier performance",
    description: "Per supplier: tier, fulfilment rate, SLA misses, orders won, gross sales.",
  },
];

/** The reporting API (/admin/reports) is not live yet. */
export default function ReportsRoute() {
  if (isComingSoon("admin:reports")) return <AvailableSoon title="Reports" />;
  return <ReportsPage />;
}

/** CSV exports straight from the trading tables; each run is logged. */
function ReportsPage() {
  const [kpis, setKpis] = React.useState<data.DashboardKpis | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      setKpis((await data.getDashboard()).kpis);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the figures.");
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function download(name: (typeof REPORTS)[number]["name"]) {
    setBusy(name);
    setNote(null);
    try {
      await data.downloadReport(name);
    } catch (err) {
      setNote(err instanceof Error ? err.message : "The export failed.");
    } finally {
      setBusy(null);
    }
  }

  if (error) return <ErrorState title="Reports unavailable" message={error} onRetry={load} />;
  if (!kpis) return <LoadingState label="Reading the figures…" />;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead
        title="Reports"
        description="Each export is generated from the trading tables at the moment you ask for it, and every run is recorded."
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Gross revenue" value={formatPrice(kpis.grossRevenuePence)} sub={`${kpis.paidOrders} paid orders`} />
        <StatTile label="Commission earned" value={formatPrice(kpis.commissionEarnedPence)} />
        <StatTile label="Refunded" value={formatPrice(kpis.refundedPence)} />
        <StatTile label="Orders this week" value={String(kpis.ordersThisWeek)} sub={`${kpis.ordersToday} today`} />
      </section>

      <section className="mt-6 grid gap-3 md:grid-cols-3">
        {REPORTS.map((r) => (
          <div key={r.name} className="flex flex-col rounded-xl border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold">{r.title}</h2>
            <p className="mt-1 flex-1 text-sm text-fg-muted">{r.description}</p>
            <Button className="mt-4 w-full" variant="outline" onClick={() => download(r.name)} disabled={busy !== null}>
              {busy === r.name ? <Loader2 className="size-4 animate-spin" /> : <FileDown className="size-4" />}
              Download CSV
            </Button>
          </div>
        ))}
      </section>
      {note && <p className="mt-3 text-sm text-fg-muted">{note}</p>}
    </div>
  );
}
