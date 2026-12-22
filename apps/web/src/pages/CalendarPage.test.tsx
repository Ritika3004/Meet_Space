import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderApp } from "../test/render";
import { addBooking, http, HttpResponse, server, signInAs } from "../test/server";
import { toDateInput, zonedToUtc } from "../lib/datetime";

const TZ = "Asia/Kolkata";
const tomorrow = toDateInput(new Date(Date.now() + 86_400_000), TZ);
const at = (time: string) => zonedToUtc(tomorrow, time, TZ).toISOString();

const cell = (room: string, time: string) => screen.getByRole("gridcell", { name: new RegExp(`^${room}, ${time},`) });

/** jsdom has no layout, so point "elementFromPoint" at whichever cell the test says the pointer is over. */
function pointerOver(el: Element) {
  document.elementFromPoint = vi.fn(() => el);
}
async function drag(from: Element, to: Element) {
  pointerOver(from);
  fireEvent.pointerDown(from, { button: 0 });
  pointerOver(to);
  await act(async () => { fireEvent.pointerMove(document); });
  await act(async () => { fireEvent.pointerUp(document); });
}

afterEach(() => {
  // @ts-expect-error reset the stub
  delete document.elementFromPoint;
});

async function open(path = `/calendar?date=${tomorrow}`) {
  signInAs("priya@meetspace.dev");
  addBooking({ roomId: "r-orion", ownerId: "u-priya", title: "My sync", attendees: 2, start: at("10:00"), end: at("11:00") });
  addBooking({ roomId: "r-andromeda", ownerId: "u-admin", title: "Secret", attendees: 2, start: at("12:00"), end: at("13:00") });
  const utils = renderApp(path);
  await screen.findByRole("grid");
  return utils;
}

describe("Calendar", () => {
  it("labels every slot for screen readers, keeping others' bookings private", async () => {
    await open();
    expect(screen.getByRole("grid")).toHaveAccessibleName(/Room availability for/);
    expect(cell("Orion", "10:00 AM")).toHaveAccessibleName("Orion, 10:00 AM, your booking: My sync");
    expect(cell("Andromeda", "12:00 PM")).toHaveAccessibleName("Andromeda, 12:00 PM, booked");
    expect(cell("Vega", "3:00 PM")).toHaveAccessibleName("Vega, 3:00 PM, free");
    expect(cell("Pegasus", "3:00 PM")).toHaveAccessibleName("Pegasus, 3:00 PM, closed for maintenance");
    expect(screen.queryByText("Secret")).not.toBeInTheDocument();
  });

  it("books with the keyboard: Enter, arrows, Enter", async () => {
    const { user } = await open();
    cell("Vega", "3:00 PM").focus();
    await user.keyboard("{Enter}{ArrowRight}{ArrowRight}");
    expect(screen.getByText(/Vega, 3:00 PM to 4:30 PM\. Press Enter to book\./)).toBeInTheDocument();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Book Vega" });
    expect(dialog).toHaveAccessibleDescription(/3:00 – 4:30 PM/);
  });

  it("moves focus with arrow keys and cancels a selection with Escape", async () => {
    const { user } = await open();
    // Rows are sorted by floor, then name: Andromeda, Orion, Vega, Pegasus.
    cell("Andromeda", "3:00 PM").focus();
    await user.keyboard("{ArrowDown}");
    expect(cell("Orion", "3:00 PM")).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(cell("Orion", "3:30 PM")).toHaveFocus();
    await user.keyboard("{Enter}{Escape}");
    expect(screen.getByText("Selection cancelled.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("drag-selects free slots and stops before a busy one", async () => {
    await open();
    await drag(cell("Andromeda", "10:00 AM"), cell("Andromeda", "2:00 PM")); // 12:00–13:00 is busy
    expect(screen.getByRole("dialog", { name: "Book Andromeda" })).toHaveAccessibleDescription(/10:00 AM – 12:00 PM/);
  });

  it("opens details for someone else's booking without revealing them", async () => {
    const { user } = await open();
    cell("Andromeda", "12:00 PM").focus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Booked" });
    expect(within(dialog).getByText(/Details are private/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Reschedule" })).not.toBeInTheDocument();
  });

  it("moves my booking by dragging, updating the grid straight away", async () => {
    await open();
    const block = cell("Orion", "10:00 AM").parentElement!.querySelector("[data-block]")!;
    pointerOver(cell("Orion", "10:00 AM"));
    fireEvent.pointerDown(block, { button: 0 });
    pointerOver(cell("Vega", "2:00 PM"));
    await act(async () => { fireEvent.pointerMove(document); });
    await act(async () => { fireEvent.pointerUp(document); });

    // Optimistic: already in the new place before the server answers.
    expect(cell("Vega", "2:00 PM")).toHaveAccessibleName("Vega, 2:00 PM, your booking: My sync");
    expect(cell("Orion", "10:00 AM")).toHaveAccessibleName("Orion, 10:00 AM, free");
    expect(await screen.findByText(/Moved "My sync" to Vega, .*2:00 – 3:00 PM\./)).toBeInTheDocument();
  });

  it("puts the booking back if the server refuses the move", async () => {
    server.use(http.patch("*/api/bookings/:id", () => HttpResponse.json({ error: { code: "BOOKING_CONFLICT", message: "Taken" } }, { status: 409 })));
    await open();
    const block = cell("Orion", "10:00 AM").parentElement!.querySelector("[data-block]")!;
    pointerOver(cell("Orion", "10:00 AM"));
    fireEvent.pointerDown(block, { button: 0 });
    pointerOver(cell("Orion", "3:00 PM"));
    await act(async () => { fireEvent.pointerMove(document); });
    await act(async () => { fireEvent.pointerUp(document); });

    expect(await screen.findByText(/Couldn't move "My sync"\. Someone just booked Orion/)).toBeInTheDocument();
    expect(cell("Orion", "10:00 AM")).toHaveAccessibleName("Orion, 10:00 AM, your booking: My sync");
    expect(cell("Orion", "3:00 PM")).toHaveAccessibleName("Orion, 3:00 PM, free");
  });

  it("refuses to drop a booking on a busy slot", async () => {
    await open();
    const block = cell("Orion", "10:00 AM").parentElement!.querySelector("[data-block]")!;
    pointerOver(cell("Orion", "10:00 AM"));
    fireEvent.pointerDown(block, { button: 0 });
    pointerOver(cell("Andromeda", "12:00 PM"));
    await act(async () => { fireEvent.pointerMove(document); });
    await act(async () => { fireEvent.pointerUp(document); });
    expect(screen.getByText("That time isn't free. The booking stayed where it was.")).toBeInTheDocument();
    expect(cell("Orion", "10:00 AM")).toHaveAccessibleName(/your booking: My sync/);
  });

  it("navigates weeks and days through the URL", async () => {
    const { user } = await open();
    await user.click(screen.getByRole("button", { name: "Next week" }));
    const nextWeek = new Date(Date.UTC(+tomorrow.slice(0, 4), +tomorrow.slice(5, 7) - 1, +tomorrow.slice(8, 10) + 7)).toISOString().slice(0, 10);
    expect(screen.getByTestId("location")).toHaveTextContent(`date=${nextWeek}`);
    expect(within(screen.getByRole("navigation", { name: "Days of the week" })).getAllByRole("button")).toHaveLength(7);
  });
});
