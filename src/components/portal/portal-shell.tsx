"use client";

import { Loader2, LogOut, Plus, Ticket } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { portalLogout } from "@/actions/portal";
import { BrandLogo } from "@/components/brand-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PortalAccount = {
  name: string;
  clientName: string;
  login: string;
};

const items = [
  { href: "/portal", label: "Meus chamados", icon: Ticket },
  { href: "/portal/novo", label: "Novo chamado", icon: Plus },
];

export function PortalShell({
  account,
  children,
}: {
  account: PortalAccount;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function handleLogout() {
    setLeaving(true);
    const result = await portalLogout();
    setLeaving(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    router.push("/portal/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-svh bg-background">
      <aside className="sticky top-0 flex h-svh w-64 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground">
        <div className="flex h-16 items-center border-b px-4">
          <Link href="/portal" className="flex">
            <BrandLogo className="h-7 w-32" />
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4">
          <p className="px-2 pb-2 text-[11px] font-medium tracking-[0.18em] text-muted-foreground uppercase">
            Portal
          </p>
          {items.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/portal" ? pathname === "/portal" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3">
          <p className="truncate px-2 text-sm font-medium">{account.name}</p>
          <p className="truncate px-2 text-xs text-muted-foreground">
            {account.clientName} · {account.login}
          </p>
          <Button
            type="button"
            variant="ghost"
            className="mt-2 h-9 w-full justify-start px-2"
            disabled={leaving}
            onClick={() => void handleLogout()}
          >
            {leaving ? <Loader2 className="animate-spin" /> : <LogOut />}
            Sair
          </Button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-6 py-8 md:px-10">{children}</main>
    </div>
  );
}
