import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "../test/render";
import { addBooking, signInAs } from "../test/server";
import { toDateInput, zonedToUtc } from "../lib/datetime";

const TZ = "Asia/Kolkata";
const day = (offset: number) => toDateInput(new Date(Date.now() + offset * 86_400_000), TZ);
const at = (offset: number, time: string) => zonedToUtc(day(offset), time, TZ).toISOString();
const plus = (iso: string, mins: number) => new Date(new Date(iso).getTime() + mins * 60_000).toISOString();

function seed() {
  signInAs("priya@meetspace.dev");
  addBooking({ roomId: "r-orion", ownerId: "u-priya", title: "Later meeting", attendees: 3, start: at(2, "11:00"), end: plus(at(2, "11:00"), 60) });
  addBooking({ roomId: "r-vega", ownerId: "u-priya", title: "Soon meeting", attendees: 5, start: at(1, "10:00"), end: plus(at(1, "10:00"), 30) });
  addBooking({ roomId: "r-vega", ownerId: "u-admin", title: "Not mine", attendees: 2, start: at(1, "12:00"), end: plus(at(1, "12:00"), 30) });
  addBooking({ roomId: "r-orion", ownerId: "u-priya", title: "Old meeting", attendees: 2, start: at(-3, "09:00"), end: plus(at(-3, "09:00"), 60) });
}

describe("My bookings", () => {
  it("groups upcoming bookings by day in time order and hides others' bookings", async () => {
    seed();
    renderApp("/bookings");
    const days = await screen.findAllByRole("heading", { level: 2 });
    expect(days).toHaveLength(2);
    const items = within(screen.getByRole("main")).getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toMatch(/10:00 AM – 10:30 AM.*Soon meeting.*Vega/);
    expect(items[1]).toMatch(/Later meeting/);
    expect(screen.queryByText("Not mine")).not.toBeInTheDocument();
    expect(screen.queryByText("Old meeting")).not.toBeInTheDocument();
  });

  it("switches to past bookings without action buttons", async () => {
    seed();
    const { user } = renderApp("/bookings");
    await screen.findByText("Soon meeting");
    await user.click(screen.getByRole("button", { name: "Past" }));
    expect(await screen.findByText("Old meeting")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Cancel/ })).not.toBeInTheDocument();
  });

  it("cancels after confirmation and can undo", async () => {
    seed();
    const { user } = renderApp("/bookings");
    await user.click(await screen.findByRole("button", { name: /^Cancel Soon meeting/ }));
    const dialog = screen.getByRole("dialog", { name: 'Cancel "Soon meeting"?' });
    await user.click(within(dialog).getByRole("button", { name: "Cancel booking" }));

    expect(await screen.findByText('Cancelled "Soon meeting".')).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Cancel Soon meeting/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText('Restored "Soon meeting".')).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^Cancel Soon meeting/ })).toBeInTheDocument();
  });

  it("offers to cancel later weeks of a weekly series", async () => {
    signInAs("priya@meetspace.dev");
    for (const w of [0, 7, 14]) {
      addBooking({ roomId: "r-orion", ownerId: "u-priya", seriesId: "s-1", title: "Standup", attendees: 2, start: at(1 + w, "09:00"), end: plus(at(1 + w, "09:00"), 30) });
    }
    const { user } = renderApp("/bookings");
    const cancels = await screen.findAllByRole("button", { name: /^Cancel Standup/ });
    expect(cancels).toHaveLength(3);
    await user.click(cancels[1]!);
    await user.click(screen.getByRole("radio", { name: "This and all later weeks" }));
    await user.click(screen.getByRole("button", { name: "Cancel this and later weeks" }));
    expect(await screen.findByText('Cancelled "Standup" and later weeks.')).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Cancel Standup/ })).toHaveLength(1);
  });

  it("reschedules, and explains when the new time is taken", async () => {
    seed();
    const { user } = renderApp("/bookings");
    await user.click(await screen.findByRole("button", { name: /^Reschedule Soon meeting/ }));
    let dialog = screen.getByRole("dialog");
    await user.selectOptions(within(dialog).getByLabelText("Start"), "12:00"); // clashes with "Not mine" in Vega
    await user.click(within(dialog).getByRole("button", { name: "Save new time" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/Vega is already booked/);

    await user.selectOptions(within(dialog).getByLabelText("Start"), "14:00");
    await user.click(within(dialog).getByRole("button", { name: "Save new time" }));
    expect(await screen.findByText(/Moved "Soon meeting" to .*2:00 – 2:30 PM\./)).toBeInTheDocument();
    dialog = screen.queryByRole("dialog")!;
    expect(dialog).not.toBeInTheDocument();
  });

  it("shows an empty state", async () => {
    signInAs("priya@meetspace.dev");
    renderApp("/bookings");
    expect(await screen.findByText("No upcoming bookings")).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Find a room" })).toBeInTheDocument();
  });
});
