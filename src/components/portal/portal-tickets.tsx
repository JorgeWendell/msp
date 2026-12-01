"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { listPortalDesk } from "@/actions/portal";
import { portalTicketBadge } from "@/config/tickets";
import { cn } from "@/lib/utils";

type PortalTicket = {
  id: string;
  number: string;
  title: string;
  status: string;
  hostname: string | null;
  operatorName: string | null;
  createdAt: Date | string;
};

export function PortalTickets() {
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<PortalTicket[]>([]);

  const load = useCallback(async () => {
    const result = await listPortalDesk();
    setLoading(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    setTickets(result.data?.tickets ?? []);
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      setLoading(true);
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load]);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="font-heading text-3xl tracking-tight">Meus chamados</h1>
        <p className="text-sm text-muted-foreground">Chamados que você abriu neste cliente.</p>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border px-4 py-8 text-sm text-muted-foreground">
          Nenhum chamado aberto por você ainda.{" "}
          <Link href="/portal/novo" className="font-medium text-primary hover:underline">
            Abrir um chamado
          </Link>
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {tickets.map((item) => {
            const badge = portalTicketBadge(item.status, item.operatorName);
            const when = new Date(item.createdAt).toLocaleString("pt-BR");
            return (
              <li
                key={item.id}
                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium">
                    {item.number} · {item.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.hostname ?? "Sem máquina"} ·{" "}
                    {item.operatorName ? `Operador ${item.operatorName}` : "Sem operador"} · {when}
                  </p>
                </div>
                <span
                  className={cn(
                    "w-fit rounded-4xl px-2 py-0.5 text-xs font-medium",
                    badge.className
                  )}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
