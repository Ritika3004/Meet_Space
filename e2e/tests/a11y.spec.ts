import AxeBuilder from "@axe-core/playwright";
import { expect, istDate, signIn, test } from "./helpers";

// Real browser, real CSS: unlike the jsdom tests, this includes colour contrast.
const PAGES = [
  { name: "Find a room", path: () => `/?date=${istDate(1)}&time=10:00&dur=60`, heading: "Find a room" },
  { name: "Calendar", path: () => `/calendar?date=${istDate(1)}`, heading: "Calendar" },
  { name: "My bookings", path: () => "/bookings", heading: "My bookings" },
  { name: "Admin", path: () => "/admin", heading: "Admin" },
];

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem("ms-theme", t), theme);
    });

    test("sign-in page has no WCAG 2.2 AA violations", async ({ page }) => {
      await page.goto("/login");
      await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
    });

    for (const p of PAGES) {
      test(`${p.name} has no WCAG 2.2 AA violations`, async ({ page }) => {
        await signIn(page, "admin");
        await page.goto(p.path());
        await expect(page.getByRole("heading", { name: p.heading, level: 1 })).toBeVisible();
        await page.waitForLoadState("networkidle");
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
      });
    }
  });
}
