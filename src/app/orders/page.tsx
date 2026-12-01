"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { StatusBadge } from "@/shared/components/badges";
import { formatPrice, formatDateTime } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

const STATUSES = ["ALL", "PENDING_PAYMENT", "PLACED", "CONFIRMED", "SHIPPED", "DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"] as const;

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  PENDING_PAYMENT: "warning",
  PLACED: "info",
  CONFIRMED: "info",
  SHIPPED: "info",
  DELIVERED: "success",
  COMPLETED: "success",
  CANCELLED: "neutral",
  REFUNDED: "danger",
};

const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** The admin order book's API (/admin/orders) is not live yet. */
export default function OrdersRoute() {
  if (isComingSoon("admin:orders")) return <AvailableSoon title="Orders" />;
  return <OrdersPage />;
}

/** Every order on the platform, searchable; the row opens the full record. */
function OrdersPage() {
  const router = useRouter();
  const [status, setStatus] = React.useState<(typeof STATUSES)[number]>("ALL");
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [rows, setRows] = React.useState<data.AdminOrderRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await data.listOrders({ status, q: q || undefined, page });
      setRows(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load orders.");
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<data.AdminOrderRow>[] = [
    {
      key: "reference",
      header: "Order",
      render: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.reference}</p>
          <p className="truncate text-xs text-fg-subtle">
            {r.contactName} · {r.contactEmail}
          </p>
        </div>
      ),
      sortValue: (r) => r.reference,
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={label(r.status)} tone={STATUS_TONE[r.status] ?? "neutral"} size="sm" />, sortValue: (r) => r.status },
    { key: "payment", header: "Payment", hideOnMobile: true, render: (r) => <StatusBadge label={label(r.paymentStatus)} tone={r.paymentStatus === "HELD_IN_ESCROW" ? "info" : r.paymentStatus.includes("REFUND") ? "warning" : "neutral"} size="sm" /> },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (r) => (
        <span className="tabular-nums">
          {formatPrice(r.totalPence)}
          {r.refundedPence > 0 && <span className="block text-xs text-danger-600 text-fg-subtle">-{formatPrice(r.refundedPence)}</span>}
        </span>
      ),
      sortValue: (r) => r.totalPence,
    },
    { key: "suppliers", header: "Suppliers", hideOnMobile: true, render: (r) => r.suppliers.join(", ") || "—" },
    { key: "placedAt", header: "Placed", hideOnMobile: true, render: (r) => formatDateTime(r.placedAt ?? r.createdAt), sortValue: (r) => r.placedAt ?? r.createdAt },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead title="Orders" description={`${total} orders. Search by reference, name or email; open one to manage it.`} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search reference or buyer…"
          aria-label="Search orders"
          className="h-10 w-full max-w-xs rounded-lg border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none"
        />
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatus(s);
                setPage(1);
              }}
              className={
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors " +
                (status === s ? "bg-primary text-primary-foreground" : "border border-border text-fg-muted hover:text-foreground")
              }
            >
              {s === "ALL" ? "All" : label(s)}
            </button>
          ))}
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(r) => router.push(`/orders/${r.reference}`)}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / 20))}
        onPageChange={setPage}
        emptyTitle="No orders match"
        emptyDescription="Try another status or search."
      />
    </div>
  );
}
