import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderUi } from "../../test/render";
import { Button, Modal, TextField, useToast } from ".";

describe("Button", () => {
  it("is disabled and busy while loading", () => {
    renderUi(<Button loading>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
  });
  it("defaults to type=button so it never submits a form by accident", () => {
    renderUi(<Button>Click</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });
});

describe("TextField", () => {
  it("links the label, hint and error to the input", () => {
    const { rerender } = renderUi(<TextField label="Email" hint="Use your work email" />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAccessibleDescription("Use your work email");
    expect(input).not.toHaveAttribute("aria-invalid");

    rerender(<TextField label="Email" hint="Use your work email" error="Enter a valid email address." />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter a valid email address.");
  });
});

describe("Modal", () => {
  function Harness({ onClose }: { onClose?: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open</Button>
        <Modal open={open} onClose={() => { onClose?.(); setOpen(false); }} title="Book Orion" description="Tue 3:00 PM">
          <input aria-label="Title" data-autofocus />
        </Modal>
      </>
    );
  }

  it("opens as a labelled dialog and closes with the close button", async () => {
    const onClose = vi.fn();
    const { user } = renderUi(<Harness onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Book Orion" });
    expect(screen.getByLabelText("Title")).toHaveFocus(); // data-autofocus wins over the close button
    expect(dialog).toHaveAccessibleDescription("Tue 3:00 PM");
    await user.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Toast", () => {
  function Trigger({ onUndo }: { onUndo: () => void }) {
    const toast = useToast();
    return <Button onClick={() => toast({ message: "Booking cancelled", action: { label: "Undo", onClick: onUndo } })}>Cancel</Button>;
  }

  it("announces the message and runs the action", async () => {
    const onUndo = vi.fn();
    const { user } = renderUi(<Trigger onUndo={onUndo} />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("status")).toHaveTextContent("Booking cancelled");
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledOnce();
    expect(screen.queryByText("Booking cancelled")).not.toBeInTheDocument();
  });
});
