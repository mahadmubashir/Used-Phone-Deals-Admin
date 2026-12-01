/**
 * Production API coverage — the one switch for screens that shipped ahead of
 * their service.
 *
 * The portal was written against the full platform API, but production mounts
 * a subset of it (see Used-Phone-Deals-BK, src/routes/index.js). A section
 * listed here has no live endpoints behind it yet: it is dropped from the
 * navigation and its route renders an "available soon" notice instead of a
 * screen that can only error.
 *
 * Re-enabling a module when its API ships is one edit: delete its line below.
 * The screens themselves are finished and untouched.
 */
import type { PortalSection } from "@/shared";

export const COMING_SOON_SECTIONS: readonly PortalSection[] = [
  "admin:home", // needs /admin/dashboard and /payments/escrow
  "admin:orders", // needs /admin/orders
  "admin:buyers", // needs /admin/buyers
  "admin:reports", // needs /admin/reports/*.csv
  "admin:pages", // needs /admin/pages
  "csr:queue", // needs /csr/cases and /csr/returns
  "csr:orders", // same screen as admin:orders
];

export function isComingSoon(section: PortalSection): boolean {
  return COMING_SOON_SECTIONS.includes(section);
}
