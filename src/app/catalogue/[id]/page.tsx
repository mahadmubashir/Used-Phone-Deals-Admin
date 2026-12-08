"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ImagePlus, Loader2, Plus, Trash2 } from "lucide-react";
import { PageHead } from "@/components/admin/page-head";
import { StatusBadge } from "@/shared/components/badges";
import { Button } from "@/shared/components/primitives";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/catalogue-admin-api";
import type { AdminListing, Grade } from "@/lib/api/catalogue-admin-api";

/**
 * Create or edit one master listing. /catalogue/new creates; /catalogue/<id>
 * edits. Details, filter specs, other specs, prices per grade and photos are
 * saved separately so a typo in one section never blocks another. Publishing
 * needs at least four photos and a price, and the backend enforces it.
 */

// The filter specs, plus the older names already used in the catalogue: a
// listing that says "Memory" keeps saying "Memory", and still filters as RAM.
const ALIASES: Record<string, string[]> = {
  Storage: ["Storage"],
  RAM: ["RAM", "Memory"],
  Network: ["Network", "Network status"],
  "Operating system": ["Operating system", "OS"],
  Compatibility: ["Compatibility", "Compatible with"],
};
const ALL_FILTER_KEYS = new Set(Object.values(ALIASES).flat());

const GRADE_LABEL: Record<Grade, string> = { PREMIUM: "Premium", EXCELLENT: "Excellent", GOOD: "Good", FAIR: "Fair" };

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120);

const inputCls =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none";

interface Form {
  title: string;
  slug: string;
  description: string;
  categorySlug: string;
  brand: string;
  model: string;
  vatScheme: "MARGIN" | "STANDARD";
  isFeatured: boolean;
  whatsInTheBox: string;
  filterSpecs: Record<string, { key: string; value: string }>;
  otherSpecs: { key: string; value: string }[];
  prices: Record<Grade, string>;
}

const EMPTY: Form = {
  title: "",
  slug: "",
  description: "",
  categorySlug: "",
  brand: "",
  model: "",
  vatScheme: "MARGIN",
  isFeatured: false,
  whatsInTheBox: "",
  filterSpecs: Object.fromEntries(Object.keys(ALIASES).map((k) => [k, { key: k, value: "" }])),
  otherSpecs: [],
  prices: { PREMIUM: "", EXCELLENT: "", GOOD: "", FAIR: "" },
};

function toForm(listing: AdminListing, prices: { conditionGrade: Grade; pricePence: number }[]): Form {
  const specs = listing.specs ?? {};
  const filterSpecs: Form["filterSpecs"] = {};
  for (const [canonical, names] of Object.entries(ALIASES)) {
    const existing = names.find((n) => specs[n] != null && specs[n] !== "");
    filterSpecs[canonical] = { key: existing ?? canonical, value: existing ? String(specs[existing]) : "" };
  }
  const priceMap = { ...EMPTY.prices };
  for (const p of prices) priceMap[p.conditionGrade] = (p.pricePence / 100).toFixed(2);
  return {
    title: listing.title,
    slug: listing.slug,
    description: listing.description ?? "",
    categorySlug: listing.categorySlug,
    brand: listing.brand,
    model: listing.model,
    vatScheme: listing.vatScheme,
    isFeatured: listing.isFeatured,
    whatsInTheBox: (listing.whatsInTheBox ?? []).join("\n"),
    filterSpecs,
    otherSpecs: Object.entries(specs)
      .filter(([k]) => !ALL_FILTER_KEYS.has(k))
      .map(([key, value]) => ({ key, value: String(value) })),
    prices: priceMap,
  };
}

function specsOf(form: Form): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { key, value } of Object.values(form.filterSpecs)) if (value.trim()) out[key] = value.trim();
  for (const { key, value } of form.otherSpecs) if (key.trim() && value.trim()) out[key.trim()] = value.trim();
  return out;
}

function pricesOf(form: Form): Partial<Record<Grade, number>> {
  const out: Partial<Record<Grade, number>> = {};
  for (const g of api.GRADES) {
    const v = form.prices[g].trim();
    if (v) out[g] = Math.round(Number(v) * 100);
  }
  return out;
}

export default function ListingEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === "new";

  const [form, setForm] = React.useState<Form>(EMPTY);
  const [listing, setListing] = React.useState<AdminListing | null>(null);
  const [categories, setCategories] = React.useState<api.Category[]>([]);
  const [loading, setLoading] = React.useState(!isNew);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [slugTouched, setSlugTouched] = React.useState(!isNew);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const load = React.useCallback(async () => {
    if (isNew) return;
    try {
      const res = await api.getListing(id);
      setListing(res.listing);
      setForm(toForm(res.listing, res.prices));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this listing.");
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  React.useEffect(() => {
    void load();
    api.listCategories().then((r) => setCategories(r.data)).catch(() => setCategories([]));
  }, [load]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function run(label: string, fn: () => Promise<unknown>, done: string) {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not save. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      title: form.title.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || undefined,
      categorySlug: form.categorySlug,
      brand: form.brand.trim(),
      model: form.model.trim(),
      vatScheme: form.vatScheme,
      specs: specsOf(form),
      whatsInTheBox: form.whatsInTheBox.split("\n").map((s) => s.trim()).filter(Boolean),
    };
    if (isNew) {
      await run(
        "details",
        async () => {
          const prices = pricesOf(form);
          const count = Object.keys(prices).length;
          if (count > 0 && count < 4) throw new ApiError(400, "PRICES", "Set a price for all four grades, or leave them all empty for now.");
          const res = await api.createListing({ ...body, ...(Object.keys(prices).length ? { prices } : {}) });
          router.replace(`/catalogue/${res.listing.id}`);
        },
        "Listing created as a draft. Add at least four photos, then publish.",
      );
    } else {
      await run("details", async () => {
        await api.updateListing(id, { ...body, isFeatured: form.isFeatured });
        await load();
      }, "Details saved.");
    }
  }

  async function savePrices() {
    const prices = pricesOf(form);
    if (Object.keys(prices).length < 4) {
      setError("Set a price for all four grades.");
      return;
    }
    await run("prices", () => api.setPrices(id, prices).then(load), "Prices saved.");
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    await run(
      "upload",
      async () => {
        for (const file of Array.from(files)) await api.uploadImage(id, file, form.title);
        await load();
      },
      `${files.length} photo${files.length === 1 ? "" : "s"} added.`,
    );
    if (fileRef.current) fileRef.current.value = "";
  }

  if (loading) {
    return (
      <p className="flex items-center justify-center gap-2 py-16 text-sm text-fg-muted">
        <Loader2 className="size-4 animate-spin" /> Loading listing…
      </p>
    );
  }

  const photos = listing?.images ?? [];
  const live = listing?.status === "PUBLISHED";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <Link href="/catalogue" className="inline-flex items-center gap-1.5 text-sm text-fg-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> Catalogue
      </Link>
      <PageHead
        title={isNew ? "New listing" : form.title || "Listing"}
        description={
          isNew
            ? "Create the master listing. Suppliers submit stock against it once it is published."
            : "Edit the master listing buyers see. Suppliers' stock attaches to it."
        }
      />

      {listing && (
        <div className="flex flex-wrap items-center gap-3 rounded-panel border border-border bg-card px-5 py-4">
          <StatusBadge label={listing.status} tone={live ? "success" : listing.status === "DRAFT" ? "warning" : "neutral"} />
          <span className="text-sm text-fg-muted">
            {photos.length} photo{photos.length === 1 ? "" : "s"}
            {photos.length < 4 && " (4 needed to publish)"}
          </span>
          <div className="ml-auto flex gap-2">
            {live ? (
              <Button
                variant="outline"
                size="sm"
                loading={busy === "publish"}
                onClick={() => {
                  if (window.confirm("Take this listing off the shop? Buyers will no longer see it.")) {
                    void run("publish", () => api.unpublish(id).then(load), "Listing taken off the shop.");
                  }
                }}
              >
                Unpublish
              </Button>
            ) : (
              <Button size="sm" loading={busy === "publish"} onClick={() => run("publish", () => api.publish(id).then(load), "Listing is live on the shop.")}>
                Publish
              </Button>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success">{notice}</p>
      )}

      <form onSubmit={saveDetails} className="flex flex-col gap-5 rounded-panel border border-border bg-card p-5">
        <h2 className="font-display text-base font-bold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Title</span>
            <input
              required
              value={form.title}
              onChange={(e) => {
                set("title", e.target.value);
                if (!slugTouched) set("slug", slugify(e.target.value));
              }}
              className={inputCls}
              placeholder="e.g. iPhone 14 128GB"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Web address</span>
            <input
              required
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", slugify(e.target.value));
              }}
              className={inputCls}
            />
            <span className="text-xs text-fg-muted">/p/{form.slug || "…"}</span>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Category</span>
            <select required value={form.categorySlug} onChange={(e) => set("categorySlug", e.target.value)} className={inputCls}>
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Brand</span>
            <input required value={form.brand} onChange={(e) => set("brand", e.target.value)} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Model</span>
            <input required value={form.model} onChange={(e) => set("model", e.target.value)} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">VAT scheme</span>
            <select value={form.vatScheme} onChange={(e) => set("vatScheme", e.target.value as Form["vatScheme"])} className={inputCls}>
              <option value="MARGIN">Margin scheme</option>
              <option value="STANDARD">Standard VAT</option>
            </select>
          </label>
          {!isNew && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input type="checkbox" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} />
              <span className="font-medium">Feature on the homepage</span>
            </label>
          )}
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Description</span>
            <textarea
              rows={4}
              maxLength={5000}
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">What&apos;s in the box (one per line)</span>
            <textarea
              rows={3}
              value={form.whatsInTheBox}
              onChange={(e) => set("whatsInTheBox", e.target.value)}
              placeholder={"Handset\nUSB-C cable"}
              className="rounded-lg border border-border bg-surface px-3 py-2 text-sm focus:border-primary focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <h3 className="text-sm font-bold">Filters buyers use</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {api.FILTER_SPECS.map((f) => (
              <label key={f.key} className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium">{f.label}</span>
                <input
                  value={form.filterSpecs[f.key]?.value ?? ""}
                  onChange={(e) =>
                    set("filterSpecs", {
                      ...form.filterSpecs,
                      [f.key]: { key: form.filterSpecs[f.key]?.key ?? f.key, value: e.target.value },
                    })
                  }
                  placeholder={f.hint}
                  className={inputCls}
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <h3 className="text-sm font-bold">Other specs</h3>
          {form.otherSpecs.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input
                aria-label="Spec name"
                value={s.key}
                onChange={(e) => set("otherSpecs", form.otherSpecs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}
                placeholder="e.g. Chip"
                className={inputCls + " max-w-48"}
              />
              <input
                aria-label="Spec value"
                value={s.value}
                onChange={(e) => set("otherSpecs", form.otherSpecs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                placeholder="e.g. A15 Bionic"
                className={inputCls}
              />
              <button
                type="button"
                aria-label="Remove spec"
                onClick={() => set("otherSpecs", form.otherSpecs.filter((_, j) => j !== i))}
                className="focus-ring rounded-lg px-2 text-fg-muted hover:text-destructive"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => set("otherSpecs", [...form.otherSpecs, { key: "", value: "" }])}
            className="focus-ring inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary"
          >
            <Plus className="size-4" /> Add a spec
          </button>
        </div>

        {isNew && (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <h3 className="text-sm font-bold">Prices for all four grades (optional now, required to publish)</h3>
            <PriceInputs form={form} set={set} />
          </div>
        )}

        <div>
          <Button type="submit" loading={busy === "details"}>
            {isNew ? "Create listing" : "Save details"}
          </Button>
        </div>
      </form>

      {!isNew && (
        <>
          <section className="flex flex-col gap-4 rounded-panel border border-border bg-card p-5">
            <h2 className="font-display text-base font-bold">Prices by grade</h2>
            <p className="text-sm text-fg-muted">What buyers pay for each condition grade. All four are needed.</p>
            <PriceInputs form={form} set={set} />
            <div>
              <Button type="button" loading={busy === "prices"} onClick={savePrices}>
                Save prices
              </Button>
            </div>
          </section>

          <section className="flex flex-col gap-4 rounded-panel border border-border bg-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold">Photos</h2>
              <span className="text-sm text-fg-muted">At least 4. The first is the main photo.</span>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map((p) => (
                <figure key={p.id} className="group relative overflow-hidden rounded-lg border border-border bg-surface-inset">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={api.photoUrl(p.url)} alt={p.alt || form.title} className="aspect-square w-full object-contain" />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => {
                      if (window.confirm("Remove this photo?")) {
                        void run("photo", () => api.removeImage(id, p.id).then(load), "Photo removed.");
                      }
                    }}
                    className="focus-ring absolute right-2 top-2 rounded-full bg-card/90 p-1.5 text-fg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </figure>
              ))}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy === "upload"}
                className="focus-ring flex aspect-square flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-fg-muted hover:bg-surface-inset"
              >
                {busy === "upload" ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                Add photos
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              hidden
              aria-label="Upload photos"
              onChange={(e) => void onFiles(e.target.files)}
            />
          </section>
        </>
      )}
    </div>
  );
}

function PriceInputs({ form, set }: { form: Form; set: <K extends keyof Form>(key: K, value: Form[K]) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-4">
      {api.GRADES.map((g) => (
        <label key={g} className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">{GRADE_LABEL[g]}</span>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted">£</span>
            <input
              inputMode="decimal"
              value={form.prices[g]}
              onChange={(e) => set("prices", { ...form.prices, [g]: e.target.value.replace(/[^0-9.]/g, "") })}
              className={inputCls + " pl-7 tabular-nums"}
              placeholder="0.00"
            />
          </div>
        </label>
      ))}
    </div>
  );
}
