"use client";

import { EllipsisVertical, Loader2, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  createPortalUser,
  deletePortalUser,
  listPortalClients,
  listPortalUsers,
  updatePortalUserPassword,
} from "@/actions/portal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PasswordInput } from "@/components/ui/password-input";
import { portalLoginLabel, portalUsername } from "@/lib/portal-login";

type ClientOption = { id: string; name: string };
type PortalRow = {
  id: string;
  name: string;
  username: string;
  clientName: string;
  login: string;
  active: boolean;
};

export function PortalUsersCadastro() {
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [rows, setRows] = useState<PortalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [editing, setEditing] = useState<PortalRow | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [nextPassword, setNextPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const load = useCallback(async () => {
    const [users, options] = await Promise.all([listPortalUsers(), listPortalClients()]);
    setLoading(false);
    if (users.serverError) {
      toast.error(users.serverError);
      return;
    }
    if (options.serverError) {
      toast.error(options.serverError);
      return;
    }
    setRows((users.data?.users as PortalRow[]) ?? []);
    setClients(options.data?.clients ?? []);
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      setLoading(true);
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load]);

  const clientName = clients.find((item) => item.id === clientId)?.name ?? "";
  const loginPreview = portalLoginLabel(portalUsername(username) || "usuario", clientName || "cliente");

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await createPortalUser({ clientId, name, username, password });
    setSaving(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(`Usuário criado. Login: ${result.data?.login}`);
    setName("");
    setUsername("");
    setPassword("");
    await load();
  }

  async function handleDelete(row: PortalRow) {
    if (!confirm(`Excluir o acesso ${row.login}?`)) return;
    const result = await deletePortalUser({ id: row.id });
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success("Usuário excluído.");
    await load();
  }

  function openEdit(row: PortalRow) {
    setNextPassword("");
    setEditing(row);
    setEditOpen(true);
  }

  async function handlePassword(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setSavingPassword(true);
    const result = await updatePortalUserPassword({
      id: editing.id,
      password: nextPassword,
    });
    setSavingPassword(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success("Senha atualizada.");
    setEditOpen(false);
    setNextPassword("");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl tracking-tight">Portal do cliente</h1>
        <p className="text-sm text-muted-foreground">
          Crie o acesso de quem abre chamado. O login é usuario@nome do cliente.
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-xl border p-4">
        <FieldGroup className="grid gap-3 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="portal-client">Cliente</FieldLabel>
            <NativeSelect
              id="portal-client"
              className="h-9"
              required
              value={clientId}
              onChange={(event) => setClientId(event.target.value)}
            >
              <option value="">Selecione</option>
              {clients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-name">Nome</FieldLabel>
            <Input
              id="portal-name"
              className="h-9"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-username">Usuário</FieldLabel>
            <Input
              id="portal-username"
              className="h-9"
              required
              autoComplete="off"
              placeholder="maria"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="portal-password">Senha</FieldLabel>
            <PasswordInput
              id="portal-password"
              className="h-9"
              required
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
        </FieldGroup>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Login: <span className="font-medium text-foreground">{loginPreview}</span>
          </p>
          <Button type="submit" disabled={saving} className="h-9 px-4">
            {saving ? <Loader2 className="animate-spin" /> : null}
            Criar usuário
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5 font-medium">Nome</th>
              <th className="px-3 py-2.5 font-medium">Login</th>
              <th className="px-3 py-2.5 font-medium">Cliente</th>
              <th className="px-3 py-2.5 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-3 py-8 text-center text-muted-foreground" colSpan={4}>
                  Carregando...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td className="px-3 py-8 text-center text-muted-foreground" colSpan={4}>
                  Nenhum usuário do portal ainda.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="px-3 py-2.5 font-medium">{row.name}</td>
                  <td className="px-3 py-2.5">{row.login}</td>
                  <td className="px-3 py-2.5">{row.clientName}</td>
                  <td className="px-3 py-2.5">
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            aria-label={`Ações de ${row.login}`}
                          />
                        }
                      >
                        <EllipsisVertical />
                        Ações
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-40">
                        <DropdownMenuItem onClick={() => openEdit(row)}>
                          <Pencil />
                          Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => void handleDelete(row)}
                        >
                          <Trash2 />
                          Excluir
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Dialog
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) setNextPassword("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Editar senha</DialogTitle>
            <DialogDescription>
              {editing ? `Nova senha para ${editing.login}.` : "Nova senha do usuário."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePassword} className="grid gap-4">
            <Field>
              <FieldLabel htmlFor="portal-edit-password">Senha</FieldLabel>
              <PasswordInput
                id="portal-edit-password"
                className="h-9"
                required
                minLength={6}
                autoComplete="new-password"
                value={nextPassword}
                onChange={(event) => setNextPassword(event.target.value)}
              />
            </Field>
            <DialogFooter>
              <Button type="submit" disabled={savingPassword} className="h-9 px-4">
                {savingPassword ? <Loader2 className="animate-spin" /> : null}
                Salvar senha
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
