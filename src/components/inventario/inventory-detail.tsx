"use client";

import { Copy, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import {
  deleteAsset,
  getAsset,
  listInventoryClients,
  rotateAgentToken,
  saveAsset,
} from "@/actions/inventario";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { PasswordInput } from "@/components/ui/password-input";
import {
  agentStatusBadgeClass,
  agentStatuses,
  assetKinds,
  assetLabel,
  cameraDeviceTypes,
  cameraGroups,
  composePrinterNotes,
  formatAssetDate,
  inventoryGroupForAsset,
  inventoryGroupHref,
  networkHostnameOptions,
  parsePrinterNotes,
  type CameraDetails,
} from "@/config/inventario";
import { AssetInventory } from "@/components/inventario/asset-inventory";

type Detail = {
  id: string;
  hostname: string;
  serial: string | null;
  kind: string;
  os: string | null;
  ip: string | null;
  mac: string | null;
  location: string | null;
  notes: string | null;
  camera: CameraDetails | null;
  active: boolean;
  clientId: string;
  clientName: string;
  agentStatus: string;
  agentToken: string;
  agentVersion: string | null;
  lastSeenAt: Date | string | null;
  zabbixHostId: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

type ClientOption = { id: string; name: string; active: boolean; code?: string | null };

export function InventoryDetail({ id }: { id: string }) {
  const router = useRouter();
  const [asset, setAsset] = useState<Detail | null>(null);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [clientLocked, setClientLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rotating, setRotating] = useState(false);

  const load = useCallback(async () => {
    const result = await getAsset({ id });
    setLoading(false);
    if (result.serverError || !result.data) {
      toast.error(result.serverError || "Não foi possível carregar a máquina.");
      return;
    }
    setAsset(result.data as Detail);
  }, [id]);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      setLoading(true);
      void load();
    }, 0);
    return () => window.clearTimeout(kick);
  }, [load]);

  useEffect(() => {
    void listInventoryClients().then((result) => {
      if (result.serverError || !result.data) return;
      setClients(result.data.clients);
      setClientLocked(Boolean(result.data.restrictedToClientId));
    });
  }, []);

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!asset) return;
    const data = new FormData(event.currentTarget);
    const isPrinter = asset.kind === "impressora";
    const isCamera = asset.kind === "camera";
    const notes = isPrinter
      ? composePrinterNotes(
          String(data.get("toner") || ""),
          String(data.get("notes") || "")
        )
      : String(data.get("notes") || "");
    setSaving(true);
    const result = await saveAsset(
      isCamera
        ? {
            id: asset.id,
            clientId: String(data.get("clientId") || ""),
            hostname: String(data.get("hostname") || ""),
            kind: "camera",
            deviceType: String(data.get("deviceType") || ""),
            cloudId: String(data.get("cloudId") || "") || undefined,
            servicePort: String(data.get("servicePort") || "") || undefined,
            webPort: String(data.get("webPort") || "") || undefined,
            username: String(data.get("username") || "") || undefined,
            password: String(data.get("password") || "") || undefined,
            cameraGroup: String(data.get("cameraGroup") || "") || undefined,
            active: data.get("active") === "on",
          }
        : {
            id: asset.id,
            clientId: String(data.get("clientId") || ""),
            hostname: String(data.get("hostname") || ""),
            serial: String(data.get("serial") || "") || undefined,
            kind: String(data.get("kind") || asset.kind),
            os: String(data.get("os") || "") || undefined,
            ip: String(data.get("ip") || "") || undefined,
            mac: String(data.get("mac") || "") || undefined,
            location: String(data.get("location") || "") || undefined,
            notes: notes || undefined,
            active: data.get("active") === "on",
          }
    );
    setSaving(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    if (result.data?.zabbixWarning) {
      toast.warning(result.data.zabbixWarning);
    } else {
      toast.success(asset.kind === "camera" ? "Câmera atualizada." : "Máquina atualizada.");
    }
    await load();
  }

  async function handleCopyToken() {
    if (!asset) return;
    await navigator.clipboard.writeText(asset.agentToken);
    toast.success("Token copiado.");
  }

  async function handleRotate() {
    if (!asset) return;
    if (
      !confirm(
        "Gerar um novo token invalida o anterior. O agente precisará ser reconfigurado."
      )
    ) {
      return;
    }
    setRotating(true);
    const result = await rotateAgentToken({ id: asset.id });
    setRotating(false);
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success("Novo token gerado.");
    await load();
  }

  async function handleDelete() {
    if (!asset) return;
    if (
      !confirm(
        `Excluir ${asset.kind === "camera" ? "a câmera" : "a máquina"} ${asset.hostname}?`
      )
    )
      return;
    const result = await deleteAsset({ id: asset.id });
    if (result.serverError) {
      toast.error(result.serverError);
      return;
    }
    toast.success(asset.kind === "camera" ? "Câmera excluída." : "Máquina excluída.");
    router.push(inventoryGroupHref(inventoryGroupForAsset(asset.kind, asset.os).slug));
  }

  if (loading || !asset) {
    return (
      <div className="overflow-hidden rounded-xl border px-3 py-8 text-center text-sm text-muted-foreground">
        {loading ? "Carregando máquina..." : "Máquina não encontrada."}
      </div>
    );
  }

  const withoutAgent =
    asset.kind === "camera" || asset.kind === "impressora" || asset.kind === "rede";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            <Link
              href={inventoryGroupHref(inventoryGroupForAsset(asset.kind, asset.os).slug)}
              className="hover:underline"
            >
              {inventoryGroupForAsset(asset.kind, asset.os).label}
            </Link>{" "}
            · {asset.clientName}
          </p>
          <h1 className="font-heading text-2xl tracking-tight">{asset.hostname}</h1>
          <p className="text-sm text-muted-foreground">
            Cadastrada em {formatAssetDate(asset.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={asset.active ? "secondary" : "outline"}>
            {asset.active ? "Ativa" : "Inativa"}
          </Badge>
          {withoutAgent ? null : (
            <Badge
              variant="outline"
              className={agentStatusBadgeClass(asset.agentStatus)}
            >
              {assetLabel(agentStatuses, asset.agentStatus)}
            </Badge>
          )}
          {asset.zabbixHostId ? (
            <Badge variant="secondary">Zabbix</Badge>
          ) : null}
        </div>
      </div>

      <form
        key={`${asset.id}-${String(asset.updatedAt)}`}
        onSubmit={handleSave}
        className="overflow-hidden rounded-xl border"
      >
        <div className="flex items-center justify-between border-b bg-muted/50 px-4 py-2.5">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Identificação
          </p>
          <Button type="submit" disabled={saving} className="h-7 px-3">
            {saving ? <Loader2 className="animate-spin" /> : null}
            Salvar
          </Button>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {asset.kind === "camera" && asset.camera ? (
            <>
              <Field>
                <FieldLabel htmlFor="asset-client">Cliente</FieldLabel>
                {clientLocked ? (
                  <input type="hidden" name="clientId" value={asset.clientId} />
                ) : null}
                <NativeSelect
                  id="asset-client"
                  name={clientLocked ? undefined : "clientId"}
                  className="h-9"
                  value={asset.clientId}
                  disabled={clientLocked}
                  required
                  onChange={(event) =>
                    setAsset((current) =>
                      current
                        ? {
                            ...current,
                            clientId: event.target.value,
                            clientName:
                              clients.find((item) => item.id === event.target.value)
                                ?.name ?? current.clientName,
                          }
                        : current
                    )
                  }
                >
                  {asset.clientId &&
                  !clients.some((item) => item.id === asset.clientId) ? (
                    <option value={asset.clientId}>{asset.clientName}</option>
                  ) : null}
                  {clients
                    .filter((item) => item.active || item.id === asset.clientId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-hostname">Nome do dispositivo</FieldLabel>
                <Input
                  id="asset-hostname"
                  name="hostname"
                  className="h-9"
                  required
                  defaultValue={asset.hostname}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-device-type">Tipo de dispositivo</FieldLabel>
                <NativeSelect
                  id="asset-device-type"
                  name="deviceType"
                  className="h-9"
                  required
                  defaultValue={asset.camera.deviceType}
                >
                  {cameraDeviceTypes.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-cloud-id">ID (Cloud)</FieldLabel>
                <Input
                  id="asset-cloud-id"
                  name="cloudId"
                  className="h-9"
                  defaultValue={asset.camera.cloudId}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-service-port">Porta de serviço</FieldLabel>
                <Input
                  id="asset-service-port"
                  name="servicePort"
                  className="h-9"
                  inputMode="numeric"
                  defaultValue={asset.camera.servicePort}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-web-port">Porta web</FieldLabel>
                <Input
                  id="asset-web-port"
                  name="webPort"
                  className="h-9"
                  inputMode="numeric"
                  defaultValue={asset.camera.webPort}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-username">Usuário</FieldLabel>
                <Input
                  id="asset-username"
                  name="username"
                  className="h-9"
                  autoComplete="off"
                  defaultValue={asset.camera.username}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-password">Senha</FieldLabel>
                <PasswordInput
                  id="asset-password"
                  name="password"
                  className="h-9"
                  autoComplete="new-password"
                  defaultValue={asset.camera.password}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="asset-camera-group">Grupo</FieldLabel>
                <NativeSelect
                  id="asset-camera-group"
                  name="cameraGroup"
                  className="h-9"
                  required
                  defaultValue={asset.camera.group}
                >
                  {cameraGroups.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <label className="flex h-8 items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" name="active" defaultChecked={asset.active} />
                Equipamento ativo no inventário
              </label>
            </>
          ) : (
          <>
          <Field>
            <FieldLabel htmlFor="asset-client">Cliente</FieldLabel>
            {clientLocked ? (
              <input type="hidden" name="clientId" value={asset.clientId} />
            ) : null}
            <NativeSelect
              id="asset-client"
              name={clientLocked ? undefined : "clientId"}
              className="h-9"
              value={asset.clientId}
              disabled={clientLocked}
              required
              onChange={(event) =>
                setAsset((current) =>
                  current
                    ? {
                        ...current,
                        clientId: event.target.value,
                        clientName:
                          clients.find((item) => item.id === event.target.value)
                            ?.name ?? current.clientName,
                      }
                    : current
                )
              }
            >
              {asset.clientId &&
              !clients.some((item) => item.id === asset.clientId) ? (
                <option value={asset.clientId}>{asset.clientName}</option>
              ) : null}
              {clients
                .filter((item) => item.active || item.id === asset.clientId)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-kind">Tipo</FieldLabel>
            <NativeSelect
              id="asset-kind"
              name="kind"
              className="h-9"
              defaultValue={asset.kind}
            >
              {assetKinds.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-hostname">
              {asset.kind === "impressora"
                ? "Nome"
                : asset.kind === "rede"
                  ? "Equipamento"
                  : "Hostname"}
            </FieldLabel>
            {asset.kind === "rede" ? (
              <NativeSelect
                id="asset-hostname"
                name="hostname"
                className="h-9"
                required
                defaultValue={asset.hostname}
              >
                {networkHostnameOptions(asset.hostname).map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </NativeSelect>
            ) : (
              <Input
                id="asset-hostname"
                name="hostname"
                className="h-9"
                required
                defaultValue={asset.hostname}
              />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-serial">
              {asset.kind === "impressora"
                ? "Marca"
                : asset.kind === "rede"
                  ? "Acesso"
                  : "Serial"}
            </FieldLabel>
            <Input
              id="asset-serial"
              name="serial"
              className="h-9"
              defaultValue={asset.serial ?? ""}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-os">
              {asset.kind === "impressora"
                ? "Modelo"
                : asset.kind === "rede"
                  ? "Versão"
                  : "Sistema operacional"}
            </FieldLabel>
            <Input
              id="asset-os"
              name="os"
              className="h-9"
              defaultValue={asset.os ?? ""}
            />
          </Field>
          {asset.kind === "impressora" ? (
            <Field>
              <FieldLabel htmlFor="asset-toner">Cód. Toner/Tinta</FieldLabel>
              <Input
                id="asset-toner"
                name="toner"
                className="h-9"
                defaultValue={parsePrinterNotes(asset.notes).toner}
              />
            </Field>
          ) : null}
          <Field>
            <FieldLabel htmlFor="asset-ip">
              {asset.kind === "rede" ? "IP LAN" : "IP"}
            </FieldLabel>
            <Input
              id="asset-ip"
              name="ip"
              className="h-9"
              defaultValue={asset.ip ?? ""}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-mac">
              {asset.kind === "rede" ? "DDNS" : "MAC"}
            </FieldLabel>
            <Input
              id="asset-mac"
              name="mac"
              className="h-9"
              defaultValue={asset.mac ?? ""}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="asset-location">Local</FieldLabel>
            <Input
              id="asset-location"
              name="location"
              className="h-9"
              defaultValue={asset.location ?? ""}
            />
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="asset-notes">Observações</FieldLabel>
            <textarea
              id="asset-notes"
              name="notes"
              className="min-h-20 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              defaultValue={
                asset.kind === "impressora"
                  ? parsePrinterNotes(asset.notes).notes
                  : (asset.notes ?? "")
              }
            />
          </Field>
          <label className="flex h-8 items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              name="active"
              defaultChecked={asset.active}
            />
            Máquina ativa no inventário
          </label>
          </>
          )}
        </div>
      </form>

      {withoutAgent ? null : (
      <div className="overflow-hidden rounded-xl border">
        <div className="border-b bg-muted/50 px-4 py-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Agente
        </div>
        <div className="space-y-4 p-4">
          <p className="text-sm text-muted-foreground">
            {asset.lastSeenAt
              ? "O agente já reportou status nesta máquina."
              : "Na instalação o técnico informa o código do cliente (XXX-XXX). Esse código atrela a máquina ao cliente. O token abaixo fica para o agente continuar reportando depois."}
          </p>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Status</dt>
              <dd>{assetLabel(agentStatuses, asset.agentStatus)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Último contato</dt>
              <dd>{formatAssetDate(asset.lastSeenAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Versão do agente</dt>
              <dd>{asset.agentVersion || "—"}</dd>
            </div>
          </dl>
          <div className="grid gap-2">
            <p className="text-xs text-muted-foreground">Token de registro</p>
            <div className="flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs">
                {asset.agentToken}
              </code>
              <Button
                type="button"
                variant="outline"
                className="h-9 px-3"
                onClick={() => void handleCopyToken()}
              >
                <Copy />
                Copiar
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-9 px-3"
                disabled={rotating}
                onClick={() => void handleRotate()}
              >
                {rotating ? <Loader2 className="animate-spin" /> : null}
                Novo token
              </Button>
            </div>
          </div>
        </div>
      </div>
      )}

      {withoutAgent ? null : (
      <AssetInventory
        assetId={asset.id}
        clientId={asset.clientId}
        hostname={asset.hostname}
      />
      )}

      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="h-9 px-3 text-destructive"
          onClick={() => void handleDelete()}
        >
          {asset.kind === "camera" ? "Excluir câmera" : "Excluir máquina"}
        </Button>
      </div>
    </div>
  );
}
