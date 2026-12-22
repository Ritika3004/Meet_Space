import { expect, istDate, signIn, test } from "./helpers";

test("find a room, book it, see it in My bookings, cancel and undo", async ({ page }) => {
  await signIn(page, "priya");
  const date = istDate(2);
  await page.goto(`/?date=${date}&time=18:00&dur=60&people=4&eq=video`);

  await expect(page.getByRole("heading", { name: /rooms free/ })).toBeVisible();
  await page.getByRole("button", { name: "Book Andromeda" }).click();
  const dialog = page.getByRole("dialog", { name: "Book Andromeda" });
  await expect(dialog).toContainText("6:00 – 7:00 PM");
  await dialog.getByLabel("Meeting title").fill("E2E planning");
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(page.getByText(/Booked Andromeda for .*6:00 – 7:00 PM\./)).toBeVisible();

  // The room is now busy for the same search.
  await expect(page.getByRole("article", { name: "Andromeda" }).getByText("Busy")).toBeVisible();

  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByText("E2E planning")).toBeVisible();
  await page.getByRole("button", { name: /^Cancel E2E planning/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText('Cancelled "E2E planning".')).toBeVisible();
  await expect(page.getByText("E2E planning", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText('Restored "E2E planning".')).toBeVisible();
  await expect(page.getByText("E2E planning", { exact: true })).toBeVisible();
});

test("keeps other people's booking details private", async ({ browser }) => {
  const date = istDate(3);
  const priya = await browser.newPage();
  await signIn(priya, "priya");
  await priya.goto(`/?date=${date}&time=19:00&dur=60`);
  await priya.getByRole("button", { name: "Book Lyra" }).click();
  await priya.getByRole("dialog").getByLabel("Meeting title").fill("Confidential 1:1");
  await priya.getByRole("dialog").getByRole("button", { name: "Confirm booking" }).click();
  await expect(priya.getByText(/Booked Lyra/)).toBeVisible();

  const arjun = await browser.newPage({ timezoneId: "Europe/London" });
  await signIn(arjun, "arjun");
  await arjun.goto(`/calendar?date=${date}`);
  // Arjun's profile is London time: 19:00 IST is 1:30 PM there. He sees "booked", never the title.
  await expect(arjun.getByRole("gridcell", { name: "Lyra, 1:30 PM, booked" })).toBeVisible();
  await expect(arjun.getByText("Confidential 1:1")).toHaveCount(0);

  const admin = await browser.newPage();
  await signIn(admin, "admin");
  await admin.goto(`/calendar?date=${date}`);
  await expect(admin.getByRole("gridcell", { name: /^Lyra, 7:00 PM, booked: Confidential 1:1 by Priya Sharma$/ })).toBeVisible();
});
