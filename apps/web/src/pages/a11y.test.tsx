import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp } from "../test/render";
import { addBooking, signInAs } from "../test/server";
import { axeViolations } from "../test/axe";
import { toDateInput, zonedToUtc } from "../lib/datetime";

const tomorrow = toDateInput(new Date(Date.now() + 86_400_000), "Asia/Kolkata");
const at = (t: string) => zonedToUtc(tomorrow, t, "Asia/Kolkata").toISOString();

afterEach(() => document.documentElement.classList.remove("dark"));

// axe walks every node (the time-zone list alone has ~400 options), so allow extra time under parallel load.
describe("automated accessibility checks (axe-core, WCAG 2.2 AA)", { timeout: 30_000 }, () => {
  it.each([
    ["Sign in", "/login", null, "Welcome back"],
    ["Create account", "/register", null, "Create your account"],
    ["Find a room", `/?date=${tomorrow}&time=10:00&dur=60`, "priya@meetspace.dev", "Find a room"],
    ["My bookings", "/bookings", "priya@meetspace.dev", "My bookings"],
    ["Calendar", `/calendar?date=${tomorrow}`, "priya@meetspace.dev", "Calendar"],
    ["Admin", "/admin", "admin@meetspace.dev", "Admin"],
  ])("%s has no violations", async (_name, path, user, heading) => {
    if (user) signInAs(user);
    addBooking({ roomId: "r-orion", ownerId: "u-priya", title: "Sync", attendees: 2, start: at("10:00"), end: at("11:00") });
    renderApp(path);
    await screen.findByRole("heading", { level: 1, name: heading });
    // Let lists/grids that load after the heading finish rendering.
    await new Promise((r) => setTimeout(r, 50));
    expect(await axeViolations()).toEqual([]);
  });

  it("the booking dialog has no violations", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp(`/?date=${tomorrow}&time=15:00&dur=60`);
    await user.click(await screen.findByRole("button", { name: "Book Orion" }));
    await screen.findByRole("dialog");
    expect(await axeViolations()).toEqual([]);
  });
});

describe("theme", () => {
  it("switches to dark mode and remembers the choice", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp("/bookings");
    await user.click(await screen.findByRole("radio", { name: "Dark theme" }));
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("ms-theme")).toBe("dark");
    await user.click(screen.getByRole("radio", { name: "Light theme" }));
    expect(document.documentElement).not.toHaveClass("dark");
    await user.click(screen.getByRole("radio", { name: "System theme" }));
    expect(localStorage.getItem("ms-theme")).toBeNull();
  });
});
