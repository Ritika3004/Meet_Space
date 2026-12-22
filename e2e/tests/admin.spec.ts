import { expect, signIn, test } from "./helpers";

test("admin sees usage charts with a table view and can close a room", async ({ page }) => {
  await signIn(page, "admin");
  await page.getByRole("link", { name: "Admin" }).click();
  const chart = page.getByRole("figure", { name: "Utilisation by room" });
  await expect(chart).toBeVisible();
  await chart.getByRole("button", { name: "Show as table" }).click();
  await expect(chart.getByRole("table")).toContainText("Atlas");

  const row = page.getByRole("row", { name: /^Nova/ });
  await row.getByRole("button", { name: "Close Nova for maintenance" }).click();
  await expect(row.getByText("Maintenance")).toBeVisible();
  await row.getByRole("button", { name: "Reopen Nova" }).click();
  await expect(row.getByText("Open", { exact: true })).toBeVisible();
});

test("employees can't reach the admin page", async ({ page }) => {
  await signIn(page, "priya");
  await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Find a room", level: 1 })).toBeVisible();
});
