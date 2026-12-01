import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { PortalLoginForm } from "@/components/portal/portal-login-form";
import { getPortalSession } from "@/lib/portal-session";

export const metadata: Metadata = {
  title: "Portal do cliente",
};

export default async function PortalLoginPage() {
  const account = await getPortalSession();
  if (account) redirect("/portal");
  return (
    <AuthShell>
      <PortalLoginForm />
    </AuthShell>
  );
}
