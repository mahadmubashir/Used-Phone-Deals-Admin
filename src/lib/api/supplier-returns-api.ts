/**
 * The supplier's side of a return (Module 7), against the platform API.
 *
 * CSR approves a return and sends the buyer a label; once the parcel is on
 * its way back, the supplier gets an action here with a two-business-day
 * clock: confirm receipt, then refund or replace. Missing the clock refunds
 * the buyer automatically and flags it to the Super Admin.
 *
 * Like the fulfilment queue, a Super Admin acts for a named supplier.
 */
import { apiFetch } from "./http";

export type CaseActionStatus = "ACTION_REQUIRED" | "RESPONDED" | "RESOLVED" | "EXPIRED";

export interface SupplierReturnAction {
  id: string;
  caseReference: string;
  subOrderReference: string;
  type: string;
  status: CaseActionStatus;
  message: string | null;
  dueAt: string | null;
  respondedAt: string | null;
  return: {
    id: string;
    status: string;
    reason: string;
    buyerNotes: string | null;
    requestedResolution: "REFUND" | "REPLACEMENT";
    refundPence: number;
    items: { title: string; conditionGrade: string; quantity: number }[];
    parcel: { trackingNumber: string | null; trackingUrl: string | null; status: string } | null;
  } | null;
}

const withActing = (path: string, supplierId?: string | null) =>
  supplierId ? `${path}${path.includes("?") ? "&" : "?"}supplierId=${encodeURIComponent(supplierId)}` : path;

export function listReturnActions(options: { status?: CaseActionStatus; supplierId?: string | null } = {}) {
  const params = new URLSearchParams({ limit: "50" });
  if (options.status) params.set("status", options.status);
  return apiFetch<{ data: SupplierReturnAction[]; total: number }>(
    withActing(`/supplier/case-actions?${params}`, options.supplierId),
    { auth: true },
  );
}

export function confirmReturn(
  id: string,
  input: { resolution: "REFUND" | "REPLACEMENT"; notes?: string },
  supplierId?: string | null,
) {
  return apiFetch<{ return: { status: string } }>(`/supplier/case-actions/${encodeURIComponent(id)}/confirm`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ ...input, ...(supplierId ? { supplierId } : {}) }),
  });
}
