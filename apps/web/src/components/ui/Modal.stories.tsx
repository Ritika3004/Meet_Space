import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./Button";
import { TextField } from "./Field";
import { Modal } from "./Modal";

const meta = { title: "UI/Modal", component: Modal } satisfies Meta<typeof Modal>;
export default meta;

function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Book Orion</Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Book Orion"
        description="Tue 24 Dec, 3:00–4:00 PM (IST) · Floor 1 · fits 4"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => setOpen(false)}>Confirm booking</Button>
          </>
        }
      >
        <TextField label="Meeting title" required />
      </Modal>
    </>
  );
}

export const Default: StoryObj = { render: () => <Demo /> };
