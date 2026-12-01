"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import * as api from "@/lib/auth/admin-api";
import type { LoginResult } from "@/lib/auth/admin-api";
import { ApiError } from "@/lib/api/http";
import { useSession } from "@/lib/store/session";
import { AuthFrame, authStyles as s } from "./auth-frame";
import { GoogleButton, googleSignInEnabled } from "./google-button";

const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Could not reach the server.";

interface Challenge {
  token: string;
  sentTo?: string;
  /** Local development only: the API echoes the emailed code. */
  devCode?: string;
}

/**
 * Staff and supplier sign-in.
 *
 * Step 1 is a password or Google. The Super Admin then lands straight in (no
 * MFA in Phase 1). Suppliers and CSRs get step 2: a 6-digit code the API
 * emails them, valid for 10 minutes, with a resend after 30 seconds.
 */
export function LoginScreen() {
  const setUser = useSession((st) => st.setUser);

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [code, setCode] = React.useState("");
  const [challenge, setChallenge] = React.useState<Challenge | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await task();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function afterFirstStep(res: LoginResult) {
    if (res.mfaRequired && res.challengeToken) {
      setCode("");
      setChallenge({ token: res.challengeToken, sentTo: res.sentTo, devCode: res.dev?.code });
    } else if (res.user) {
      setUser(res.user);
    }
  }

  const submitPassword = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => afterFirstStep(await api.login(email, password)));
  };

  const signInWithGoogle = (idToken: string) =>
    void run(async () => afterFirstStep(await api.googleLogin(idToken)));

  const submitCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    void run(async () => setUser(await api.mfaVerify(challenge.token, code)));
  };

  const resend = () => {
    if (!challenge) return;
    void run(async () => {
      const res = await api.mfaResend(challenge.token);
      setChallenge({ ...challenge, sentTo: res.sentTo, devCode: res.dev?.code });
      setNotice("A new code is on its way. Earlier codes no longer work.");
    });
  };

  const startAgain = () => {
    setChallenge(null);
    setCode("");
    setError(null);
    setNotice(null);
  };

  return (
    <AuthFrame>
      {!challenge ? (
        <div className="flex flex-col gap-5">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-fg-muted">For suppliers and UsedPhoneDeals staff.</p>
          </div>

          {googleSignInEnabled && (
            <>
              {busy ? (
                <p className="flex h-11 items-center justify-center gap-2 text-sm text-fg-muted">
                  <Loader2 className="size-4 animate-spin" /> Checking…
                </p>
              ) : (
                <GoogleButton onCredential={signInWithGoogle} text="signin_with" />
              )}
              <div className="flex items-center gap-3 text-xs text-fg-subtle">
                <span className="h-px flex-1 bg-border" />
                or with email
                <span className="h-px flex-1 bg-border" />
              </div>
            </>
          )}

          <form onSubmit={submitPassword} className="flex flex-col gap-5">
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
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className={s.label}>
                  Password
                </label>
                <Link href="/forgot-password" className={`text-xs ${s.link}`}>
                  Forgot?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
              {busy ? "Checking…" : "Continue"}
            </button>
          </form>

          <p className="text-center text-sm text-fg-muted">
            Want to sell with us?{" "}
            <Link href="/apply" className={s.link}>
              Apply as a supplier
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={submitCode} className="flex flex-col gap-5">
          <div>
            <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
              <MailCheck className="size-5" />
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight">Check your email</h1>
            <p className="mt-1 text-sm text-fg-muted">
              We sent a 6-digit code to{" "}
              <span className="font-semibold text-foreground">{challenge.sentTo ?? "your email"}</span>. It
              expires in 10 minutes.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="code" className={s.label}>
              Sign-in code
            </label>
            <input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className={`${s.field} measure tracking-[0.3em]`}
            />
            {challenge.devCode && (
              <p className="text-xs text-fg-subtle">
                Local development — the code is <span className="measure font-semibold">{challenge.devCode}</span>
              </p>
            )}
          </div>

          {notice && <p className={s.notice}>{notice}</p>}
          {error && (
            <p role="alert" className={s.error}>
              {error}
            </p>
          )}

          <button type="submit" disabled={busy || code.length !== 6} className={s.button}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {busy ? "Verifying…" : "Verify and sign in"}
          </button>

          <div className="flex items-center justify-between text-xs">
            <button type="button" onClick={resend} disabled={busy} className={`focus-ring rounded-md ${s.link}`}>
              Send a new code
            </button>
            <button type="button" onClick={startAgain} className="focus-ring rounded-md font-semibold text-fg-muted hover:underline">
              Use a different account
            </button>
          </div>
        </form>
      )}
    </AuthFrame>
  );
}
