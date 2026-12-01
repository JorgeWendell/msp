import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PortalNewTicket } from "@/components/portal/portal-new-ticket";
import { getPortalSession } from "@/lib/portal-session";

export const metadata: Metadata = {
  title: "Novo chamado",
};

export default async function PortalNewTicketPage() {
  const account = await getPortalSession();
  if (!account) redirect("/portal/login");
  return <PortalNewTicket clientName={account.clientName} />;
}
