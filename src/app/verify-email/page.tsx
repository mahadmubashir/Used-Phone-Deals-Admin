"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import * as api from "@/lib/auth/admin-api";
import { ApiError } from "@/lib/api/http";
import { AuthFrame, authStyles as s } from "@/components/admin/auth-frame";

/** Confirms an email address from the emailed link (?token=) as soon as it opens. */
function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = React.useState<"working" | "done" | "failed">(token ? "working" : "failed");
  const [message, setMessage] = React.useState(token ? "" : "This link is missing its code.");

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .verifyEmail(token)
      .then(() => !cancelled && setState("done"))
      .catch((err) => {
        if (cancelled) return;
        setState("failed");
        setMessage(err instanceof ApiError ? err.message : "Could not reach the server.");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (state === "working") {
    return (
      <p className="flex items-center justify-center gap-2 text-sm text-fg-muted">
        <Loader2 className="size-4 animate-spin" /> Confirming your email address…
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5 text-center">
      <span
        className={`mx-auto grid size-12 place-items-center rounded-full ${
          state === "done" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
        }`}
      >
        {state === "done" ? <CheckCircle2 className="size-6" /> : <MailWarning className="size-6" />}
      </span>
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          {state === "done" ? "Email confirmed" : "That link did not work"}
        </h1>
        <p className="mt-2 text-sm text-fg-muted">
          {state === "done" ? "Thanks — you can sign in now." : `${message} Links expire and work once.`}
        </p>
      </div>
      <Link href="/" className={s.button}>
        Go to sign in
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthFrame>
      <React.Suspense fallback={<div className="h-64" />}>
        <VerifyEmail />
      </React.Suspense>
    </AuthFrame>
  );
}
