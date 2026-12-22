import type { NextFunction, Request, Response } from "express";
import type { User } from "@meetspace/shared";
import type { Db } from "../db/pool";
import { AppError, forbidden } from "../lib/errors";
import { SESSION_COOKIE, verifyToken } from "../lib/auth-token";
import { toUser, type UserRow } from "../lib/mappers";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request { user?: User }
  }
}

/** Loads the user on every request, so a role change or deleted account takes effect immediately. */
export const requireAuth = (db: Db, secret: string) => async (req: Request, _res: Response, next: NextFunction) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE];
  const payload = typeof token === "string" ? verifyToken(token, secret) : null;
  if (!payload) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  const { rows } = await db.query<UserRow>("SELECT id, name, email, role, time_zone FROM users WHERE id = $1", [payload.sub]);
  if (!rows[0]) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  req.user = toUser(rows[0]);
  next();
};

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (req.user?.role !== "admin") throw forbidden("Only admins can do that.");
  next();
};

export const currentUser = (req: Request): User => {
  if (!req.user) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  return req.user;
};
