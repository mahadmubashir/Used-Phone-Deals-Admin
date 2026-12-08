"use client";

import { PageHead } from "@/components/admin/page-head";
import { InvoiceList } from "@/components/invoices/invoice-views";

/** Every supplier's commission invoices (Super Admin). */
export default function AdminInvoicesPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHead
        title="Commission invoices"
        description="One per parcel, issued when its payment is released to the supplier. Each states the commission the platform kept."
      />
      <InvoiceList showSupplier hrefFor={(id) => `/invoices/${id}`} />
    </div>
  );
}
