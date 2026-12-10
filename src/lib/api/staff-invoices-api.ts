/**
 * CSR staff accounts (Super Admin) and platform commission invoices
 * (Super Admin: every supplier; supplier: their own).
 */
import { apiFetch } from "./http";

// ─── CSR staff ──────────────────────────────────────────────────────────────

export interface StaffUser {
  id: string;
  role: "CSR" | "SUPER_ADMIN";
  email: string;
  firstName: string;
  lastName: string;
  status: "ACTIVE" | "PENDING" | "SUSPENDED";
  lastLoginAt: string | null;
  createdAt: string;
}

export function listStaff(role: "CSR" | "SUPER_ADMIN" = "CSR") {
  return apiFetch<{ data: StaffUser[]; total: number }>(`/users?role=${role}&limit=100`, { auth: true });
}

/** Creates the CSR login and emails them a link to set their password. */
export function inviteCsr(input: { email: string; firstName: string; lastName: string; phone?: string }) {
  return apiFetch<{ user: StaffUser }>("/users/csr", { method: "POST", auth: true, body: JSON.stringify(input) });
}

export function suspendUser(id: string, reason: string) {
  return apiFetch(`/users/${id}/suspend`, { method: "POST", auth: true, body: JSON.stringify({ reason }) });
}

export function reactivateUser(id: string) {
  return apiFetch(`/users/${id}/reactivate`, { method: "POST", auth: true });
}

// ─── Commission invoices ────────────────────────────────────────────────────

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  supplier?: { id: string; businessName: string };
  subOrderReference: string;
  orderReference: string;
  grossSalePence: number;
  commissionNetPence: number;
  commissionVatPence: number;
  commissionTotalPence: number;
}

export interface InvoiceDetail extends InvoiceRow {
  issuer: { name: string; address: string; vatNumber: string | null; email?: string };
  vatPercent: number;
  supplier: {
    id: string;
    businessName: string;
    vatNumber: string | null;
    companiesHouseNumber: string | null;
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    postcode: string;
  };
  orderPlacedAt: string | null;
  deliveredAt: string | null;
  items: { title: string; conditionGrade: string; quantity: number; lineTotalPence: number; commissionRatePercent: number; commissionPence: number }[];
  refundedPence: number;
  releasedAt: string | null;
  payoutPence: number | null;
  stripeTransferId: string | null;
}

export function listInvoices(params: { supplierId?: string | null; page?: number } = {}) {
  const qs = new URLSearchParams({ page: String(params.page ?? 1), limit: "25" });
  if (params.supplierId) qs.set("supplierId", params.supplierId);
  return apiFetch<{
    data: InvoiceRow[];
    total: number;
    totals: { grossSalePence: number; commissionNetPence: number; commissionVatPence: number };
  }>(`/payments/invoices?${qs}`, { auth: true });
}

export function getInvoice(id: string, supplierId?: string | null) {
  const qs = supplierId ? `?supplierId=${encodeURIComponent(supplierId)}` : "";
  return apiFetch<{ invoice: InvoiceDetail }>(`/payments/invoices/${encodeURIComponent(id)}${qs}`, { auth: true });
}
