"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AuthGate } from "./auth-gate";
import { RoleProvider } from "./role-context";
import { AdminShell } from "./admin-shell";

/**
 * Pages anyone can open without signing in: the links in our emails and the
 * supplier application. Everything else sits behind the sign-in gate and the
 * portal shell (the API checks every call regardless).
 */
const PUBLIC_PATHS = ["/apply", "/forgot-password", "/reset-password", "/verify-email"];

export function PortalFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return <>{children}</>;

  return (
    <AuthGate>
      <RoleProvider>
        <AdminShell>{children}</AdminShell>
      </RoleProvider>
    </AuthGate>
  );
}
