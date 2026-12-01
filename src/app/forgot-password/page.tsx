"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import * as api from "@/lib/auth/admin-api";
import { ApiError } from "@/lib/api/http";
import { AuthFrame, authStyles as s } from "@/components/admin/auth-frame";

/** Emails a reset link. The API answers the same whether or not the email exists. */
export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [sent, setSent] = React.useState(false);
  const [devToken, setDevToken] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.forgotPassword(email);
      setDevToken(res.dev?.resetToken ?? null);
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthFrame>
      {sent ? (
        <div className="flex flex-col gap-4">
          <h1 className="font-display text-2xl font-bold tracking-tight">Check your email</h1>
          <p className="text-sm text-fg-muted">
            If {email} has an account, we have sent a link to choose a new password. It works
            once and expires in an hour.
          </p>
          {devToken && (
            <Link href={`/reset-password?token=${encodeURIComponent(devToken)}`} className={`text-xs ${s.link}`}>
              Local development — open the reset link
            </Link>
          )}
          <Link href="/" className={s.button}>
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Reset your password</h1>
            <p className="mt-1 text-sm text-fg-muted">
              Enter the email you sign in with and we will send you a link.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="email" className={s.label}>
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
            Send reset link
          </button>
          <Link href="/" className={`text-center text-sm ${s.link}`}>
            Back to sign in
          </Link>
        </form>
      )}
    </AuthFrame>
  );
}
