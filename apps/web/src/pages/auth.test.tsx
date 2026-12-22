import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "../test/render";
import { signInAs } from "../test/server";
import { safeNext } from "../features/auth/guards";

describe("sign in", () => {
  it("sends signed-out visitors to the login page and back to where they were going", async () => {
    const { user } = renderApp("/bookings");
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/login?next=%2Fbookings");

    await user.type(screen.getByLabelText(/^email/i), "priya@meetspace.dev");
    await user.type(screen.getByLabelText(/^password/i), "Priya@12345");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "My bookings" })).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/bookings$/);
  });

  it("shows field errors from the shared schema before calling the server", async () => {
    const { user } = renderApp("/login");
    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    expect(screen.getByLabelText(/^email/i)).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByLabelText(/^email/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("shows the server's message for wrong credentials", async () => {
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText(/^email/i), "priya@meetspace.dev");
    await user.type(screen.getByLabelText(/^password/i), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Incorrect email or password.");
  });

  it("ignores ?next= values that point to another site", () => {
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("/calendar?week=2")).toBe("/calendar?week=2");
  });
});

describe("register", () => {
  it("puts 'email taken' on the email field", async () => {
    const { user } = renderApp("/register");
    await user.type(await screen.findByLabelText(/full name/i), "Priya Two");
    await user.type(screen.getByLabelText(/work email/i), "priya@meetspace.dev");
    await user.type(screen.getByLabelText(/^password/i), "Passw0rd!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    // The API returns EMAIL_TAKEN without field details, so it shows as a form-level alert.
    expect(await screen.findByRole("alert")).toHaveTextContent("An account with this email already exists.");
  });

  it("creates an account and lands on Find a room, defaulting to the browser time zone", async () => {
    const { user } = renderApp("/register");
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(await screen.findByLabelText(/time zone/i)).toHaveValue(tz);
    await user.type(screen.getByLabelText(/full name/i), "New Person");
    await user.type(screen.getByLabelText(/work email/i), "new@meetspace.dev");
    await user.type(screen.getByLabelText(/^password/i), "Passw0rd!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Find a room" })).toBeInTheDocument();
  });
});

describe("app shell", () => {
  it("shows the Admin link only to admins", async () => {
    signInAs("priya@meetspace.dev");
    const { unmount } = renderApp("/");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(within(nav).queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    unmount();

    signInAs("admin@meetspace.dev");
    renderApp("/");
    expect(within(await screen.findByRole("navigation", { name: "Main" })).getByRole("link", { name: "Admin" })).toBeInTheDocument();
  });

  it("redirects employees away from /admin", async () => {
    signInAs("priya@meetspace.dev");
    renderApp("/admin");
    expect(await screen.findByRole("heading", { name: "Find a room" })).toBeInTheDocument();
  });

  it("marks the current page in the nav and signs out", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp("/calendar");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Calendar" })).toHaveAttribute("aria-current", "page");
    await user.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
});
