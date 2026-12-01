import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthShell } from "@/components/auth/auth-shell";
import { PortalSignupForm } from "@/components/portal/portal-signup-form";
import { getPortalSession } from "@/lib/portal-session";

export const metadata: Metadata = {
  title: "Criar acesso do portal",
};

export default async function PortalSignupPage() {
  const account = await getPortalSession();
  if (account) redirect("/portal");
  return (
    <AuthShell>
      <PortalSignupForm />
    </AuthShell>
  );
}
