import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { User } from "@meetspace/shared";

/** A tiny in-memory fake of the auth API, so component tests run without the real server. */
interface Account extends User { password: string }
const seed = (): Account[] => [
  { id: "u-admin", name: "Meera Admin", email: "admin@meetspace.dev", password: "Admin@12345", role: "admin", timeZone: "Asia/Kolkata" },
  { id: "u-priya", name: "Priya Sharma", email: "priya@meetspace.dev", password: "Priya@12345", role: "employee", timeZone: "Asia/Kolkata" },
];
let accounts = seed();
let sessionUserId: string | null = null;

export function resetDb() {
  accounts = seed();
  sessionUserId = null;
}
export function signInAs(email: string) {
  sessionUserId = accounts.find((a) => a.email === email)?.id ?? null;
}

const publicUser = ({ password: _pw, ...u }: Account): User => u;
const err = (status: number, code: string, message: string, details?: unknown) => HttpResponse.json({ error: { code, message, details } }, { status });

export const handlers = [
  http.get("*/api/auth/me", () => {
    const me = accounts.find((a) => a.id === sessionUserId);
    return me ? HttpResponse.json(publicUser(me)) : err(401, "UNAUTHENTICATED", "Please sign in.");
  }),
  http.post("*/api/auth/login", async ({ request }) => {
    const body = (await request.json()) as { email: string; password: string };
    const acct = accounts.find((a) => a.email === body.email && a.password === body.password);
    if (!acct) return err(401, "INVALID_CREDENTIALS", "Incorrect email or password.");
    sessionUserId = acct.id;
    return HttpResponse.json(publicUser(acct));
  }),
  http.post("*/api/auth/register", async ({ request }) => {
    const body = (await request.json()) as Omit<Account, "id" | "role">;
    if (accounts.some((a) => a.email === body.email)) return err(409, "EMAIL_TAKEN", "An account with this email already exists.");
    const acct: Account = { ...body, id: `u-${accounts.length + 1}`, role: "employee" };
    accounts.push(acct);
    sessionUserId = acct.id;
    return HttpResponse.json(publicUser(acct), { status: 201 });
  }),
  http.post("*/api/auth/logout", () => {
    sessionUserId = null;
    return new HttpResponse(null, { status: 204 });
  }),
  http.patch("*/api/auth/me", async ({ request }) => {
    const me = accounts.find((a) => a.id === sessionUserId);
    if (!me) return err(401, "UNAUTHENTICATED", "Please sign in.");
    Object.assign(me, (await request.json()) as Partial<User>);
    return HttpResponse.json(publicUser(me));
  }),
];

export const server = setupServer(...handlers);
export { http, HttpResponse };
