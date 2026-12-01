import { redirect } from "next/navigation";

import { PortalShell } from "@/components/portal/portal-shell";
import { getPortalSession } from "@/lib/portal-session";

export default async function PortalDeskLayout({ children }: { children: React.ReactNode }) {
  const account = await getPortalSession();
  if (!account) redirect("/portal/login");
  return <PortalShell account={account}>{children}</PortalShell>;
}
