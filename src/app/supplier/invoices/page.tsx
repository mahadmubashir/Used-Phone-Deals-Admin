"use client";

import { PageHead } from "@/components/admin/page-head";
import { ActingForBar, useActingSupplier } from "@/components/admin/acting-supplier";
import { InvoiceList } from "@/components/invoices/invoice-views";

/** The supplier's commission invoices: one per parcel paid out. */
export default function SupplierInvoicesPage() {
  const acting = useActingSupplier();
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHead
        title="Invoices"
        description="The platform's commission on each sale, invoiced when that parcel's payment is released to you."
      />
      <ActingForBar acting={acting} id="acting-for" />
      {acting.blocked ? (
        <p className="rounded-panel border border-border bg-card px-5 py-10 text-center text-sm text-fg-muted">
          Choose a supplier above to see their invoices.
        </p>
      ) : (
        <InvoiceList
          supplierId={acting.supplierId}
          showSupplier={false}
          hrefFor={(id) => `/supplier/invoices/${id}${acting.supplierId ? `?supplierId=${acting.supplierId}` : ""}`}
        />
      )}
    </div>
  );
}
