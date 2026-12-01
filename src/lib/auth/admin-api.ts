/**
 * Staff authentication and the Module 2 supplier workflow.
 *
 * Suppliers and staff both sign in here; the API decides what each may do.
 * Suppliers and CSRs then enter a 6-digit code the API emails them (MFA), so
 * the first step can return a challenge instead of a session. The Super Admin
 * has no MFA in Phase 1 and gets a session straight away.
 */
import { apiFetch, tokens } from "@/lib/api/http";

export type StaffRole = "SUPPLIER" | "CSR" | "SUPER_ADMIN";

export interface StaffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  status: string;
  emailVerified?: boolean;
  mfaEnabled: boolean;
}

export interface LoginResult {
  user?: StaffUser;
  /** Present when the account must enter the emailed code first. */
  mfaRequired?: boolean;
  challengeToken?: string;
  /** Masked address the code went to, e.g. "s•••@example.com". */
  sentTo?: string;
  /** Local development only (DEV_SHOW_EMAIL_CODES): the emailed code. */
  dev?: { code?: string };
}

type SessionResponse = LoginResult & { accessToken?: string; refreshToken?: string };

function keep(res: SessionResponse): LoginResult {
  if (res.accessToken) tokens.set(res.accessToken, res.refreshToken ?? null);
  return res;
}

export async function login(email: string, password: string): Promise<LoginResult> {
  return keep(
    await apiFetch<SessionResponse>("/auth/admin/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  );
}

/** First step with Google instead of a password. Existing accounts only. */
export async function googleLogin(idToken: string): Promise<LoginResult> {
  return keep(
    await apiFetch<SessionResponse>("/auth/admin/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    }),
  );
}

/** Second step: the 6-digit code from the email. */
export async function mfaVerify(challengeToken: string, code: string): Promise<StaffUser> {
  const res = await apiFetch<{ user: StaffUser; accessToken: string; refreshToken?: string }>(
    "/auth/admin/mfa/verify",
    { method: "POST", body: JSON.stringify({ challengeToken, code }) },
  );
  tokens.set(res.accessToken, res.refreshToken ?? null);
  return res.user;
}

/** Emails a fresh code for the same sign-in (not within 30 s of the last). */
export async function mfaResend(challengeToken: string) {
  return apiFetch<{ message: string; sentTo: string; dev?: { code?: string } }>(
    "/auth/admin/mfa/resend",
    { method: "POST", body: JSON.stringify({ challengeToken }) },
  );
}

export async function forgotPassword(email: string) {
  return apiFetch<{ message: string; dev?: { resetToken?: string | null } }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/** Completes a reset (or a CSR invite) with the token from the emailed link. */
export async function resetPassword(token: string, password: string) {
  return apiFetch<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ token, password }),
  });
}

export async function verifyEmail(token: string) {
  return apiFetch<{ message: string }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ token }),
  });
}

export async function me(): Promise<StaffUser | null> {
  if (!tokens.access) return null;
  try {
    const res = await apiFetch<{ user: StaffUser }>("/auth/me", { auth: true });
    return res.user;
  } catch {
    return null;
  }
}

export async function logout(): Promise<void> {
  const refreshToken = tokens.refresh;
  try {
    if (refreshToken) {
      await apiFetch("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) });
    }
  } finally {
    tokens.clear();
  }
}

/* ----------------------------- Module 2 ----------------------------- */

export interface Supplier {
  id: string;
  businessName: string;
  email: string;
  phone: string;
  status: string;
  tier: string;
  vatNumber?: string | null;
  companiesHouseNumber?: string | null;
  totalStockUnits?: number;
  fulfilmentRate?: number | string;
  appliedAt?: string;
  approvedAt?: string | null;
  address?: { line1?: string; city?: string; postcode?: string } | null;
  /** The login behind the business. */
  contact?: { userId: string; firstName?: string; lastName?: string } | null;
}

export async function listSuppliers(status?: string) {
  const qs = status && status !== "ALL" ? `?status=${encodeURIComponent(status)}` : "";
  const res = await apiFetch<{ data?: Supplier[]; suppliers?: Supplier[] } | Supplier[]>(
    `/suppliers${qs}`,
    { auth: true },
  );
  // The endpoint has been seen to return either a bare array or a wrapper;
  // normalise once here rather than at every call site.
  if (Array.isArray(res)) return res;
  return res.data ?? res.suppliers ?? [];
}

type SupplierAction = "start-review" | "approve" | "reject" | "suspend" | "reinstate";

export async function actOnSupplier(id: string, action: SupplierAction, reason?: string) {
  return apiFetch<{ supplier?: Supplier }>(`/suppliers/${id}/${action}`, {
    method: "POST",
    auth: true,
    ...(reason ? { body: JSON.stringify({ reason }) } : {}),
  });
}

/** The public supplier application. Either `email` + `password`, or `googleIdToken`. */
export interface SupplierApplication {
  contact: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    password?: string;
    googleIdToken?: string;
  };
  business: { businessName: string; vatNumber?: string; companiesHouseNumber?: string };
  address: {
    line1: string;
    line2?: string;
    city: string;
    county?: string;
    postcode: string;
    dispatchPostcode?: string;
  };
  bankAccount: { accountHolderName: string; sortCode: string; accountNumber: string };
}

export async function applyAsSupplier(application: SupplierApplication) {
  return apiFetch<{ supplier: Supplier }>("/suppliers/apply", {
    method: "POST",
    body: JSON.stringify(application),
  });
}
