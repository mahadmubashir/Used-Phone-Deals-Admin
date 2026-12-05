"use client";

import * as React from "react";
import { Modal, ConfirmationModal } from "@/shared/components/ConfirmationModal";
import { StatusBadge } from "@/shared/components/badges";
import { Button, LoadingState, Field } from "@/shared/components/primitives";
import { formatPrice, formatDateTime } from "@/shared/lib/format";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";

const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

const NEXT_STATUSES: Record<string, string[]> = {
  OPEN: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["AWAITING_SUPPLIER_ACTION", "RESOLVED", "CLOSED"],
  AWAITING_SUPPLIER_ACTION: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: ["IN_PROGRESS"],
};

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

          {/* Status moves */}
          <div className="flex flex-wrap gap-2">
            {(NEXT_STATUSES[c.status] ?? []).map((s) => (
              <Button key={s} size="sm" variant="outline" disabled={busy !== null} onClick={() => act(`status ${s}`, () => data.setCaseStatus(c.id, s))}>
                Move to {label(s)}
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
    </Modal>
  );
}
