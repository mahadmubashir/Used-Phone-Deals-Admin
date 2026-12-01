"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import * as api from "@/lib/auth/admin-api";
import { ApiError } from "@/lib/api/http";
import { AuthFrame, authStyles as s } from "@/components/admin/auth-frame";
import { GoogleButton, googleSignInEnabled } from "@/components/admin/google-button";

/**
 * Public supplier application (Module 2). Creates a PENDING supplier that an
 * administrator reviews; the applicant is emailed the decision. They can
 * apply with Google instead of choosing a password, and then sign in with
 * Google — an emailed code is still asked for at every sign-in.
 */

// Shown in place of the API's field paths in validation errors.
const FIELD_LABELS: Record<string, string> = {
  "contact.firstName": "First name",
  "contact.lastName": "Last name",
  "contact.email": "Email",
  "contact.phone": "Phone",
  "contact.password": "Password",
  "business.businessName": "Business name",
  "business.vatNumber": "VAT number",
  "business.companiesHouseNumber": "Companies House number",
  "address.line1": "Address",
  "address.city": "Town or city",
  "address.postcode": "Postcode",
  "address.dispatchPostcode": "Dispatch postcode",
  "bankAccount.accountHolderName": "Account holder name",
  "bankAccount.sortCode": "Sort code",
  "bankAccount.accountNumber": "Account number",
};

function friendly(err: unknown) {
  if (!(err instanceof ApiError)) return "Could not reach the server.";
  const [path, ...rest] = err.message.split(": ");
  return FIELD_LABELS[path] && rest.length ? `${FIELD_LABELS[path]}: ${rest.join(": ")}` : err.message;
}

interface GoogleProfile {
  email: string | null;
  firstName: string;
  lastName: string;
}

/**
 * Reads the name and email inside a Google ID token, to show and prefill
 * (the API checks the token itself). Google does not include a phone number.
 */
function profileFromToken(idToken: string): GoogleProfile {
  try {
    const base64 = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return {
      email: payload.email ?? null,
      firstName: payload.given_name ?? "",
      lastName: payload.family_name ?? "",
    };
  } catch {
    return { email: null, firstName: "", lastName: "" };
  }
}

const EMPTY = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  businessName: "",
  vatNumber: "",
  companiesHouseNumber: "",
  line1: "",
  line2: "",
  city: "",
  county: "",
  postcode: "",
  dispatchPostcode: "",
  accountHolderName: "",
  sortCode: "",
  accountNumber: "",
};

export default function ApplyPage() {
  const [form, setForm] = React.useState(EMPTY);
  const [google, setGoogle] = React.useState<{ idToken: string; email: string | null } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitted, setSubmitted] = React.useState(false);

  const opt = (v: string) => v.trim() || undefined;

  // Signing up with Google fills in the name; anything already typed is kept.
  function fillFromGoogle(idToken: string) {
    const profile = profileFromToken(idToken);
    setGoogle({ idToken, email: profile.email });
    setForm((f) => ({
      ...f,
      firstName: f.firstName || profile.firstName,
      lastName: f.lastName || profile.lastName,
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.applyAsSupplier({
        contact: {
          firstName: form.firstName,
          lastName: form.lastName,
          phone: form.phone,
          ...(google ? { googleIdToken: google.idToken } : { email: form.email, password: form.password }),
        },
        business: {
          businessName: form.businessName,
          vatNumber: opt(form.vatNumber),
          companiesHouseNumber: opt(form.companiesHouseNumber),
        },
        address: {
          line1: form.line1,
          line2: opt(form.line2),
          city: form.city,
          county: opt(form.county),
          postcode: form.postcode,
          dispatchPostcode: opt(form.dispatchPostcode),
        },
        bankAccount: {
          accountHolderName: form.accountHolderName,
          sortCode: form.sortCode,
          accountNumber: form.accountNumber,
        },
      });
      setSubmitted(true);
    } catch (err) {
      setError(friendly(err));
      // A Google token is valid for about an hour; ask for a fresh one if it lapsed.
      if (err instanceof ApiError && err.code === "INVALID_GOOGLE_TOKEN") setGoogle(null);
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <AuthFrame>
        <div className="flex flex-col gap-5 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="size-6" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Application received</h1>
            <p className="mt-2 text-sm text-fg-muted">
              We will review it and email you with our decision. You can sign in at any time to
              see where it is.
            </p>
          </div>
          <Link href="/" className={s.button}>
            Go to sign in
          </Link>
        </div>
      </AuthFrame>
    );
  }

  const field = (key: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={key} className={s.label}>
        {label}
        {!props.required && <span className="font-normal text-fg-subtle"> (optional)</span>}
      </label>
      <input
        id={key}
        value={form[key]}
        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
        className={s.field}
        {...props}
      />
    </div>
  );

  const section = "flex flex-col gap-4 rounded-2xl border border-border bg-card p-5";
  const heading = "font-display text-lg font-bold tracking-tight";

  return (
    <AuthFrame wide>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">Apply to sell with UsedPhoneDeals</h1>
          <p className="mt-2 text-sm text-fg-muted">
            We review every supplier. Customers buy from UsedPhoneDeals.com — your business is never
            shown to them — and you fulfil the orders we send you. Already applied?{" "}
            <Link href="/" className={s.link}>
              Sign in
            </Link>
          </p>
        </div>

        <section className={section}>
          <h2 className={heading}>Your sign-in</h2>
          {google ? (
            <p className={s.notice}>
              You will sign in with Google as <span className="font-semibold">{google.email ?? "your Google account"}</span>.{" "}
              <button type="button" onClick={() => setGoogle(null)} className="font-semibold underline">
                Use an email and password instead
              </button>
            </p>
          ) : (
            <>
              {googleSignInEnabled && (
                <>
                  <GoogleButton
                    text="signup_with"
                    onCredential={fillFromGoogle}
                  />
                  <div className="flex items-center gap-3 text-xs text-fg-subtle">
                    <span className="h-px flex-1 bg-border" />
                    or choose a password
                    <span className="h-px flex-1 bg-border" />
                  </div>
                </>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {field("email", "Email", { type: "email", autoComplete: "email", required: true })}
                {field("password", "Password", { type: "password", autoComplete: "new-password", required: true, minLength: 8 })}
              </div>
            </>
          )}
          <p className="text-xs text-fg-subtle">Every sign-in is confirmed with a code we email you.</p>
        </section>

        <section className={section}>
          <h2 className={heading}>Contact</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("firstName", "First name", { autoComplete: "given-name", required: true })}
            {field("lastName", "Last name", { autoComplete: "family-name", required: true })}
            {field("phone", "Phone", { type: "tel", autoComplete: "tel", required: true })}
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>Business</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("businessName", "Business name", { autoComplete: "organization", required: true })}
            {field("vatNumber", "VAT number", { placeholder: "GB123456789" })}
            {field("companiesHouseNumber", "Companies House number", { placeholder: "12345678" })}
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>Registered address</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{field("line1", "Address", { autoComplete: "address-line1", required: true })}</div>
            <div className="sm:col-span-2">{field("line2", "Address line 2", { autoComplete: "address-line2" })}</div>
            {field("city", "Town or city", { autoComplete: "address-level2", required: true })}
            {field("county", "County")}
            {field("postcode", "Postcode", { autoComplete: "postal-code", required: true })}
            {field("dispatchPostcode", "Dispatch postcode, if different", {})}
          </div>
        </section>

        <section className={section}>
          <h2 className={heading}>Bank account for payouts</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{field("accountHolderName", "Account holder name", { required: true })}</div>
            {field("sortCode", "Sort code", { inputMode: "numeric", placeholder: "20-00-00", required: true })}
            {field("accountNumber", "Account number", { inputMode: "numeric", placeholder: "12345678", required: true })}
          </div>
          <p className="text-xs text-fg-subtle">Stored encrypted. Only the last four digits are ever shown.</p>
        </section>

        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}

        <button type="submit" disabled={busy} className={`${s.button} self-start`}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {busy ? "Sending…" : "Submit application"}
        </button>
      </form>
    </AuthFrame>
  );
}
