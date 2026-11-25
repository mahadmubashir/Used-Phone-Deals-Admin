import type { Metadata } from "next";
import { Fraunces, Inter, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { AdminShell } from "@/components/admin/admin-shell";
import { RoleProvider } from "@/components/admin/role-context";
import { AuthGate } from "@/components/admin/auth-gate";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  style: ["normal", "italic"],
  axes: ["opsz"],
});
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Admin portal · UsedPhoneDeals", template: "%s · UsedPhoneDeals Admin" },
  description: "Supplier, customer service and platform administration.",
  // A management portal is never indexed.
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en-GB"
      suppressHydrationWarning
      className={`${inter.variable} ${fraunces.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <AuthGate>
            <RoleProvider>
              <AdminShell>{children}</AdminShell>
            </RoleProvider>
          </AuthGate>
        </ThemeProvider>
      </body>
    </html>
  );
}
