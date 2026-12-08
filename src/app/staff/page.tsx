"use client";

import * as React from "react";
import { Loader2, UserPlus } from "lucide-react";
import { PageHead } from "@/components/admin/page-head";
import { StatusBadge } from "@/shared/components/badges";
import { Button } from "@/shared/components/primitives";
import { formatDateTime } from "@/shared/lib/format";
import { ApiError } from "@/lib/api/http";
import * as api from "@/lib/api/staff-invoices-api";
import type { StaffUser } from "@/lib/api/staff-invoices-api";

/**
 * CSR staff accounts. The Super Admin invites an agent by email (they set
 * their own password from the link), and can suspend or reactivate them.
 * Suspending ends every session the agent has open. CSR agents reach the case
 * queue and order lookup only, nothing else in the portal.
 */

const TONE = { ACTIVE: "success", PENDING: "warning", SUSPENDED: "danger" } as const;

const inputCls =
  "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm focus:border-primary focus:outline-none";

export default function StaffPage() {
  const [staff, setStaff] = React.useState<StaffUser[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ firstName: "", lastName: "", email: "" });

  const load = React.useCallback(async () => {
    try {
      const res = await api.listStaff("CSR");
      setStaff(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load staff.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function run(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(done);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not go through. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const input = { firstName: form.firstName.trim(), lastName: form.lastName.trim(), email: form.email.trim() };
    await run("invite", () => api.inviteCsr(input), `Invite sent to ${input.email}. They set their own password from the email.`);
    setForm({ firstName: "", lastName: "", email: "" });
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <PageHead
        title="CSR staff"
        description="Customer service agents. They work the case queue and look up orders; they cannot reach the catalogue, suppliers, reports or settings."
      />

      <form onSubmit={invite} className="flex flex-col gap-4 rounded-panel border border-border bg-card p-5">
        <h2 className="font-display text-base font-bold">Invite an agent</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">First name</span>
            <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Last name</span>
            <input required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Work email</span>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
          </label>
          <Button type="submit" loading={busy === "invite"}>
            <UserPlus className="size-4" /> Send invite
          </Button>
        </div>
      </form>

      {error && (
        <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-success/40 bg-success/10 px-4 py-3 text-sm font-medium text-success">{notice}</p>
      )}

      <section className="overflow-hidden rounded-panel border border-border bg-card">
        {loading ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-fg-muted">
            <Loader2 className="size-4 animate-spin" /> Loading staff…
          </p>
        ) : staff.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-fg-muted">No CSR agents yet. Invite one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs text-fg-muted">
              <tr>
                <th className="px-5 py-3 font-medium">Agent</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="hidden px-5 py-3 font-medium sm:table-cell">Last sign-in</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {staff.map((u) => (
                <tr key={u.id} className="border-b border-border last:border-0">
                  <td className="px-5 py-3">
                    <p className="font-medium">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="text-xs text-fg-muted">{u.email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge label={u.status.charAt(0) + u.status.slice(1).toLowerCase()} tone={TONE[u.status]} size="sm" />
                  </td>
                  <td className="hidden px-5 py-3 text-fg-muted sm:table-cell">
                    {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Not yet"}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {u.status === "SUSPENDED" ? (
                      <Button size="sm" variant="outline" loading={busy === u.id} onClick={() => run(u.id, () => api.reactivateUser(u.id), `${u.firstName} can sign in again.`)}>
                        Reactivate
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy === u.id}
                        onClick={() => {
                          const reason = window.prompt(`Suspend ${u.firstName}? They are signed out everywhere. Reason:`);
                          if (reason && reason.trim()) {
                            void run(u.id, () => api.suspendUser(u.id, reason.trim()), `${u.firstName} is suspended.`);
                          }
                        }}
                      >
                        Suspend
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
