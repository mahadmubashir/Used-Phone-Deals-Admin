"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import * as api from "@/lib/auth/admin-api";
import { ApiError } from "@/lib/api/http";
import { AuthFrame, authStyles as s } from "@/components/admin/auth-frame";

/**
 * Sets a password from the emailed link (?token=). Used for "forgot password"
 * and for new CSR invitations. Signs out every existing session.
 */
function ResetPassword() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirm) return setError("The two passwords do not match.");
    setBusy(true);
    setError(null);
    try {
      await api.resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-bold tracking-tight">This link is incomplete</h1>
        <p className="text-sm text-fg-muted">Open the link from your email again, or request a new one.</p>
        <Link href="/forgot-password" className={s.button}>
          Request a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-5 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-success/10 text-success">
          <CheckCircle2 className="size-6" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Password set</h1>
          <p className="mt-2 text-sm text-fg-muted">Sign in with your new password.</p>
        </div>
        <Link href="/" className={s.button}>
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Choose a password</h1>
        <p className="mt-1 text-sm text-fg-muted">At least 8 characters.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className={s.label}>
          New password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={s.field}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="confirm" className={s.label}>
          Confirm password
        </label>
        <input
          id="confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={s.field}
        />
      </div>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={s.button}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        Save password
      </button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthFrame>
      <React.Suspense fallback={<div className="h-64" />}>
        <ResetPassword />
      </React.Suspense>
    </AuthFrame>
  );
}
