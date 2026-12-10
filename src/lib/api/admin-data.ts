/**
 * Module 11 data layer — the Super Admin's view of the live platform, plus the
 * CSR case queue (Module 9) and the static-page editor (Module 9b).
 *
 * Every function talks to the real API with the staff session; nothing in the
 * admin screens renders fixture data any more.
 */
import { apiFetch, API_BASE, tokens } from "@/lib/api/http";

// ─── Dashboard ──────────────────────────────────────────────────────────────

export interface DashboardKpis {
  grossRevenuePence: number;
  refundedPence: number;
  commissionEarnedPence: number;
  paidOrders: number;
  pendingSupplierApprovals: number;
  openCsrCases: number;
  activeListings: number;
  ordersToday: number;
  ordersThisWeek: number;
}

export interface DashboardQueues {
  pendingSupplierApprovals: number;
  openCsrCases: number;
  shipmentExceptions: number;
  slaBreaches: number;
}

export function getDashboard() {
  return apiFetch<{ kpis: DashboardKpis; queues: DashboardQueues }>("/admin/dashboard", { auth: true });
}

// ─── Orders ─────────────────────────────────────────────────────────────────

export interface AdminOrderRow {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  contactName: string;
  contactEmail: string;
  totalPence: number;
  refundedPence: number;
  itemCount: number;
  suppliers: string[];
  placedAt: string | null;
  createdAt: string;
}

export function listOrders(params: { status?: string; q?: string; page?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", "20");
  return apiFetch<{ data: AdminOrderRow[]; page: number; limit: number; total: number }>(
    `/admin/orders?${qs}`,
    { auth: true },
  );
}

export interface AdminOrderDetail {
  id: string;
  reference: string;
  status: string;
  paymentStatus: string;
  totalPence: number;
  subtotalPence: number;
  shippingPence: number;
  vatPence: number;
  refundedPence: number;
  placedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  buyer: { id: string; email: string } | null;
  contact: { name: string; email: string; phone: string | null };
  delivery: Record<string, string | null>;
  items: {
    id: string;
    subOrderId: string;
    title: string;
    conditionGrade: string;
    quantity: number;
    unitPricePence: number;
    lineTotalPence: number;
    commissionPence: number;
  }[];
  subOrders: {
    id: string;
    reference: string;
    status: string;
    supplier: { id: string; businessName: string } | null;
    subtotalPence: number;
    totalPence: number;
    commissionPence: number;
    supplierNetPence: number;
    confirmationDueAt: string | null;
    escrow: { status: string; grossPence: number; commissionPence: number; refundedPence: number; releaseAfter: string | null }[];
    shipments: {
      id: string;
      direction: string;
      carrier: string;
      trackingNumber: string | null;
      status: string;
      events: { status: string; description: string | null; occurredAt: string }[];
    }[];
  }[];
  payments: { id: string; provider: string; method: string; status: string; amountPence: number; refundedPence: number; createdAt: string }[];
  refunds: { id: string; amountPence: number; isPartial: boolean; reason: string; source: string; status: string; createdAt: string }[];
  history: { fromStatus: string | null; toStatus: string; source: string; reason: string | null; createdAt: string }[];
}

export async function getOrder(reference: string) {
  const res = await apiFetch<{ order: AdminOrderDetail }>(`/admin/orders/${encodeURIComponent(reference)}`, { auth: true });
  return res.order;
}

export function overrideOrderStatus(reference: string, input: { subOrderId?: string; status: string; reason: string }) {
  return apiFetch(`/admin/orders/${encodeURIComponent(reference)}/override-status`, {
    method: "POST",
    auth: true,
    body: JSON.stringify(input),
  });
}

export function refundOrder(reference: string, input: { amountPence?: number; subOrderId?: string; reason: string }) {
  return apiFetch(`/admin/orders/${encodeURIComponent(reference)}/refund`, {
    method: "POST",
    auth: true,
    body: JSON.stringify(input),
  });
}

// ─── Reviews (Module 8 moderation) ──────────────────────────────────────────

export interface ReviewRow {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  status: "PUBLISHED" | "HIDDEN";
  authorName?: string;
  buyerEmail: string;
  hiddenReason: string | null;
  adminResponse: string | null;
  adminRespondedAt: string | null;
  createdAt: string;
  listing: { id: string; title: string; slug: string };
}

export function listReviews(params: { status?: string; page?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", "20");
  return apiFetch<{ data: ReviewRow[]; page: number; limit: number; total: number }>(
    `/catalogue/reviews?${qs}`,
    { auth: true },
  );
}

export function respondToReview(listingId: string, reviewId: string, body: string) {
  return apiFetch(`/catalogue/${listingId}/reviews/${reviewId}/respond`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ body }),
  });
}

export function hideReview(listingId: string, reviewId: string, reason: string) {
  return apiFetch(`/catalogue/${listingId}/reviews/${reviewId}`, {
    method: "DELETE",
    auth: true,
    body: JSON.stringify({ reason }),
  });
}

// ─── Buyers ─────────────────────────────────────────────────────────────────

export interface BuyerRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  emailVerified: boolean;
  createdAt: string;
  orderCount: number;
  lifetimeSpendPence: number;
}

export function listBuyers(params: { q?: string; page?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", "20");
  return apiFetch<{ data: BuyerRow[]; page: number; limit: number; total: number }>(`/admin/buyers?${qs}`, { auth: true });
}

export async function getBuyer(id: string) {
  const res = await apiFetch<{
    buyer: BuyerRow & {
      phone: string | null;
      emailVerifiedAt: string | null;
      orders: { reference: string; status: string; totalPence: number; refundedPence: number; placedAt: string | null }[];
    };
  }>(`/admin/buyers/${id}`, { auth: true });
  return res.buyer;
}

// ─── Reports ────────────────────────────────────────────────────────────────

/** CSVs need the bearer token, so a bare <a href> would come back 401 —
 *  fetch the bytes and hand the browser a blob instead. */
export async function downloadReport(name: "sales" | "commission" | "supplier-performance") {
  const res = await fetch(`${API_BASE}/admin/reports/${name}.csv`, {
    headers: { authorization: `Bearer ${tokens.access}` },
  });
  if (!res.ok) throw new Error(`The ${name} report could not be generated (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ─── CSR cases (Module 9) ───────────────────────────────────────────────────

export interface CaseRow {
  id: string;
  reference: string;
  type: string;
  status: string;
  priority: string;
  subject: string;
  contactName: string;
  contactEmail: string;
  orderReference: string | null;
  returnStatus: string | null;
  escalatedToAdmin: boolean;
  escalationReason?: string | null;
  /** A name in the queue list; the person in the full case. */
  assignedAgent?: string | { firstName?: string | null; lastName?: string | null; email?: string } | null;
  assignedAgentId?: string | null;
  firstResponseDueAt: string | null;
  createdAt: string;
}

export function agentName(a: CaseRow["assignedAgent"]): string | null {
  if (!a) return null;
  if (typeof a === "string") return a;
  return [a.firstName, a.lastName].filter(Boolean).join(" ") || a.email || null;
}

export type CaseQueue = "all" | "mine" | "unassigned" | "escalated";

export function listCases(params: { status?: string; page?: number; queue?: CaseQueue } = {}) {
  const qs = new URLSearchParams();
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  if (params.queue === "mine") qs.set("assigned", "me");
  if (params.queue === "unassigned") qs.set("assigned", "unassigned");
  if (params.queue === "escalated") qs.set("escalated", "true");
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", "20");
  return apiFetch<{ data: CaseRow[]; page: number; limit: number; total: number }>(`/csr/cases?${qs}`, { auth: true });
}

export interface CaseDetail extends CaseRow {
  description: string | null;
  order: { reference: string; status: string; totalPence: number } | null;
  caseMessages: {
    id: string;
    authorType: string;
    authorUser: { firstName: string; lastName: string } | null;
    body: string;
    isInternalNote: boolean;
    createdAt: string;
  }[];
  caseActivities: {
    id: string;
    action: string;
    actorName: string | null;
    actorRole: string | null;
    detail: string | null;
    fromStatus: string | null;
    toStatus: string | null;
    createdAt: string;
  }[];
  returnRequest: {
    id: string;
    status: string;
    reason: string;
    requestedResolution: string | null;
    rejectionReason: string | null;
    labelSentAt: string | null;
    receivedAt: string | null;
    autoRefundedAt: string | null;
    returnItems: { orderItemId: string; quantity: number; orderItem?: { title?: string } }[];
    returnShipment: { trackingNumber: string | null; labelUrl?: string | null } | null;
  } | null;
  refunds: { id: string; amountPence: number; status: string; reason: string; createdAt: string }[];
  /** Requests sent to the supplier on this case (e.g. "return on its way"). */
  supplierCaseActions?: { id: string; status: string; dueAt: string | null }[];
  resolutionDueAt: string | null;
}

export async function getCase(id: string) {
  const res = await apiFetch<{ case: CaseDetail }>(`/csr/cases/${id}`, { auth: true });
  return res.case;
}

export function postCaseMessage(id: string, body: string, isInternalNote = false) {
  return apiFetch(`/csr/cases/${id}/messages`, {
    method: "POST",
    auth: true,
    body: JSON.stringify({ body, isInternalNote }),
  });
}

export interface CaseAgent {
  id: string;
  name: string;
  email: string;
  role: string;
}

/** Who a case can be assigned to (Super Admin only). */
export function listAgents() {
  return apiFetch<{ data: CaseAgent[] }>("/csr/agents", { auth: true });
}

export function assignCase(id: string, agentId: string | null) {
  return apiFetch(`/csr/cases/${id}/assign`, { method: "POST", auth: true, body: JSON.stringify({ agentId }) });
}

export function escalateCase(id: string, reason: string) {
  return apiFetch(`/csr/cases/${id}/escalate`, { method: "POST", auth: true, body: JSON.stringify({ reason }) });
}

export function clearEscalation(id: string, note?: string) {
  return apiFetch(`/csr/cases/${id}/clear-escalation`, {
    method: "POST",
    auth: true,
    body: JSON.stringify(note ? { note } : {}),
  });
}

export function setCaseStatus(id: string, status: string) {
  return apiFetch(`/csr/cases/${id}/status`, { method: "POST", auth: true, body: JSON.stringify({ status }) });
}

export function approveReturn(returnId: string) {
  return apiFetch(`/csr/returns/${returnId}/approve`, { method: "POST", auth: true });
}

export function rejectReturn(returnId: string, reason: string) {
  return apiFetch(`/csr/returns/${returnId}/reject`, { method: "POST", auth: true, body: JSON.stringify({ reason }) });
}

export function notifySupplier(returnId: string) {
  return apiFetch(`/csr/returns/${returnId}/notify-supplier`, { method: "POST", auth: true });
}

export function refundCase(id: string, input: { amountPence?: number; reason: string }) {
  return apiFetch(`/csr/cases/${id}/refund`, { method: "POST", auth: true, body: JSON.stringify(input) });
}

// ─── Static pages (Module 9b) ───────────────────────────────────────────────

export interface StaticPageRow {
  slug: string;
  title: string;
  body?: string;
  updatedAt?: string;
}

export function listPages() {
  return apiFetch<{ pages: StaticPageRow[] }>("/admin/pages", { auth: true });
}

export function savePage(slug: string, input: { title: string; body: string }) {
  return apiFetch(`/admin/pages/${slug}`, { method: "PUT", auth: true, body: JSON.stringify(input) });
}

// ─── Escrow & payouts (Module 5 visibility) ─────────────────────────────────

export interface EscrowOverview {
  heldCount: number;
  heldGrossPence: number;
  heldCommissionPence: number;
  dueNow: number;
  recentPayouts: {
    id: string;
    supplier: string;
    amountPence: number;
    status: string;
    failureReason: string | null;
    createdAt: string;
    paidAt: string | null;
  }[];
}

export function getEscrow() {
  return apiFetch<EscrowOverview>("/payments/escrow", { auth: true });
}

export function runPayouts() {
  return apiFetch<{ ok: boolean; result: string }>("/payments/payouts/run", { method: "POST", auth: true });
}

// ─── Catalogue (Module 3, read-only admin view) ─────────────────────────────

export interface CatalogueRow {
  id: string;
  slug: string;
  title: string;
  brand: string;
  categoryName: string;
  status: string;
  ratingAvg: number;
  reviewCount: number;
  images: { id: string }[];
  publishedAt: string | null;
}

export function listCatalogue(params: { q?: string; page?: number } = {}) {
  const qs = new URLSearchParams();
  if (params.q) qs.set("q", params.q);
  qs.set("page", String(params.page ?? 1));
  qs.set("limit", "20");
  return apiFetch<{ data: CatalogueRow[]; page: number; limit: number; total: number }>(`/catalogue?${qs}`, { auth: true });
}
