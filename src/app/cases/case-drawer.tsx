"use client";

import * as React from "react";
import { Modal, ConfirmationModal } from "@/shared/components/ConfirmationModal";
import { StatusBadge } from "@/shared/components/badges";
import { Button, LoadingState, Field } from "@/shared/components/primitives";
import { formatPrice, formatDateTime } from "@/shared/lib/format";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { useSession } from "@/lib/store/session";

const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

// The moves a CSR agent can make (mirrors the API). The Super Admin can move
// a case to any status; moves outside this list are overrides and are logged.
const NEXT_STATUSES: Record<string, string[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["AWAITING_SUPPLIER_ACTION", "RESOLVED", "CLOSED"],
  AWAITING_SUPPLIER_ACTION: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: [],
};
const ALL_STATUSES = ["OPEN", "IN_PROGRESS", "AWAITING_SUPPLIER_ACTION", "RESOLVED", "CLOSED"];

/**
 * One case, workable without leaving the queue: the conversation, the linked
 * return with its CSR decisions, refunds, and the status moves — exactly the
 * actions the agreement gives a CSR agent.
 */
export function CaseDrawer({
  caseId,
  onClose,
  onChanged,
}: {
  caseId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [c, setCase] = React.useState<data.CaseDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  const [internal, setInternal] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState("");
  const [refundOpen, setRefundOpen] = React.useState(false);
  const [refundAmount, setRefundAmount] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [escalateOpen, setEscalateOpen] = React.useState(false);
  const [escalateReason, setEscalateReason] = React.useState("");
  const [agents, setAgents] = React.useState<data.CaseAgent[]>([]);
  const isSuperAdmin = useSession().user?.role === "SUPER_ADMIN";

  // Only the Super Admin assigns cases, so only they need the agent list.
  React.useEffect(() => {
    if (!isSuperAdmin || !caseId) return;
    data.listAgents().then((r) => setAgents(r.data)).catch(() => setAgents([]));
  }, [isSuperAdmin, caseId]);

  const load = React.useCallback(async () => {
    if (!caseId) return;
    setError(null);
    try {
      setCase(await data.getCase(caseId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the case.");
    }
  }, [caseId]);

  React.useEffect(() => {
    setCase(null);
    void load();
  }, [load]);

  async function act(name: string, fn: () => Promise<unknown>) {
    setBusy(name);
    setError(null);
    try {
      await fn();
      await load();
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `${name} failed.`);
    } finally {
      setBusy(null);
    }
  }

  const ret = c?.returnRequest ?? null;
  const hasSupplierAction = (c?.supplierCaseActions ?? []).some((a) => a.status !== "EXPIRED");

  return (
    <Modal open={!!caseId} onClose={onClose} title={c ? `${c.reference} — ${c.subject}` : "Loading…"} size="lg" busy={busy !== null}>
      {!c ? (
        <LoadingState label="Loading the case…" />
      ) : (
        <div className="space-y-5 pb-2 text-sm">
          {error && <p className="rounded-lg bg-surface-inset p-3 text-[var(--destructive,#b91c1c)]">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge label={label(c.status)} tone={c.status === "RESOLVED" ? "success" : c.status === "CLOSED" ? "neutral" : "info"} />
            <StatusBadge label={label(c.type)} tone="neutral" size="sm" />
            {c.escalatedToAdmin && <StatusBadge label="Escalated" tone="danger" size="sm" />}
            <span className="text-xs text-fg-subtle">
              {c.contactName} · {c.contactEmail}
              {c.order ? ` · ${c.order.reference} (${formatPrice(c.order.totalPence)})` : ""}
            </span>
          </div>

          {/* Who owns the case, and the Super Admin hand-off */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3">
            {isSuperAdmin ? (
              <label className="flex items-center gap-2">
                <span className="font-medium">Assigned to</span>
                <select
                  aria-label="Assign case"
                  value={c.assignedAgentId ?? ""}
                  disabled={busy !== null}
                  onChange={(e) => act("assign", () => data.assignCase(c.id, e.target.value || null))}
                  className="h-9 rounded-lg border border-border bg-surface px-2 text-sm"
                >
                  <option value="">Nobody</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.role === "SUPER_ADMIN" ? " (Super Admin)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span className="text-fg-muted">
                Assigned to{" "}
                <span className="font-medium text-foreground">
                  {data.agentName(c.assignedAgent) ?? "nobody yet"}
                </span>
              </span>
            )}
            <div className="ml-auto flex gap-2">
              {!c.escalatedToAdmin && !["RESOLVED", "CLOSED"].includes(c.status) && (
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setEscalateOpen(true)}>
                  Escalate to Super Admin
                </Button>
              )}
              {c.escalatedToAdmin && isSuperAdmin && (
                <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => act("clear escalation", () => data.clearEscalation(c.id))}>
                  Mark escalation handled
                </Button>
              )}
            </div>
            {c.escalatedToAdmin && c.escalationReason && (
              <p className="w-full text-xs text-fg-muted">
                <span className="font-semibold text-foreground">Escalated:</span> {c.escalationReason}
              </p>
            )}
          </div>

          {/* Status moves */}
          <div className="flex flex-wrap gap-2">
            {(NEXT_STATUSES[c.status] ?? []).map((s) => (
              <Button key={s} size="sm" variant="outline" disabled={busy !== null} onClick={() => act(`status ${s}`, () => data.setCaseStatus(c.id, s))}>
                Move to {label(s)}
              </Button>
            ))}
            {isSuperAdmin &&
              ALL_STATUSES.filter((s) => s !== c.status && !(NEXT_STATUSES[c.status] ?? []).includes(s)).map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant="ghost"
                  disabled={busy !== null}
                  onClick={() => {
                    if (window.confirm(`Override: move this case to ${label(s)}? This is logged as a Super Admin override.`)) {
                      void act(`override ${s}`, () => data.setCaseStatus(c.id, s));
                    }
                  }}
                >
                  Override to {label(s)}
                </Button>
              ))}
            <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setRefundOpen(true)}>
              Issue refund
            </Button>
          </div>

          {/* Linked return */}
          {ret && (
            <div className="rounded-xl border border-border bg-surface-inset p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  Return · {label(ret.status)} <span className="font-normal text-fg-muted">· {ret.reason}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {ret.status === "REQUESTED" && (
                    <>
                      <Button size="sm" disabled={busy !== null} onClick={() => act("approve", () => data.approveReturn(ret.id))}>
                        Approve &amp; send label
                      </Button>
                      <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => setRejectOpen(true)}>
                        Reject
                      </Button>
                    </>
                  )}
                  {/* Approval buys the label and moves the return to LABEL_SENT;
                      the supplier can be told once the label is out, or after
                      the carrier picks the parcel up (IN_TRANSIT). */}
                  {ret.status === "REJECTED" && isSuperAdmin && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy !== null}
                      onClick={() => {
                        if (window.confirm("Overturn the rejection and send the buyer a return label? This is logged as a Super Admin override.")) {
                          void act("override approve", () => data.approveReturn(ret.id));
                        }
                      }}
                    >
                      Overturn rejection &amp; send label
                    </Button>
                  )}
                  {["APPROVED", "LABEL_SENT", "IN_TRANSIT"].includes(ret.status) && !hasSupplierAction && (
                    <Button size="sm" disabled={busy !== null} onClick={() => act("notify supplier", () => data.notifySupplier(ret.id))}>
                      Notify supplier
                    </Button>
                  )}
                  {ret.returnShipment?.labelUrl && (
                    <a
                      href={ret.returnShipment.labelUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring inline-flex items-center rounded-md border border-border px-3 py-1.5 text-xs font-semibold hover:bg-surface"
                    >
                      Return label (PDF)
                    </a>
                  )}
                </div>
              </div>
              <ul className="mt-2 text-xs text-fg-muted">
                {ret.returnItems.map((i) => (
                  <li key={i.orderItemId}>
                    {i.quantity} × {i.orderItem?.title ?? i.orderItemId}
                  </li>
                ))}
                {ret.labelSentAt && <li>Label sent {formatDateTime(ret.labelSentAt)}{ret.returnShipment?.trackingNumber ? ` · ${ret.returnShipment.trackingNumber}` : ""}</li>}
                {ret.receivedAt && <li>Received by supplier {formatDateTime(ret.receivedAt)}</li>}
                {ret.autoRefundedAt && <li>Auto-refunded {formatDateTime(ret.autoRefundedAt)} (supplier missed the deadline)</li>}
                {ret.rejectionReason && <li>Rejected: {ret.rejectionReason}</li>}
              </ul>
            </div>
          )}

          {/* Refunds on this case */}
          {c.refunds.length > 0 && (
            <div>
              <h4 className="font-display text-sm font-bold">Refunds</h4>
              <ul className="mt-1 divide-y divide-border">
                {c.refunds.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-1.5">
                    <span className="text-fg-muted">{r.reason}</span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums font-semibold">{formatPrice(r.amountPence)}</span>
                      <StatusBadge label={r.status} size="sm" tone={r.status === "SUCCEEDED" ? "success" : "danger"} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Conversation */}
          <div>
            <h4 className="font-display text-sm font-bold">Conversation</h4>
            <ul className="mt-2 space-y-2">
              {c.caseMessages.map((m) => (
                <li key={m.id} className={"rounded-lg p-3 " + (m.authorType === "BUYER" ? "bg-surface-inset" : "border border-border")}>
                  <p className="text-xs text-fg-subtle">
                    {m.authorType === "BUYER"
                      ? c.contactName
                      : m.authorUser
                        ? `${m.authorUser.firstName} ${m.authorUser.lastName}`
                        : m.authorType}
                    {m.isInternalNote ? " · internal note" : ""} · {formatDateTime(m.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                </li>
              ))}
              {c.caseMessages.length === 0 && <li className="text-fg-subtle">No messages yet.</li>}
            </ul>
            <form
              className="mt-3 flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!message.trim()) return;
                void act("reply", async () => {
                  await data.postCaseMessage(c.id, message.trim(), internal);
                  setMessage("");
                });
              }}
            >
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder={internal ? "Internal note — the buyer never sees this" : "Reply to the buyer…"}
                className="w-full rounded-lg border border-border bg-surface p-3 text-sm focus:border-primary focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs text-fg-muted">
                  <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
                  Internal note
                </label>
                <Button size="sm" disabled={busy !== null || !message.trim()}>
                  {internal ? "Add note" : "Send reply"}
                </Button>
              </div>
            </form>
          </div>

          {/* Activity log */}
          <details>
            <summary className="cursor-pointer text-xs font-semibold text-fg-muted">Activity log ({c.caseActivities.length})</summary>
            <ol className="mt-2 space-y-1 text-xs text-fg-muted">
              {c.caseActivities.map((a) => (
                <li key={a.id}>
                  {formatDateTime(a.createdAt)} — {a.actorName ?? a.actorRole ?? "system"}: {label(a.action)}
                  {a.detail ? ` · ${a.detail}` : ""}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}

      {/* Reject return */}
      <ConfirmationModal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        loading={busy === "reject"}
        title="Reject this return?"
        description="The buyer is told the request was declined, with your reason."
        confirmLabel="Reject return"
        onConfirm={() =>
          act("reject", async () => {
            await data.rejectReturn(ret!.id, rejectReason || "Not covered by the returns policy");
            setRejectOpen(false);
          })
        }
      >
        <Field id="rej-reason" label="Reason shown to the buyer">
          <input
            id="rej-reason"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
      </ConfirmationModal>

      {/* Case refund */}
      <ConfirmationModal
        open={refundOpen}
        onClose={() => setRefundOpen(false)}
        loading={busy === "refund"}
        title="Refund on this case"
        description="CSR refunds need no Super Admin approval. Empty amount refunds everything still refundable on the order."
        confirmLabel="Issue refund"
        onConfirm={() =>
          act("refund", async () => {
            const amount = refundAmount.trim() ? Math.round(Number(refundAmount) * 100) : undefined;
            await data.refundCase(c!.id, {
              amountPence: Number.isFinite(amount) ? amount : undefined,
              reason: refundReason || "Refund issued on the case",
            });
            setRefundOpen(false);
            setRefundAmount("");
            setRefundReason("");
          })
        }
      >
        <Field id="cr-amount" label="Amount in pounds (empty = full remaining)">
          <input
            id="cr-amount"
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
            inputMode="decimal"
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
        <Field id="cr-reason" label="Reason (recorded in the audit log)">
          <input
            id="cr-reason"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
      </ConfirmationModal>
      <ConfirmationModal
        open={escalateOpen}
        onClose={() => setEscalateOpen(false)}
        title="Escalate to the Super Admin"
        description="The Super Admin is notified and the case appears in their escalated queue. Say what you need from them."
        confirmLabel="Escalate"
        loading={busy === "escalate"}
        onConfirm={async () => {
          if (escalateReason.trim().length < 3) return;
          await act("escalate", () => data.escalateCase(c!.id, escalateReason.trim()));
          setEscalateOpen(false);
          setEscalateReason("");
        }}
      >
        <Field id="escalate-reason" label="Reason" required>
          <textarea
            id="escalate-reason"
            rows={3}
            value={escalateReason}
            onChange={(e) => setEscalateReason(e.target.value)}
            placeholder="e.g. Buyer disputes a partial refund above my limit."
            className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
          />
        </Field>
      </ConfirmationModal>
    </Modal>
  );
}
