"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Printer } from "lucide-react";
import { formatPrice, formatDate } from "@/shared/lib/format";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/staff-invoices-api";
import type { InvoiceDetail, InvoiceRow } from "@/lib/api/staff-invoices-api";

/**
 * Platform commission invoices, shared by the Super Admin (/invoices, every
 * supplier) and the supplier (/supplier/invoices, their own). One invoice per
 * parcel, issued when its escrow is paid out: it states the commission the
 * platform kept from that sale.
 */

export function InvoiceList({
  supplierId,
  showSupplier,
  hrefFor,
}: {
  supplierId?: string | null;
  showSupplier: boolean;
  hrefFor: (id: string) => string;
}) {
  const [rows, setRows] = React.useState<InvoiceRow[]>([]);
  const [totals, setTotals] = React.useState<{ grossSalePence: number; commissionNetPence: number; commissionVatPence: number } | null>(null);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    api
      .listInvoices({ supplierId, page })
      .then((res) => {
        if (cancelled) return;
        setRows(res.data);
        setTotals(res.totals);
        setTotal(res.total);
        setError(null);
      })
      .catch((err) => !cancelled && setError(err instanceof ApiError ? err.message : "Could not load invoices."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [supplierId, page]);

  if (loading) {
    return (
      <p className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
        <Loader2 className="size-4 animate-spin" /> Loading invoices…
      </p>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
        {error}
      </p>
    );
  }

  const pages = Math.max(1, Math.ceil(total / 25));
  return (
    <div className="flex flex-col gap-4">
      {totals && (
        <dl className="grid gap-3 sm:grid-cols-3">
          {[
            ["Invoices", String(total)],
            ["Sales invoiced", formatPrice(totals.grossSalePence)],
            ["Commission", formatPrice(totals.commissionNetPence + totals.commissionVatPence)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-panel border border-border bg-card px-5 py-4">
              <dt className="text-xs text-fg-muted">{k}</dt>
              <dd className="mt-1 font-display text-xl font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <section className="overflow-hidden rounded-panel border border-border bg-card">
        {rows.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-fg-muted">
            No invoices yet. One is issued for each parcel when its payment is released, after the 30-day return window.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs text-fg-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Invoice</th>
                {showSupplier && <th className="hidden px-5 py-3 font-medium md:table-cell">Supplier</th>}
                <th className="hidden px-5 py-3 font-medium sm:table-cell">Issued</th>
                <th className="px-5 py-3 text-right font-medium">Sale</th>
                <th className="px-5 py-3 text-right font-medium">Commission</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0 hover:bg-surface-inset">
                  <td className="px-5 py-3">
                    <Link href={hrefFor(r.id)} className="font-medium underline-offset-2 hover:underline">
                      {r.invoiceNumber}
                    </Link>
                    <p className="text-xs text-fg-muted">Order {r.orderReference}</p>
                  </td>
                  {showSupplier && <td className="hidden px-5 py-3 md:table-cell">{r.supplier?.businessName}</td>}
                  <td className="hidden px-5 py-3 text-fg-muted sm:table-cell">{formatDate(r.issuedAt)}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{formatPrice(r.grossSalePence)}</td>
                  <td className="px-5 py-3 text-right font-medium tabular-nums">{formatPrice(r.commissionTotalPence)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50">
            Previous
          </button>
          <span className="text-fg-muted">
            Page {page} of {pages}
          </span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-50">
            Next
          </button>
        </div>
      )}
    </div>
  );
}

/** The printable invoice. "Print or save as PDF" uses the browser's print. */
export function InvoiceDocument({ id, supplierId, backHref }: { id: string; supplierId?: string | null; backHref: string }) {
  const [inv, setInv] = React.useState<InvoiceDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    api
      .getInvoice(id, supplierId)
      .then((r) => setInv(r.invoice))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load this invoice."));
  }, [id, supplierId]);

  if (error) {
    return (
      <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
        {error}
      </p>
    );
  }
  if (!inv) {
    return (
      <p className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
        <Loader2 className="size-4 animate-spin" /> Loading invoice…
      </p>
    );
  }

  const s = inv.supplier;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between print:hidden">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-foreground">
          <ArrowLeft className="size-4" /> Invoices
        </Link>
        <button
          onClick={() => window.print()}
          className="focus-ring inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
        >
          <Printer className="size-4" /> Print or save as PDF
        </button>
      </div>

      <article className="flex flex-col gap-8 rounded-panel border border-border bg-white p-8 text-sm text-slate-900 print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-6">
          <div>
            <h1 className="font-display text-2xl font-bold">Commission invoice</h1>
            <p className="mt-1 text-slate-600">{inv.invoiceNumber}</p>
          </div>
          <div className="text-right">
            <p className="font-semibold">{inv.issuer.name}</p>
            <p className="text-slate-600">{inv.issuer.address}</p>
            {inv.issuer.vatNumber && <p className="text-slate-600">VAT {inv.issuer.vatNumber}</p>}
            {inv.issuer.email && <p className="text-slate-600">{inv.issuer.email}</p>}
          </div>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-slate-500">Billed to</p>
            <p className="mt-1 font-semibold">{s.businessName}</p>
            <p className="text-slate-600">
              {s.addressLine1}
              {s.addressLine2 ? `, ${s.addressLine2}` : ""}
            </p>
            <p className="text-slate-600">
              {s.city} {s.postcode}
            </p>
            {s.vatNumber && <p className="text-slate-600">VAT {s.vatNumber}</p>}
            {s.companiesHouseNumber && <p className="text-slate-600">Company {s.companiesHouseNumber}</p>}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:text-right">
            <dt className="text-slate-500">Issued</dt>
            <dd>{formatDate(inv.issuedAt)}</dd>
            <dt className="text-slate-500">Order</dt>
            <dd>{inv.orderReference}</dd>
            <dt className="text-slate-500">Parcel</dt>
            <dd>{inv.subOrderReference}</dd>
            {inv.deliveredAt && (
              <>
                <dt className="text-slate-500">Delivered</dt>
                <dd>{formatDate(inv.deliveredAt)}</dd>
              </>
            )}
          </dl>
        </div>

        <table className="w-full">
          <thead className="border-b border-slate-300 text-left text-xs text-slate-500">
            <tr>
              <th className="py-2 font-medium">Item sold</th>
              <th className="py-2 text-right font-medium">Sale</th>
              <th className="py-2 text-right font-medium">Rate</th>
              <th className="py-2 text-right font-medium">Commission</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((it, i) => (
              <tr key={i} className="border-b border-slate-200">
                <td className="py-2">
                  {it.title} <span className="text-slate-500">({it.conditionGrade.charAt(0) + it.conditionGrade.slice(1).toLowerCase()}{it.quantity > 1 ? ` × ${it.quantity}` : ""})</span>
                </td>
                <td className="py-2 text-right tabular-nums">{formatPrice(it.lineTotalPence)}</td>
                <td className="py-2 text-right tabular-nums">{it.commissionRatePercent}%</td>
                <td className="py-2 text-right tabular-nums">{formatPrice(it.commissionPence)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ml-auto grid w-full max-w-xs grid-cols-2 gap-y-1.5 tabular-nums">
          {inv.refundedPence > 0 && (
            <>
              <dt className="text-slate-500">Refunded to buyer</dt>
              <dd className="text-right">−{formatPrice(inv.refundedPence)}</dd>
            </>
          )}
          <dt className="text-slate-500">Sale kept</dt>
          <dd className="text-right">{formatPrice(inv.grossSalePence)}</dd>
          <dt className="text-slate-500">Commission (net)</dt>
          <dd className="text-right">{formatPrice(inv.commissionNetPence)}</dd>
          <dt className="text-slate-500">VAT{inv.vatPercent ? ` (${inv.vatPercent}%)` : ""}</dt>
          <dd className="text-right">{inv.vatPercent ? formatPrice(inv.commissionVatPence) : "Not charged"}</dd>
          <dt className="border-t border-slate-300 pt-1.5 font-semibold">Commission total</dt>
          <dd className="border-t border-slate-300 pt-1.5 text-right font-semibold">{formatPrice(inv.commissionTotalPence)}</dd>
          {inv.payoutPence != null && (
            <>
              <dt className="text-slate-500">Paid to you</dt>
              <dd className="text-right">{formatPrice(inv.payoutPence)}</dd>
            </>
          )}
        </dl>

        <p className="text-xs text-slate-500">
          The commission was deducted from the sale before payout{inv.releasedAt ? ` on ${formatDate(inv.releasedAt)}` : ""}. Nothing further is
          due.{inv.stripeTransferId ? ` Payment reference ${inv.stripeTransferId}.` : ""}
        </p>
      </article>
    </div>
  );
}
