"use client";

import * as React from "react";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { StatusBadge } from "@/shared/components/badges";
import { formatDateTime } from "@/shared/lib/format";
import { PageHead } from "@/components/admin/page-head";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";
import { CaseDrawer } from "./case-drawer";

const QUEUES: { key: data.CaseQueue; label: string }[] = [
  { key: "all", label: "All cases" },
  { key: "mine", label: "Assigned to me" },
  { key: "unassigned", label: "Unassigned" },
  { key: "escalated", label: "Escalated to Super Admin" },
];

const STATUSES = ["ALL", "OPEN", "IN_PROGRESS", "AWAITING_SUPPLIER_ACTION", "RESOLVED", "CLOSED"] as const;

const TONE: Record<string, "neutral" | "info" | "success" | "warning" | "danger"> = {
  OPEN: "warning",
  IN_PROGRESS: "info",
  AWAITING_SUPPLIER_ACTION: "info",
  RESOLVED: "success",
  CLOSED: "neutral",
};

const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

/** The CSR API (/csr/cases, /csr/returns) is not live yet. */
export default function CasesRoute() {
  if (isComingSoon("csr:queue")) return <AvailableSoon title="Case queue" />;
  return <CasesPage />;
}

/** The CSR queue — the platform's sole channel for buyer queries, returns and
 *  disputes. Live cases, live SLAs, live actions. */
function CasesPage() {
  const [status, setStatus] = React.useState<(typeof STATUSES)[number]>("ALL");
  const [queue, setQueue] = React.useState<data.CaseQueue>("all");
  const [page, setPage] = React.useState(1);
  const [rows, setRows] = React.useState<data.CaseRow[]>([]);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await data.listCases({ status, page, queue });
      setRows(res.data);
      setTotal(res.total);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "The case service is briefly unavailable — try again shortly."
          : err instanceof ApiError
            ? err.message
            : "Could not load the case queue.",
      );
    } finally {
      setLoading(false);
    }
  }, [status, page, queue]);

  // A notification links to /cases?case=<id>: open that case straight away.
  React.useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("case");
    if (id) setOpenId(id);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const columns: Column<data.CaseRow>[] = [
    {
      key: "reference",
      header: "Case",
      render: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.reference}</p>
          <p className="truncate text-xs text-fg-subtle">{r.subject}</p>
        </div>
      ),
      sortValue: (r) => r.reference,
    },
    { key: "status", header: "Status", render: (r) => <StatusBadge label={label(r.status)} tone={TONE[r.status] ?? "neutral"} size="sm" /> },
    { key: "type", header: "Type", hideOnMobile: true, render: (r) => label(r.type) },
    {
      key: "who",
      header: "Buyer",
      hideOnMobile: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate">{r.contactName}</p>
          <p className="truncate text-xs text-fg-subtle">{r.orderReference ?? "no order"}</p>
        </div>
      ),
    },
    {
      key: "agent",
      header: "Assigned",
      hideOnMobile: true,
      render: (r) => (
        <span className="flex flex-wrap items-center gap-1.5">
          {data.agentName(r.assignedAgent) ?? <span className="text-fg-subtle">Nobody</span>}
          {r.escalatedToAdmin && <StatusBadge label="Escalated" tone="danger" size="sm" />}
        </span>
      ),
    },
    {
      key: "due",
      header: "First response due",
      render: (r) =>
        r.firstResponseDueAt ? (
          <span className={new Date(r.firstResponseDueAt) < new Date() ? "font-semibold text-[var(--destructive,#b91c1c)]" : ""}>
            {formatDateTime(r.firstResponseDueAt)}
          </span>
        ) : (
          "—"
        ),
      sortValue: (r) => r.firstResponseDueAt ?? "",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead title="Case queue" description={`${total} cases. First response is due within one business day.`} />
      <div className="mb-2 flex flex-wrap gap-1.5">
        {QUEUES.map((q) => (
          <button
            key={q.key}
            onClick={() => {
              setQueue(q.key);
              setPage(1);
            }}
            aria-pressed={queue === q.key}
            className={
              "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors " +
              (queue === q.key ? "bg-foreground text-background" : "border border-border text-fg-muted hover:text-foreground")
            }
          >
            {q.label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5">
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
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(r) => setOpenId(r.id)}
        page={page}
        totalPages={Math.max(1, Math.ceil(total / 20))}
        onPageChange={setPage}
        emptyTitle="No cases in this view"
        emptyDescription="New buyer queries and return requests land here."
      />
      <CaseDrawer caseId={openId} onClose={() => setOpenId(null)} onChanged={load} />
    </div>
  );
}
