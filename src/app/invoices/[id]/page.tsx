"use client";

import { useParams } from "next/navigation";
import { InvoiceDocument } from "@/components/invoices/invoice-views";

export default function AdminInvoicePage() {
  const { id } = useParams<{ id: string }>();
  return <InvoiceDocument id={id} backHref="/invoices" />;
}
