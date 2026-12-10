"use client";

import * as React from "react";
import { useParams, useSearchParams } from "next/navigation";
import { InvoiceDocument } from "@/components/invoices/invoice-views";

function SupplierInvoice() {
  const { id } = useParams<{ id: string }>();
  const supplierId = useSearchParams().get("supplierId");
  return <InvoiceDocument id={id} supplierId={supplierId} backHref="/supplier/invoices" />;
}

export default function SupplierInvoicePage() {
  return (
    <React.Suspense>
      <SupplierInvoice />
    </React.Suspense>
  );
}
