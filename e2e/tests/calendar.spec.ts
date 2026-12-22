import { cell, expect, istDate, mouseDrag, signIn, test } from "./helpers";

test("drag to book, then drag the booking to another room", async ({ page }) => {
  await signIn(page, "priya");
  await page.goto(`/calendar?date=${istDate(4)}`);
  await expect(page.getByRole("grid")).toBeVisible();

  await mouseDrag(page, cell(page, "Vega", "7:00 PM"), cell(page, "Vega", "8:00 PM"));
  const dialog = page.getByRole("dialog", { name: "Book Vega" });
  await expect(dialog).toContainText("7:00 – 8:30 PM");
  await dialog.getByLabel("Meeting title").fill("Drag booked");
  await dialog.getByRole("button", { name: "Confirm booking" }).click();
  await expect(cell(page, "Vega", "7:30 PM")).toHaveAccessibleName("Vega, 7:30 PM, your booking: Drag booked");

  const block = page.locator("[data-block]", { hasText: "Drag booked" });
  await mouseDrag(page, block, cell(page, "Atlas", "7:30 PM"));
  await expect(page.getByText(/Moved "Drag booked" to Atlas/)).toBeVisible();
  await expect(cell(page, "Atlas", "7:00 PM")).toHaveAccessibleName(/your booking: Drag booked/);
  await expect(cell(page, "Vega", "7:00 PM")).toHaveAccessibleName("Vega, 7:00 PM, free");
});

test("books with the keyboard only", async ({ page }) => {
  await signIn(page, "priya");
  await page.goto(`/calendar?date=${istDate(5)}`);
  await cell(page, "Polaris", "6:00 PM").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Polaris, 6:00 PM to 7:30 PM. Press Enter to book.")).toBeAttached();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Book Polaris" });
  await expect(dialog.getByLabel("Meeting title")).toBeFocused();
  await page.keyboard.type("Keyboard sync");
  await page.keyboard.press("Enter"); // submits the form
  await expect(cell(page, "Polaris", "7:00 PM")).toHaveAccessibleName(/your booking: Keyboard sync/);
});
