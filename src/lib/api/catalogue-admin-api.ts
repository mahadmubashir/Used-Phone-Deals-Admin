/**
 * Master catalogue management (Module 3), Super Admin only.
 *
 * The Admin creates every listing: title, description, category, specs,
 * prices per grade and at least four photos. Suppliers only submit stock
 * against listings that exist. A listing goes live with Publish; the backend
 * refuses to publish one without four photos and a price.
 */
import { apiFetch, API_BASE, tokens, ApiError } from "./http";

export type Grade = "PREMIUM" | "EXCELLENT" | "GOOD" | "FAIR";
export const GRADES: Grade[] = ["PREMIUM", "EXCELLENT", "GOOD", "FAIR"];

export interface AdminListing {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  brand: string;
  model: string;
  categorySlug: string;
  categoryName: string;
  specs: Record<string, string | number>;
  whatsInTheBox: string[];
  vatScheme: "MARGIN" | "STANDARD";
  status: "DRAFT" | "PUBLISHED" | "PAUSED" | "ARCHIVED";
  isFeatured: boolean;
  featuredPosition: number | null;
  publishedAt: string | null;
  images: { id: string; url: string; alt: string; position: number }[];
}

export interface ListingInput {
  slug: string;
  title: string;
  description?: string;
  categorySlug: string;
  brand: string;
  model: string;
  specs?: Record<string, string>;
  whatsInTheBox?: string[];
  vatScheme: "MARGIN" | "STANDARD";
  isFeatured?: boolean;
}

export interface Category {
  slug: string;
  name: string;
}

export function listCategories() {
  return apiFetch<{ data: Category[] }>("/listings/categories");
}

export function getListing(id: string) {
  return apiFetch<{ listing: AdminListing; prices: { conditionGrade: Grade; pricePence: number }[] }>(
    `/catalogue/${encodeURIComponent(id)}`,
    { auth: true },
  );
}

export function createListing(input: ListingInput & { prices?: Partial<Record<Grade, number>> }) {
  return apiFetch<{ listing: AdminListing }>("/catalogue", { method: "POST", auth: true, body: JSON.stringify(input) });
}

export function updateListing(id: string, input: Partial<ListingInput>) {
  return apiFetch<{ listing: AdminListing }>(`/catalogue/${encodeURIComponent(id)}`, {
    method: "PATCH",
    auth: true,
    body: JSON.stringify(input),
  });
}

export function setPrices(id: string, prices: Partial<Record<Grade, number>>) {
  return apiFetch(`/catalogue/${encodeURIComponent(id)}/prices`, {
    method: "PUT",
    auth: true,
    body: JSON.stringify({ prices }),
  });
}

export function publish(id: string) {
  return apiFetch(`/catalogue/${encodeURIComponent(id)}/publish`, { method: "POST", auth: true });
}

export function unpublish(id: string) {
  return apiFetch(`/catalogue/${encodeURIComponent(id)}/unpublish`, { method: "POST", auth: true });
}

export function removeImage(id: string, imageId: string) {
  return apiFetch(`/catalogue/${encodeURIComponent(id)}/images/${encodeURIComponent(imageId)}`, {
    method: "DELETE",
    auth: true,
  });
}

/**
 * Photo URLs from S3/CloudFront are absolute. In local development the
 * storage driver writes into the storefront's public folder and returns a
 * relative /uploads/... path, which only the storefront serves.
 */
const STOREFRONT = process.env.NEXT_PUBLIC_STOREFRONT_URL ?? "http://localhost:3000";
export const photoUrl = (url: string) => (url.startsWith("/") ? `${STOREFRONT}${url}` : url);

/** Uploads one photo file. Multipart, so it bypasses the JSON helper. */
export async function uploadImage(id: string, file: File, alt?: string) {
  const form = new FormData();
  form.append("image", file);
  if (alt) form.append("alt", alt);
  const send = () =>
    fetch(`${API_BASE}/catalogue/${encodeURIComponent(id)}/images/upload`, {
      method: "POST",
      headers: tokens.access ? { authorization: `Bearer ${tokens.access}` } : {},
      body: form,
    });
  const res = await send();
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code ?? "UNKNOWN", body?.error?.message ?? "Upload failed");
  }
  return body as { image: { id: string; url: string } };
}

/**
 * The specs buyers filter on. Each is optional; fill in the ones that apply
 * to the category (Network status for phones, Compatibility for accessories).
 */
export const FILTER_SPECS: { key: string; label: string; hint: string }[] = [
  { key: "Storage", label: "Storage", hint: "e.g. 128GB" },
  { key: "RAM", label: "RAM", hint: "e.g. 8GB" },
  { key: "Network", label: "Network status", hint: "e.g. Unlocked" },
  { key: "Operating system", label: "Operating system", hint: "e.g. iOS, Android, macOS" },
  { key: "Compatibility", label: "Compatibility", hint: "Accessories: comma-separated, e.g. iPhone 14, iPhone 15" },
];
