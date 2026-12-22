import { cell, istDate, mouseDrag, signIn, test } from "./helpers";

// Regenerates the images in docs/screenshots. Skipped in normal runs: SCREENSHOTS=1 npx playwright test screenshots
test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to regenerate docs images");

const shot = (name: string) => ({ path: `docs/screenshots/${name}.png`, fullPage: false });

test("capture screenshots", async ({ page }) => {
  await signIn(page, "priya");
  const date = istDate(1);
  await page.goto(`/?date=${date}&time=11:00&dur=60&people=4`);
  await page.getByRole("heading", { name: /rooms free/ }).waitFor();
  await page.screenshot(shot("find-a-room"));

  await page.getByRole("button", { name: "Book Andromeda" }).click().catch(() => page.getByRole("button", { name: /^Book / }).first().click());
  await page.getByRole("dialog").getByLabel("Meeting title").fill("Design review");
  await page.screenshot(shot("booking-dialog"));
  await page.keyboard.press("Escape");

  await page.goto(`/calendar?date=${date}`);
  await page.getByRole("grid").waitFor();
  await mouseDrag(page, cell(page, "Lyra", "5:00 PM"), cell(page, "Lyra", "6:00 PM"));
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.screenshot(shot("calendar"));

  await page.goto("/bookings");
  await page.getByRole("heading", { name: "My bookings", level: 1 }).waitFor();
  await page.screenshot(shot("my-bookings"));

  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "admin");
  await page.goto("/admin");
  await page.getByRole("figure", { name: "Utilisation by room" }).waitFor();
  await page.screenshot({ ...shot("admin"), fullPage: true });

  await page.getByRole("radio", { name: "Dark theme" }).click();
  await page.goto(`/calendar?date=${date}`);
  await page.getByRole("grid").waitFor();
  await page.screenshot(shot("calendar-dark"));
});
