"use server";

import { and, desc, eq, like } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";

import { isTicketCategory, isTicketPriority } from "@/config/tickets";
import { db } from "@/db";
import { asset, client, operator, portalSession, portalUser, ticket, ticketEvent } from "@/db/schema";
import { inventoryScopeClientId } from "@/lib/access";
import {
  createPortalToken,
  hashPortalPassword,
  hashPortalToken,
  isPortalUsername,
  portalCookieOptions,
  portalKey,
  portalLoginLabel,
  portalSessionExpiry,
  portalUsername,
  PORTAL_COOKIE,
  splitPortalLogin,
  verifyPortalPassword,
} from "@/lib/portal";
import { getPortalSession } from "@/lib/portal-session";
import { ActionError, actionClient, moduleAction } from "@/lib/safe-action";

const cadastrosAction = moduleAction("cadastros");

export const listPortalUsers = cadastrosAction.action(async ({ ctx }) => {
  const scope = inventoryScopeClientId(ctx.access);
  const filters = [eq(portalUser.organizationId, ctx.organizationId)];
  if (scope) filters.push(eq(portalUser.clientId, scope));

  const rows = await db
    .select({
      id: portalUser.id,
      name: portalUser.name,
      username: portalUser.username,
      active: portalUser.active,
      clientId: portalUser.clientId,
      clientName: client.name,
    })
    .from(portalUser)
    .innerJoin(client, eq(portalUser.clientId, client.id))
    .where(and(...filters))
    .orderBy(desc(portalUser.createdAt));

  return {
    users: rows.map((row) => ({
      ...row,
      login: portalLoginLabel(row.username, row.clientName),
    })),
  };
});

export const listPortalClients = cadastrosAction.action(async ({ ctx }) => {
  const scope = inventoryScopeClientId(ctx.access);
  const filters = [eq(client.organizationId, ctx.organizationId), eq(client.active, true)];
  if (scope) filters.push(eq(client.id, scope));

  const clients = await db
    .select({ id: client.id, name: client.name })
    .from(client)
    .where(and(...filters))
    .orderBy(client.name);

  return { clients };
});

export const createPortalUser = cadastrosAction
  .inputSchema(
    z.object({
      clientId: z.string().min(1, "Selecione o cliente."),
      name: z.string().trim().min(1, "Informe o nome."),
      username: z.string().trim().min(1, "Informe o usuário."),
      password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres."),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const scope = inventoryScopeClientId(ctx.access);
    if (scope && parsedInput.clientId !== scope) {
      throw new ActionError("Você só pode cadastrar usuários deste cliente.");
    }

    const username = portalUsername(parsedInput.username);
    if (!isPortalUsername(username)) {
      throw new ActionError(
        "O usuário usa letras e números, sem espaço e sem @. Ex.: maria"
      );
    }

    const [clientRow] = await db
      .select({ id: client.id, name: client.name })
      .from(client)
      .where(
        and(
          eq(client.id, parsedInput.clientId),
          eq(client.organizationId, ctx.organizationId),
          eq(client.active, true)
        )
      )
      .limit(1);
    if (!clientRow) throw new ActionError("Cliente não encontrado.");

    const sameName = await db
      .select({ id: client.id, name: client.name })
      .from(client)
      .where(eq(client.active, true));
    const twins = sameName.filter(
      (item) => portalKey(item.name) === portalKey(clientRow.name) && item.id !== clientRow.id
    );
    if (twins.length > 0) {
      throw new ActionError(
        "Já existe outro cliente com esse nome. Ajuste o nome antes de criar o login."
      );
    }

    const [existing] = await db
      .select({ id: portalUser.id })
      .from(portalUser)
      .where(and(eq(portalUser.clientId, clientRow.id), eq(portalUser.username, username)))
      .limit(1);
    if (existing) {
      throw new ActionError("Esse usuário já existe neste cliente.");
    }

    const id = crypto.randomUUID();
    await db.insert(portalUser).values({
      id,
      organizationId: ctx.organizationId,
      clientId: clientRow.id,
      name: parsedInput.name,
      username,
      passwordHash: await hashPortalPassword(parsedInput.password),
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return { id, login: portalLoginLabel(username, clientRow.name) };
  });

export const deletePortalUser = cadastrosAction
  .inputSchema(z.object({ id: z.string() }))
  .action(async ({ parsedInput, ctx }) => {
    const scope = inventoryScopeClientId(ctx.access);
    const [row] = await db
      .select({ id: portalUser.id, clientId: portalUser.clientId })
      .from(portalUser)
      .where(
        and(eq(portalUser.id, parsedInput.id), eq(portalUser.organizationId, ctx.organizationId))
      )
      .limit(1);
    if (!row) throw new ActionError("Usuário não encontrado.");
    if (scope && row.clientId !== scope) {
      throw new ActionError("Você só pode excluir usuários deste cliente.");
    }
    await db.delete(portalUser).where(eq(portalUser.id, row.id));
    return { ok: true };
  });

export const updatePortalUser = cadastrosAction
  .inputSchema(
    z.object({
      id: z.string().min(1),
      clientId: z.string().min(1, "Selecione o cliente."),
      name: z.string().trim().min(1, "Informe o nome."),
      username: z.string().trim().min(1, "Informe o usuário."),
      password: z.string().optional(),
    })
  )
  .action(async ({ parsedInput, ctx }) => {
    const scope = inventoryScopeClientId(ctx.access);
    const [row] = await db
      .select({
        id: portalUser.id,
        clientId: portalUser.clientId,
        username: portalUser.username,
      })
      .from(portalUser)
      .where(
        and(eq(portalUser.id, parsedInput.id), eq(portalUser.organizationId, ctx.organizationId))
      )
      .limit(1);
    if (!row) throw new ActionError("Usuário não encontrado.");
    if (scope && (row.clientId !== scope || parsedInput.clientId !== scope)) {
      throw new ActionError("Você só pode editar usuários deste cliente.");
    }

    const username = portalUsername(parsedInput.username);
    if (!isPortalUsername(username)) {
      throw new ActionError(
        "O usuário usa letras e números, sem espaço e sem @. Ex.: maria"
      );
    }

    const nextPassword = parsedInput.password?.trim() ?? "";
    if (nextPassword && nextPassword.length < 6) {
      throw new ActionError("A senha precisa ter pelo menos 6 caracteres.");
    }

    const [clientRow] = await db
      .select({ id: client.id, name: client.name })
      .from(client)
      .where(
        and(
          eq(client.id, parsedInput.clientId),
          eq(client.organizationId, ctx.organizationId),
          eq(client.active, true)
        )
      )
      .limit(1);
    if (!clientRow) throw new ActionError("Cliente não encontrado.");

    const sameName = await db
      .select({ id: client.id, name: client.name })
      .from(client)
      .where(eq(client.active, true));
    const twins = sameName.filter(
      (item) => portalKey(item.name) === portalKey(clientRow.name) && item.id !== clientRow.id
    );
    if (twins.length > 0) {
      throw new ActionError(
        "Já existe outro cliente com esse nome. Ajuste o nome antes de salvar o login."
      );
    }

    const [existing] = await db
      .select({ id: portalUser.id })
      .from(portalUser)
      .where(and(eq(portalUser.clientId, clientRow.id), eq(portalUser.username, username)))
      .limit(1);
    if (existing && existing.id !== row.id) {
      throw new ActionError("Esse usuário já existe neste cliente.");
    }

    const identityChanged =
      row.clientId !== clientRow.id || row.username !== username || nextPassword.length > 0;

    await db
      .update(portalUser)
      .set({
        clientId: clientRow.id,
        name: parsedInput.name,
        username,
        ...(nextPassword
          ? { passwordHash: await hashPortalPassword(nextPassword) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(portalUser.id, row.id));

    if (identityChanged) {
      await db.delete(portalSession).where(eq(portalSession.portalUserId, row.id));
    }

    return { login: portalLoginLabel(username, clientRow.name) };
  });

async function openPortalSession(portalUserId: string) {
  const { token, tokenHash } = createPortalToken();
  await db.insert(portalSession).values({
    id: crypto.randomUUID(),
    portalUserId,
    tokenHash,
    expiresAt: portalSessionExpiry(),
  });
  const jar = await cookies();
  jar.set(PORTAL_COOKIE, token, portalCookieOptions());
}

async function requirePortal() {
  const account = await getPortalSession();
  if (!account) throw new ActionError("Sessão expirada. Entre novamente.");
  return account;
}

export const portalSignup = actionClient
  .inputSchema(
    z.object({
      name: z.string().trim().min(2, "Informe o nome."),
      login: z.string().trim().min(1, "Informe o usuário."),
      password: z.string().min(6, "A senha precisa ter pelo menos 6 caracteres."),
    })
  )
  .action(async ({ parsedInput }) => {
    const parts = splitPortalLogin(parsedInput.login);
    if (!parts) {
      throw new ActionError("Use o formato usuario@nome do cliente. Ex.: teste@UNYDUY");
    }

    const clients = await db
      .select({
        id: client.id,
        name: client.name,
        organizationId: client.organizationId,
        active: client.active,
      })
      .from(client);
    const matches = clients.filter(
      (item) => item.active && portalKey(item.name) === parts.clientName
    );
    if (matches.length > 1) {
      throw new ActionError(
        "Há mais de um cliente com esse nome. Peça para a equipe ajustar o cadastro."
      );
    }
    if (matches.length === 0) {
      throw new ActionError("Não encontramos esse cliente. Confira o nome depois do @.");
    }

    const [existing] = await db
      .select({ id: portalUser.id })
      .from(portalUser)
      .where(
        and(eq(portalUser.clientId, matches[0].id), eq(portalUser.username, parts.username))
      )
      .limit(1);
    if (existing) throw new ActionError("Esse usuário já existe neste cliente.");

    const id = crypto.randomUUID();
    await db.insert(portalUser).values({
      id,
      organizationId: matches[0].organizationId,
      clientId: matches[0].id,
      name: parsedInput.name,
      username: parts.username,
      passwordHash: await hashPortalPassword(parsedInput.password),
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await openPortalSession(id);
    return { login: portalLoginLabel(parts.username, matches[0].name) };
  });

export const portalLogin = actionClient
  .inputSchema(
    z.object({
      login: z.string().trim().min(1, "Informe o usuário."),
      password: z.string().min(1, "Informe a senha."),
    })
  )
  .action(async ({ parsedInput }) => {
    const parts = splitPortalLogin(parsedInput.login);
    if (!parts) {
      throw new ActionError("Use o formato usuario@nome do cliente.");
    }

    const clients = await db
      .select({ id: client.id, name: client.name, active: client.active })
      .from(client);
    const matches = clients.filter(
      (item) => item.active && portalKey(item.name) === parts.clientName
    );
    if (matches.length > 1) {
      throw new ActionError(
        "Há mais de um cliente com esse nome. Peça para a equipe ajustar o cadastro."
      );
    }
    if (matches.length === 0) {
      throw new ActionError("Usuário ou senha inválidos.");
    }

    const [account] = await db
      .select({
        id: portalUser.id,
        passwordHash: portalUser.passwordHash,
        active: portalUser.active,
      })
      .from(portalUser)
      .where(
        and(eq(portalUser.clientId, matches[0].id), eq(portalUser.username, parts.username))
      )
      .limit(1);
    if (!account || !account.active) {
      throw new ActionError("Usuário ou senha inválidos.");
    }
    const valid = await verifyPortalPassword(parsedInput.password, account.passwordHash);
    if (!valid) throw new ActionError("Usuário ou senha inválidos.");

    await openPortalSession(account.id);
    return { ok: true };
  });

export const portalLogout = actionClient.action(async () => {
  const jar = await cookies();
  const token = jar.get(PORTAL_COOKIE)?.value;
  if (token) {
    await db.delete(portalSession).where(eq(portalSession.tokenHash, hashPortalToken(token)));
  }
  jar.set(PORTAL_COOKIE, "", { ...portalCookieOptions(), maxAge: 0 });
  return { ok: true };
});

export const listPortalDesk = actionClient.action(async () => {
  const account = await requirePortal();
  const [machines, tickets] = await Promise.all([
    db
      .select({ id: asset.id, hostname: asset.hostname })
      .from(asset)
      .where(
        and(
          eq(asset.organizationId, account.organizationId),
          eq(asset.clientId, account.clientId),
          eq(asset.active, true)
        )
      )
      .orderBy(asset.hostname),
    db
      .select({
        id: ticket.id,
        number: ticket.number,
        title: ticket.title,
        status: ticket.status,
        hostname: asset.hostname,
        operatorName: operator.name,
        createdAt: ticket.createdAt,
      })
      .from(ticket)
      .leftJoin(asset, eq(ticket.assetId, asset.id))
      .leftJoin(operator, eq(ticket.operatorId, operator.id))
      .where(
        and(
          eq(ticket.organizationId, account.organizationId),
          eq(ticket.portalUserId, account.id)
        )
      )
      .orderBy(desc(ticket.createdAt)),
  ]);
  return { machines, tickets };
});

export const createPortalTicket = actionClient
  .inputSchema(
    z.object({
      assetId: z.string().min(1, "Selecione a máquina."),
      title: z.string().trim().min(3, "Informe o título."),
      category: z.string(),
      priority: z.string(),
      description: z.string().trim().min(1, "Informe a descrição."),
    })
  )
  .action(async ({ parsedInput }) => {
    const account = await requirePortal();
    if (!isTicketCategory(parsedInput.category)) throw new ActionError("Categoria inválida.");
    if (!isTicketPriority(parsedInput.priority)) throw new ActionError("Prioridade inválida.");

    const [machine] = await db
      .select({ id: asset.id, hostname: asset.hostname })
      .from(asset)
      .where(
        and(
          eq(asset.id, parsedInput.assetId),
          eq(asset.clientId, account.clientId),
          eq(asset.organizationId, account.organizationId),
          eq(asset.active, true)
        )
      )
      .limit(1);
    if (!machine) throw new ActionError("Máquina inválida para este cliente.");

    const year = new Date().getFullYear();
    const prefix = `TKT-${year}-`;
    const [last] = await db
      .select({ number: ticket.number })
      .from(ticket)
      .where(
        and(eq(ticket.organizationId, account.organizationId), like(ticket.number, `${prefix}%`))
      )
      .orderBy(desc(ticket.number))
      .limit(1);
    const seq = last ? Number.parseInt(last.number.slice(prefix.length), 10) + 1 : 1;
    const number = `${prefix}${String(Number.isFinite(seq) && seq > 0 ? seq : 1).padStart(4, "0")}`;
    const id = crypto.randomUUID();
    const now = new Date();

    await db.insert(ticket).values({
      id,
      organizationId: account.organizationId,
      number,
      clientId: account.clientId,
      assetId: machine.id,
      portalUserId: account.id,
      title: parsedInput.title,
      description: parsedInput.description,
      category: parsedInput.category,
      priority: parsedInput.priority,
      status: "aberto",
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(ticketEvent).values({
      id: crypto.randomUUID(),
      organizationId: account.organizationId,
      ticketId: id,
      kind: "created",
      summary: `Ticket ${number} aberto por ${account.name} · máquina ${machine.hostname}`,
      createdAt: now,
    });
    return { id, number };
  });
