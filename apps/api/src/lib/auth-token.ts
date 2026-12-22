import jwt from "jsonwebtoken";
import type { CookieOptions } from "express";
import type { Role } from "@meetspace/shared";

export const SESSION_COOKIE = "ms_session";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export interface TokenPayload {
  sub: string;
  role: Role;
}

export function signToken(payload: TokenPayload, secret: string): string {
  return jwt.sign(payload, secret, { algorithm: "HS256", expiresIn: MAX_AGE_SECONDS });
}

export function verifyToken(token: string, secret: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (typeof decoded === "object" && typeof decoded.sub === "string") return decoded as TokenPayload;
    return null;
  } catch {
    return null;
  }
}

export function cookieOptions(isProd: boolean): CookieOptions {
  // httpOnly: page JavaScript cannot read the token (limits XSS damage).
  // sameSite=lax: the browser won't send it on cross-site POST/PATCH/DELETE (CSRF protection).
  return { httpOnly: true, secure: isProd, sameSite: "lax", path: "/", maxAge: MAX_AGE_SECONDS * 1000 };
}
