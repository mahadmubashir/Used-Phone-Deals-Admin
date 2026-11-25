"use client";

import * as React from "react";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { StatusBadge } from "@/shared/components/badges";
import { formatDate } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";

/** The live catalogue, read-only: creation and pricing stay on the API and
 *  the catalogue workflows for now; this screen is for finding and checking. */
export default function CataloguePage() {
  const [rows, setRows] = React.useState<data.CatalogueRow[]>([]);
  const [q, setQ] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await data.listCatalogue({ q: q || undefined, page });
      setRows(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the catalogue.");
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<data.CatalogueRow>[] = [
    {
      key: "title",
      header: "Listing",
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.title}</p>
          <p className="truncate text-xs text-fg-subtle">
            {r.brand} · {r.categoryName}
          </p>
        </div>
      ),
      sortValue: (r) => r.title,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <StatusBadge
          label={r.status}
          tone={r.status === "PUBLISHED" ? "success" : r.status === "DRAFT" ? "warning" : "neutral"}
          size="sm"
        />
      ),
      sortValue: (r) => r.status,
    },
    { key: "photos", header: "Photos", align: "right", render: (r) => r.images.length, sortValue: (r) => r.images.length, hideOnMobile: true },
    {
      key: "rating",
      header: "Rating",
      align: "right",
      hideOnMobile: true,
      render: (r) => (r.reviewCount > 0 ? `${r.ratingAvg.toFixed(1)} (${r.reviewCount})` : "—"),
      sortValue: (r) => r.ratingAvg,
    },
    { key: "publishedAt", header: "Published", render: (r) => formatDate(r.publishedAt), sortValue: (r) => r.publishedAt ?? "", hideOnMobile: true },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead
        title="Catalogue"
        description={`${total} master listings on the platform. Photos and pricing are managed through the catalogue workflows.`}
      />
      <div className="mb-3">
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search title or brand…"
          aria-label="Search catalogue"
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
        page={page}
        totalPages={Math.max(1, Math.ceil(total / 20))}
        onPageChange={setPage}
        emptyTitle="No listings match"
        emptyDescription="Try a different search."
      />
    </div>
  );
}
