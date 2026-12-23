import { expect, test as base, type Page } from "@playwright/test";

export const USERS = {
  admin: { email: "admin@meetspace.dev", password: "Admin@12345" },
  priya: { email: "priya@meetspace.dev", password: "Priya@12345" },
  arjun: { email: "arjun@meetspace.dev", password: "Arjun@12345" },
} as const;

/** Every test fails if the page logs a CSP violation or an uncaught error. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (m) => {
        if (m.type() === "error" && !/Failed to load resource.*40[19]/.test(m.text())) errors.push(m.text());
      });
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "console errors / CSP violations").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function signIn(page: Page, who: keyof typeof USERS) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(USERS[who].email);
  await page.getByLabel(/^Password/).fill(USERS[who].password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Find a room", level: 1 })).toBeVisible();
}

/** A date N days ahead in IST (the seeded users' zone). Evening slots are never used by the seed data. */
export function istDate(daysAhead: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + daysAhead * 86_400_000));
}

export const cell = (page: Page, room: string, time: string) => page.getByRole("gridcell", { name: new RegExp(`^${room}, ${time},`) });

/** Real mouse drag between two elements (center to center), in small steps like a person would. */
export async function mouseDrag(page: Page, from: { boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null> }, to: typeof from) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}
