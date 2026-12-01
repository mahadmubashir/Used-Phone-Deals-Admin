"use client";

import * as React from "react";
import { Star } from "lucide-react";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { StatusBadge } from "@/shared/components/badges";
import { formatDate } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";

const FILTERS = ["ALL", "PUBLISHED", "HIDDEN"] as const;

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={n <= rating ? "size-3.5 fill-primary text-primary" : "size-3.5 text-border"}
        />
      ))}
    </span>
  );
}

/** Module 8 moderation: every review on the platform. The platform responds
 *  (suppliers never do) and hides abusive content with a recorded reason. */
export default function ReviewsPage() {
  const [rows, setRows] = React.useState<data.ReviewRow[]>([]);
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]>("ALL");
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await data.listReviews({ status: filter, page });
      setRows(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the reviews.");
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function act(row: data.ReviewRow, action: "respond" | "hide") {
    // Reasons and responses are recorded against the audit trail, so they are
    // collected up front, the same way supplier decisions are.
    const text =
      action === "respond"
        ? window.prompt(`Reply to ${row.authorName ?? "the buyer"} as UsedPhoneDeals:`, row.adminResponse ?? "")
        : window.prompt("Reason for hiding this review?");
    if (!text?.trim()) return;
    setBusyId(row.id);
    try {
      if (action === "respond") await data.respondToReview(row.listing.id, row.id, text.trim());
      else await data.hideReview(row.listing.id, row.id, text.trim());
      await load();
    } catch (err) {
      window.alert(err instanceof ApiError ? err.message : "The change did not save. Try again.");
    } finally {
      setBusyId(null);
    }
  }

  const columns: Column<data.ReviewRow>[] = [
    {
      key: "review",
      header: "Review",
      render: (r) => (
        <div className="min-w-0 max-w-xs">
          <p className="flex items-center gap-2">
            <Stars rating={r.rating} />
            {r.title && <span className="truncate font-medium">{r.title}</span>}
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs text-fg-muted">{r.body}</p>
          {r.adminResponse && (
            <p className="mt-0.5 truncate text-xs text-fg-subtle">Our reply: {r.adminResponse}</p>
          )}
          {r.status === "HIDDEN" && r.hiddenReason && (
            <p className="mt-0.5 truncate text-xs text-destructive">Hidden: {r.hiddenReason}</p>
          )}
        </div>
      ),
      sortValue: (r) => r.rating,
    },
    {
      key: "listing",
      header: "Listing",
      render: (r) => <p className="max-w-48 truncate">{r.listing.title}</p>,
      sortValue: (r) => r.listing.title,
      hideOnMobile: true,
    },
    {
      key: "buyer",
      header: "Buyer",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate">{r.authorName ?? "—"}</p>
          <p className="truncate text-xs text-fg-subtle">{r.buyerEmail}</p>
        </div>
      ),
      sortValue: (r) => r.buyerEmail,
      hideOnMobile: true,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge label={r.status} tone={r.status === "PUBLISHED" ? "success" : "neutral"} size="sm" />
      ),
      sortValue: (r) => r.status,
    },
    {
      key: "createdAt",
      header: "Posted",
      render: (r) => formatDate(r.createdAt),
      sortValue: (r) => r.createdAt,
      hideOnMobile: true,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <span className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busyId === r.id}
            onClick={() => void act(r, "respond")}
            className="focus-ring rounded-md text-xs font-semibold text-primary hover:underline disabled:opacity-50"
          >
            {r.adminResponse ? "Edit reply" : "Reply"}
          </button>
          {r.status === "PUBLISHED" && (
            <button
              type="button"
              disabled={busyId === r.id}
              onClick={() => void act(r, "hide")}
              className="focus-ring rounded-md text-xs font-semibold text-destructive hover:underline disabled:opacity-50"
            >
              Hide
            </button>
          )}
        </span>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead
        title="Reviews"
        description={`${total} buyer reviews. Replies are published on the listing as UsedPhoneDeals; hiding removes a review from the listing and its rating.`}
      />
      <div className="mb-3 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFilter(f);
              setPage(1);
            }}
            className={`focus-ring rounded-full border px-3 py-1 text-xs font-semibold ${
              filter === f
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-fg-muted hover:text-foreground"
            }`}
          >
            {f === "ALL" ? "All" : f === "PUBLISHED" ? "Published" : "Hidden"}
          </button>
        ))}
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / 20))}
        onPageChange={setPage}
        emptyTitle="No reviews yet"
        emptyDescription="Reviews appear here once buyers start posting them."
      />
    </div>
  );
}
