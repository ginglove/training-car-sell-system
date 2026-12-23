import { decode, getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";

// Edge-safe: imported by the middleware, so keep database code out of this file.

export const AUTH_SECRET =
  process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "autodealer-secret-key-production-2026";

// Auth.js uses the __Secure- name on HTTPS and the plain one on HTTP.
const SESSION_COOKIES = ["__Secure-authjs.session-token", "authjs.session-token"];

export const ALL_SESSION_COOKIES = [
  ...SESSION_COOKIES,
  "__Secure-next-auth.session-token",
  "next-auth.session-token",
];

/** The cookie name Auth.js uses for this request; it also salts the token. */
export function sessionCookieName(req: Request): string {
  const siteUrl = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  const protocol = siteUrl
    ? new URL(siteUrl).protocol
    : req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || new URL(req.url).protocol;
  return protocol.startsWith("https") ? SESSION_COOKIES[0] : SESSION_COOKIES[1];
}

/**
 * Returns the decoded session only if the token is genuine and not expired.
 * An explicit `Authorization: Bearer` token takes priority over the cookie.
 */
export async function readSession(req: NextRequest) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];

  for (const cookieName of SESSION_COOKIES) {
    if (bearer) {
      const token = await decode({ token: bearer, secret: AUTH_SECRET, salt: cookieName }).catch(() => null);
      if (token?.sub) return token;
      continue;
    }
    if (!req.cookies.getAll().some((c) => c.name.startsWith(cookieName))) continue;
    const token = await getToken({ req, cookieName, secret: AUTH_SECRET });
    if (token?.sub) return token;
  }
  return null;
}
