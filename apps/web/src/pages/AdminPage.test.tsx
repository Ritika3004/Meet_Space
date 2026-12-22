import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "../test/render";
import { addBooking, signInAs } from "../test/server";

async function open() {
  signInAs("admin@meetspace.dev");
  const utils = renderApp("/admin");
  await screen.findByRole("table", { name: "Rooms" });
  return utils;
}
const row = (name: string) => screen.getByRole("rowheader", { name }).closest("tr")!;

describe("Admin", () => {
  it("adds a room using the shared validation rules", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Add room" }));
    const dialog = screen.getByRole("dialog", { name: "Add a room" });
    await user.click(within(dialog).getByRole("button", { name: "Add room" }));
    expect(within(dialog).getByLabelText(/room name/i)).toHaveAttribute("aria-invalid", "true");

    await user.type(within(dialog).getByLabelText(/room name/i), "Lyra");
    await user.click(within(dialog).getByRole("checkbox", { name: "Video" }));
    await user.click(within(dialog).getByRole("button", { name: "Add room" }));
    expect(await screen.findByText("Added Lyra.")).toBeInTheDocument();
    expect(await screen.findByRole("rowheader", { name: "Lyra" })).toBeInTheDocument();
  });

  it("shows a duplicate room name on the name field", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Add room" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/room name/i), "orion");
    await user.click(within(dialog).getByRole("button", { name: "Add room" }));
    expect(await within(dialog).findByText("A room with this name already exists.")).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/room name/i)).toHaveFocus();
  });

  it("closes and reopens a room for maintenance", async () => {
    const { user } = await open();
    await user.click(within(row("Orion")).getByRole("button", { name: "Close Orion for maintenance" }));
    expect(await screen.findByText("Orion is closed for maintenance.")).toBeInTheDocument();
    expect(await within(row("Orion")).findByText("Maintenance")).toBeInTheDocument();
    await user.click(within(row("Orion")).getByRole("button", { name: "Reopen Orion" }));
    expect(await within(row("Orion")).findByText("Open")).toBeInTheDocument();
  });

  it("refuses to delete a room with upcoming bookings and offers to close it instead", async () => {
    addBooking({ roomId: "r-vega", ownerId: "u-priya", title: "x", attendees: 2, start: new Date(Date.now() + 86_400_000).toISOString(), end: new Date(Date.now() + 90_000_000).toISOString() });
    const { user } = await open();
    await user.click(within(row("Vega")).getByRole("button", { name: "Delete Vega" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Vega?" });
    await user.click(within(dialog).getByRole("button", { name: "Delete room" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("This room has 1 upcoming booking.");
    await user.click(within(dialog).getByRole("button", { name: "Close for maintenance instead" }));
    expect(await screen.findByText("Vega is closed for maintenance.")).toBeInTheDocument();
  });

  it("deletes a room with no bookings", async () => {
    const { user } = await open();
    await user.click(within(row("Andromeda")).getByRole("button", { name: "Delete Andromeda" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete room" }));
    expect(await screen.findByText("Deleted Andromeda.")).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Andromeda" })).not.toBeInTheDocument();
  });

  it("shows usage as stat tiles, labelled bars and a table view", async () => {
    addBooking({ roomId: "r-orion", ownerId: "u-priya", title: "x", attendees: 2, start: "2026-12-21T04:30:00Z", end: "2026-12-21T07:30:00Z" });
    const { user } = await open();
    expect(await screen.findByText("Busiest room")).toBeInTheDocument();
    const chart = screen.getByRole("figure", { name: "Utilisation by room" });
    expect(within(chart).getByRole("img", { name: "Orion: 7% (3 h booked)" })).toBeInTheDocument();
    await user.click(within(chart).getByRole("button", { name: "Show as table" }));
    const table = within(chart).getByRole("table", { name: "Utilisation by room" });
    expect(within(table).getByRole("row", { name: "Orion 7% (3 h booked)" })).toBeInTheDocument();
  });

  it("hides the Admin page from employees", async () => {
    signInAs("priya@meetspace.dev");
    renderApp("/admin");
    expect(await screen.findByRole("heading", { name: "Find a room" })).toBeInTheDocument();
  });
});
