"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { createPortalTicket, listPortalDesk } from "@/actions/portal";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ticketCategories, ticketPriorities } from "@/config/tickets";

export function PortalNewTicket({ clientName }: { clientName: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [machines, setMachines] = useState<{ id: string; hostname: string }[]>([]);
  const [assetId, setAssetId] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("incidente");
  const [priority, setPriority] = useState("media");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    const result = await listPortalDesk();
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    const nextMachines = result.data?.machines ?? [];
    setMachines(nextMachines);
    setAssetId((current) => current || nextMachines[0]?.id || "");
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await createPortalTicket({
      assetId,
      title,
      category,
      priority,
      description,
    });
    setSaving(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(`Chamado ${result.data?.number} aberto.`);
    router.push("/portal");
    router.refresh();
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="font-heading text-3xl tracking-tight">Novo chamado</h1>
        <p className="text-sm text-muted-foreground">O cliente já vem do seu acesso.</p>
      </div>
      <form className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2" onSubmit={handleCreate}>
        <Field className="sm:col-span-2">
          <FieldLabel>Cliente</FieldLabel>
          <Input value={clientName} readOnly />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="portal-machine">Máquina</FieldLabel>
          <NativeSelect
            id="portal-machine"
            className="h-10"
            value={assetId}
            onChange={(event) => setAssetId(event.target.value)}
            required
          >
            {machines.length === 0 ? <option value="">Nenhuma máquina cadastrada</option> : null}
            {machines.map((machine) => (
              <option key={machine.id} value={machine.id}>
                {machine.hostname}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="portal-title">Título</FieldLabel>
          <Input
            id="portal-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            minLength={3}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="portal-category">Categoria</FieldLabel>
          <NativeSelect
            id="portal-category"
            className="h-10"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {ticketCategories.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="portal-priority">Prioridade</FieldLabel>
          <NativeSelect
            id="portal-priority"
            className="h-10"
            value={priority}
            onChange={(event) => setPriority(event.target.value)}
          >
            {ticketPriorities.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor="portal-description">Descrição</FieldLabel>
          <textarea
            id="portal-description"
            className="min-h-24 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            required
          />
        </Field>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={saving || machines.length === 0} className="h-10 px-4">
            {saving ? <Loader2 className="animate-spin" /> : null}
            Abrir chamado
          </Button>
        </div>
      </form>
    </div>
  );
}
