"use client";

import * as React from "react";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { StatusBadge } from "@/shared/components/badges";
import { Modal } from "@/shared/components/ConfirmationModal";
import { formatPrice, formatDate, formatDateTime } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import { LoadingState } from "@/shared/components/primitives";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

/** The buyer directory's API (/admin/buyers) is not live yet. */
export default function BuyersRoute() {
  if (isComingSoon("admin:buyers")) return <AvailableSoon title="Buyers" />;
  return <BuyersPage />;
}

/** Every buyer account, with their real order history one click away. */
function BuyersPage() {
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [rows, setRows] = React.useState<data.BuyerRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<Awaited<ReturnType<typeof data.getBuyer>> | null>(null);
  const [opening, setOpening] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await data.listBuyers({ q: q || undefined, page });
      setRows(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load buyers.");
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function openBuyer(row: data.BuyerRow) {
    setOpening(true);
    try {
      setOpen(await data.getBuyer(row.id));
    } finally {
      setOpening(false);
    }
  }

  const columns: Column<data.BuyerRow>[] = [
    {
      key: "who",
      header: "Buyer",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.firstName} {r.lastName}</p>
          <p className="truncate text-xs text-fg-subtle">{r.email}</p>
        </div>
      ),
      sortValue: (r) => r.email,
    },
    { key: "verified", header: "Email", render: (r) => <StatusBadge label={r.emailVerified ? "Verified" : "Unverified"} tone={r.emailVerified ? "success" : "warning"} size="sm" /> },
    { key: "orders", header: "Orders", align: "right", render: (r) => r.orderCount, sortValue: (r) => r.orderCount },
    { key: "spend", header: "Lifetime spend", align: "right", render: (r) => <span className="tabular-nums">{formatPrice(r.lifetimeSpendPence)}</span>, sortValue: (r) => r.lifetimeSpendPence },
    { key: "createdAt", header: "Joined", hideOnMobile: true, render: (r) => formatDate(r.createdAt), sortValue: (r) => r.createdAt },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead title="Buyers" description={`${total} buyer accounts. Spend is net of refunds.`} />
      <div className="mb-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search name or email…"
          aria-label="Search buyers"
          className="h-10 w-full max-w-sm rounded-lg border border-border bg-surface px-3.5 text-sm focus:border-primary focus:outline-none"
        />
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={openBuyer}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / 20))}
        onPageChange={setPage}
        emptyTitle="No buyers match"
      />

      <Modal open={!!open || opening} onClose={() => setOpen(null)} title={open ? `${open.firstName} ${open.lastName}` : "Loading…"} size="lg">
        {!open ? (
          <LoadingState label="Loading the account…" />
        ) : (
          <div className="space-y-4 pb-2 text-sm">
            <p className="text-fg-muted">
              {open.email}
              {open.phone ? ` · ${open.phone}` : ""} · joined {formatDate(open.createdAt)} ·{" "}
              {open.emailVerified ? "email verified" : "email not verified"}
            </p>
            <div>
              <h4 className="font-display text-sm font-bold">Orders</h4>
              <ul className="mt-1 divide-y divide-border">
                {open.orders.map((o) => (
                  <li key={o.reference} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 truncate">
                      {o.reference} <span className="text-fg-subtle">· {formatDateTime(o.placedAt)}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="tabular-nums font-semibold">{formatPrice(o.totalPence)}</span>
                      <StatusBadge label={o.status} size="sm" tone={["DELIVERED", "COMPLETED"].includes(o.status) ? "success" : o.status === "CANCELLED" ? "neutral" : "info"} />
                    </span>
                  </li>
                ))}
                {open.orders.length === 0 && <li className="py-2 text-fg-subtle">No orders yet.</li>}
              </ul>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
