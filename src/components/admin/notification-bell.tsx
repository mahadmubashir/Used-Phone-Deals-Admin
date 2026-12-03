"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import * as api from "@/lib/api/notifications-api";
import type { PortalNotification } from "@/lib/api/notifications-api";

const POLL_MS = 60_000;
const DOT: Record<PortalNotification["severity"], string> = {
  INFO: "bg-primary",
  SUCCESS: "bg-success",
  WARNING: "bg-warning",
  ERROR: "bg-destructive",
};

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/**
 * The in-app notification centre for suppliers, CSRs and the Super Admin:
 * new orders to confirm, returns needing action, approvals, payouts. Checks
 * for new ones every minute while the portal is open.
 */
export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [items, setItems] = React.useState<PortalNotification[] | null>(null);
  const [unread, setUnread] = React.useState(0);
  const ref = React.useRef<HTMLDivElement>(null);

  const load = React.useCallback(async () => {
    try {
      const res = await api.listNotifications(10);
      setItems(res.data);
      setUnread(res.unread);
    } catch {
      setItems((current) => current ?? []);
    }
  }, []);

  React.useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  async function openItem(n: PortalNotification) {
    if (!n.readAt) {
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      void api.markNotificationRead(n.id).catch(() => undefined);
    }
    setOpen(false);
    if (n.href) router.push(n.href);
  }

  async function readAll() {
    setItems((list) => list?.map((x) => ({ ...x, readAt: x.readAt ?? new Date().toISOString() })) ?? null);
    setUnread(0);
    await api.markAllNotificationsRead().catch(() => undefined);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void load();
        }}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="focus-ring relative grid size-10 place-items-center rounded-lg text-fg-muted hover:bg-surface-inset hover:text-foreground"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-panel border border-border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-display text-sm font-bold">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={readAll} className="text-xs font-semibold text-primary hover:underline">
                Mark all read
              </button>
            )}
          </div>
          {items === null ? (
            <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-fg-muted">
              <Loader2 className="size-4 animate-spin" /> Loading…
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-fg-muted">No notifications yet.</p>
          ) : (
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openItem(n)}
                    className={cn("flex w-full gap-3 px-4 py-3 text-left hover:bg-surface-inset", !n.readAt && "bg-primary/5")}
                  >
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", n.readAt ? "bg-border" : DOT[n.severity])} />
                    <span className="min-w-0">
                      <span className={cn("block text-sm", !n.readAt && "font-semibold")}>{n.title}</span>
                      <span className="mt-0.5 line-clamp-2 block text-xs text-fg-muted">{n.body}</span>
                      <span className="mt-1 block text-[11px] text-fg-subtle">{ago(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
