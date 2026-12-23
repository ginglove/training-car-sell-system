import { getToken } from "next-auth/jwt";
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

/** Returns the decoded session only if the cookie is genuine and not expired. */
export async function readSession(req: NextRequest) {
  for (const cookieName of SESSION_COOKIES) {
    if (!req.cookies.getAll().some((c) => c.name.startsWith(cookieName))) continue;
    const token = await getToken({ req, cookieName, secret: AUTH_SECRET });
    if (token?.sub) return token;
  }
  return null;
}
