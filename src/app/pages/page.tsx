"use client";

import * as React from "react";
import { FileText, Check } from "lucide-react";
import { PageHead } from "@/components/admin/page-head";
import { Button, LoadingState, ErrorState, Field } from "@/shared/components/primitives";
import { formatDateTime } from "@/shared/lib/format";
import * as data from "@/lib/api/admin-data";
import { ApiError } from "@/lib/api/http";
import { isComingSoon } from "@/lib/launch";
import { AvailableSoon } from "@/components/admin/available-soon";

/** The static-page API (/admin/pages) is not live yet. */
export default function PagesRoute() {
  if (isComingSoon("admin:pages")) return <AvailableSoon title="Site pages" />;
  return <PagesEditor />;
}

/** Module 9b — the storefront's static pages, edited here and served from the
 *  database. Every save keeps a revision of what it replaced. */
function PagesEditor() {
  const [pages, setPages] = React.useState<data.StaticPageRow[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [slug, setSlug] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setError(null);
    try {
      const res = await data.listPages();
      setPages(res.pages);
      if (res.pages.length && !slug) select(res.pages[0]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the pages.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  function select(p: data.StaticPageRow) {
    setSlug(p.slug);
    setTitle(p.title);
    setBody(p.body ?? "");
    setSaved(false);
    setSaveError(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!slug) return;
    setBusy(true);
    setSaved(false);
    setSaveError(null);
    try {
      await data.savePage(slug, { title, body });
      setSaved(true);
      const res = await data.listPages();
      setPages(res.pages);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Could not save the page.");
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState title="Pages unavailable" message={error} onRetry={load} />;
  if (!pages) return <LoadingState label="Loading the pages…" />;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead
        title="Site pages"
        description="About, terms, policies — served to the storefront from here. Saving keeps a revision of the previous version."
      />
      <div className="grid gap-4 md:grid-cols-[240px_1fr]">
        <nav aria-label="Pages" className="flex flex-col gap-1">
          {pages.map((p) => (
            <button
              key={p.slug}
              onClick={() => select(p)}
              className={
                "flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors " +
                (slug === p.slug ? "bg-primary text-primary-foreground" : "text-fg-muted hover:bg-surface-inset hover:text-foreground")
              }
            >
              <FileText className="size-4 shrink-0" />
              <span className="min-w-0 truncate">{p.title}</span>
            </button>
          ))}
        </nav>

        <form onSubmit={save} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
          <Field id="pg-title" label="Title">
            <input
              id="pg-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none"
            />
          </Field>
          <Field id="pg-body" label="Body (markdown)">
            <textarea
              id="pg-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={22}
              className="w-full rounded-lg border border-border bg-surface p-3 font-mono text-sm leading-relaxed focus:border-primary focus:outline-none"
            />
          </Field>
          <div className="flex items-center gap-3">
            <Button disabled={busy || !slug}>Save page</Button>
            {saved && (
              <span className="flex items-center gap-1 text-sm font-semibold text-[var(--success,#15803d)]">
                <Check className="size-4" /> Saved — revision kept
              </span>
            )}
            {saveError && <span className="text-sm text-[var(--destructive,#b91c1c)]">{saveError}</span>}
            {slug && (
              <span className="ml-auto text-xs text-fg-subtle">
                {pages.find((p) => p.slug === slug)?.updatedAt
                  ? `Last saved ${formatDateTime(pages.find((p) => p.slug === slug)!.updatedAt!)}`
                  : ""}
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
