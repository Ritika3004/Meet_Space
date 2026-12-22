import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp } from "../test/render";
import { addBooking, signInAs } from "../test/server";
import { toDateInput, zonedToUtc } from "../lib/datetime";

const TZ = "Asia/Kolkata"; // Priya's zone in the fake API
const tomorrow = toDateInput(new Date(Date.now() + 86_400_000), TZ);
const at = (time: string) => zonedToUtc(tomorrow, time, TZ).toISOString();

function card(name: string) {
  return screen.getByRole("article", { name });
}

describe("Find a room", () => {
  it("lists rooms with free, busy and maintenance status, free rooms first", async () => {
    signInAs("priya@meetspace.dev");
    addBooking({ roomId: "r-orion", ownerId: "u-admin", title: "Secret", attendees: 2, start: at("15:00"), end: at("16:00") });
    renderApp(`/?date=${tomorrow}&time=15:00&dur=60`);

    expect(await screen.findByRole("heading", { name: /2 of 4 rooms free/ })).toBeInTheDocument();
    expect(within(card("Orion")).getByText("Busy")).toBeInTheDocument();
    expect(within(card("Andromeda")).getByText("Free")).toBeInTheDocument();
    expect(within(card("Pegasus")).getByText("Maintenance")).toBeInTheDocument();
    const names = screen.getAllByRole("article").map((a) => within(a).getByRole("heading").textContent);
    expect(names).toEqual(["Andromeda", "Vega", "Orion", "Pegasus"]);
    expect(within(card("Orion")).queryByRole("button", { name: /book/i })).not.toBeInTheDocument();
  });

  it("filters by people and equipment, and keeps filters in the URL", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp(`/?date=${tomorrow}&time=10:00&dur=60`);
    await screen.findByRole("article", { name: "Orion" });

    await user.type(screen.getByLabelText("People"), "6");
    await user.click(screen.getByRole("button", { name: "Video", pressed: false }));

    expect(await screen.findByRole("heading", { name: /2 of 2 rooms free/ })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Orion" })).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("people=6");
    expect(screen.getByTestId("location")).toHaveTextContent("eq=video");
  });

  it("shows an empty state with a way out", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp(`/?date=${tomorrow}&time=10:00&dur=60&people=50`);
    expect(await screen.findByText("No rooms match these filters")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByRole("article", { name: "Orion" })).toBeInTheDocument();
  });

  it("books a room, closes the dialog and confirms with a toast", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp(`/?date=${tomorrow}&time=15:00&dur=60&people=3`);
    await user.click(await screen.findByRole("button", { name: "Book Andromeda" }));

    const dialog = screen.getByRole("dialog", { name: "Book Andromeda" });
    expect(dialog).toHaveAccessibleDescription(/3:00 – 4:00 PM \(GMT\+5:30\)/);
    expect(within(dialog).getByLabelText(/number of people/i)).toHaveValue(3);
    await user.type(within(dialog).getByLabelText(/meeting title/i), "Design review");
    await user.click(within(dialog).getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText(/Booked Andromeda for .* 3:00 – 4:00 PM\./)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /2 of 4 rooms free/ })).toBeInTheDocument();
  });

  it("checks the title and room capacity before sending", async () => {
    signInAs("priya@meetspace.dev");
    const { user } = renderApp(`/?date=${tomorrow}&time=15:00&dur=60`);
    await user.click(await screen.findByRole("button", { name: "Book Orion" }));
    const dialog = screen.getByRole("dialog");
    const people = within(dialog).getByLabelText(/number of people/i);
    await user.clear(people);
    await user.type(people, "9");
    await user.click(within(dialog).getByRole("button", { name: "Confirm booking" }));
    expect(within(dialog).getByLabelText(/meeting title/i)).toHaveAccessibleDescription("Add a title.");
    expect(people).toHaveAccessibleDescription("Orion fits 4 people.");
  });

  it("explains a weekly-series clash and books nothing", async () => {
    signInAs("priya@meetspace.dev");
    const twoWeeksOn = (t: string) => new Date(new Date(at(t)).getTime() + 14 * 86_400_000).toISOString();
    addBooking({ roomId: "r-vega", ownerId: "u-admin", title: "x", attendees: 2, start: twoWeeksOn("15:00"), end: twoWeeksOn("16:00") });
    const { user } = renderApp(`/?date=${tomorrow}&time=15:00&dur=60`);
    await user.click(await screen.findByRole("button", { name: "Book Vega" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/meeting title/i), "Standup");
    await user.selectOptions(within(dialog).getByLabelText("Repeat"), "Weekly, 4 weeks in total");
    await user.click(within(dialog).getByRole("button", { name: "Confirm booking" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent(/Vega is already booked on: .*3:00 – 4:00 PM\. Nothing was booked\./);
  });
});
