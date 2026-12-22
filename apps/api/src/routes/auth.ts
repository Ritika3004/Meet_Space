import { Router } from "express";
import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { loginSchema, registerSchema, updateProfileSchema } from "@meetspace/shared";
import type { Config } from "../config";
import type { Db } from "../db/pool";
import { AppError } from "../lib/errors";
import { cookieOptions, SESSION_COOKIE, signToken } from "../lib/auth-token";
import { toUser, type UserRow } from "../lib/mappers";
import { currentUser, requireAuth } from "../middleware/auth";

// Cost 12 in real use; tests use the minimum so the suite stays fast.
const BCRYPT_ROUNDS = process.env.NODE_ENV === "test" ? 4 : 12;
// Compared against when the email doesn't exist, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", BCRYPT_ROUNDS);
const USER_COLUMNS = "id, name, email, role, time_zone";

export function authRouter(db: Db, config: Config) {
  const router = Router();
  const auth = requireAuth(db, config.JWT_SECRET);
  const loginLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: config.NODE_ENV === "test" ? 1000 : 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "TOO_MANY_REQUESTS", message: "Too many sign-in attempts. Try again in 15 minutes." } });
    },
  });

  const startSession = (res: import("express").Response, user: UserRow) => {
    res.cookie(SESSION_COOKIE, signToken({ sub: user.id, role: user.role }, config.JWT_SECRET), cookieOptions(config.isProd));
  };

  router.post("/register", loginLimiter, async (req, res) => {
    const input = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    // Role is never taken from the request: new accounts are always employees.
    const { rows } = await db
      .query<UserRow>(
        `INSERT INTO users (name, email, password_hash, time_zone) VALUES ($1, $2, $3, $4) RETURNING ${USER_COLUMNS}`,
        [input.name, input.email, hash, input.timeZone],
      )
      .catch((err: { code?: string }) => {
        if (err.code === "23505") throw new AppError(409, "EMAIL_TAKEN", "An account with this email already exists.");
        throw err;
      });
    const user = rows[0]!;
    startSession(res, user);
    res.status(201).json(toUser(user));
  });

  router.post("/login", loginLimiter, async (req, res) => {
    const input = loginSchema.parse(req.body);
    const { rows } = await db.query<UserRow & { password_hash: string }>(
      `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = $1`,
      [input.email],
    );
    const row = rows[0];
    const ok = await bcrypt.compare(input.password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !ok) throw new AppError(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    startSession(res, row);
    res.json(toUser(row));
  });

  router.post("/logout", (_req, res) => {
    res.clearCookie(SESSION_COOKIE, { ...cookieOptions(config.isProd), maxAge: undefined });
    res.status(204).end();
  });

  router.get("/me", auth, (req, res) => {
    res.json(currentUser(req));
  });

  router.patch("/me", auth, async (req, res) => {
    const input = updateProfileSchema.parse(req.body);
    const { rows } = await db.query<UserRow>(
      `UPDATE users SET name = COALESCE($2, name), time_zone = COALESCE($3, time_zone) WHERE id = $1 RETURNING ${USER_COLUMNS}`,
      [currentUser(req).id, input.name ?? null, input.timeZone ?? null],
    );
    res.json(toUser(rows[0]!));
  });

  return router;
}
