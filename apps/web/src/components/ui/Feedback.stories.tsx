import type { Meta, StoryObj } from "@storybook/react-vite";
import { CheckCircle2, Wrench, XCircle } from "lucide-react";
import { Alert } from "./Alert";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";
import { useToast } from "./Toast";

const meta = { title: "UI/Feedback" } satisfies Meta;
export default meta;

export const Badges: StoryObj = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Badge tone="success" icon={<CheckCircle2 aria-hidden className="size-3" />}>Free</Badge>
      <Badge tone="danger" icon={<XCircle aria-hidden className="size-3" />}>Busy</Badge>
      <Badge tone="warning" icon={<Wrench aria-hidden className="size-3" />}>Maintenance</Badge>
      <Badge tone="info">Video</Badge>
      <Badge>Floor 2</Badge>
    </div>
  ),
};

export const Alerts: StoryObj = {
  render: () => (
    <div className="flex max-w-lg flex-col gap-3">
      <Alert tone="info" title="Times are in Asia/Kolkata">Change this from the header.</Alert>
      <Alert tone="success" title="Booking confirmed" />
      <Alert tone="warning" title="Orion is under maintenance">Try a room on another floor.</Alert>
      <Alert tone="danger" title="Someone just booked this slot">Pick another time.</Alert>
    </div>
  ),
};

export const Skeletons: StoryObj = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-2">
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
    </div>
  ),
};

function ToastDemo() {
  const toast = useToast();
  return (
    <div className="flex gap-2">
      <Button onClick={() => toast({ message: "Booking confirmed for Orion." })}>Success toast</Button>
      <Button variant="secondary" onClick={() => toast({ message: "Booking cancelled.", tone: "info", action: { label: "Undo", onClick: () => toast({ message: "Restored." }) } })}>
        Toast with Undo
      </Button>
      <Button variant="danger" onClick={() => toast({ message: "Someone just booked this slot.", tone: "danger" })}>Error toast</Button>
    </div>
  );
}
export const Toasts: StoryObj = { render: () => <ToastDemo /> };
