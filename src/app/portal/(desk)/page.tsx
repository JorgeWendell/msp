import type { Metadata } from "next";

import { PortalTickets } from "@/components/portal/portal-tickets";

export const metadata: Metadata = {
  title: "Meus chamados",
};

export default function PortalPage() {
  return <PortalTickets />;
}
