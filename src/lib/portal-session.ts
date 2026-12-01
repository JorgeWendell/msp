import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";

import { db } from "@/db";
import { client, portalSession, portalUser } from "@/db/schema";
import { hashPortalToken, PORTAL_COOKIE, portalLoginLabel } from "@/lib/portal";

export async function getPortalSession() {
  const jar = await cookies();
  const token = jar.get(PORTAL_COOKIE)?.value;
  if (!token) return null;

  const [row] = await db
    .select({
      id: portalUser.id,
      name: portalUser.name,
      username: portalUser.username,
      organizationId: portalUser.organizationId,
      clientId: portalUser.clientId,
      clientName: client.name,
      expiresAt: portalSession.expiresAt,
    })
    .from(portalSession)
    .innerJoin(portalUser, eq(portalSession.portalUserId, portalUser.id))
    .innerJoin(client, eq(portalUser.clientId, client.id))
    .where(
      and(
        eq(portalSession.tokenHash, hashPortalToken(token)),
        eq(portalUser.active, true),
        eq(client.active, true),
        gt(portalSession.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    organizationId: row.organizationId,
    clientId: row.clientId,
    clientName: row.clientName,
    login: portalLoginLabel(row.username, row.clientName),
  };
}
