import { createHash, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

export {
  isPortalUsername,
  portalKey,
  portalLoginLabel,
  portalUsername,
  splitPortalLogin,
} from "@/lib/portal-login";

const scryptAsync = promisify(scrypt);
export const PORTAL_COOKIE = "adelmsp.portal";
const SESSION_DAYS = 30;

export async function hashPortalPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 32)) as Buffer;
  return `scrypt:${salt}:${hash.toString("hex")}`;
}

export async function verifyPortalPassword(password: string, stored: string) {
  const [algo, salt, hex] = stored.split(":");
  if (algo !== "scrypt" || !salt || !hex) return false;
  const hash = (await scryptAsync(password, salt, 32)) as Buffer;
  const expected = Buffer.from(hex, "hex");
  if (hash.length !== expected.length) return false;
  return timingSafeEqual(hash, expected);
}

export function createPortalToken() {
  const token = randomBytes(32).toString("hex");
  return { token, tokenHash: hashPortalToken(token) };
}

export function hashPortalToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function portalSessionExpiry() {
  return new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
}

export function portalCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
