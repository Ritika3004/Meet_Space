import type { Meta, StoryObj } from "@storybook/react-vite";
import { CalendarPlus } from "lucide-react";
import { Button } from "./Button";

const meta = {
  title: "UI/Button",
  component: Button,
  args: { children: "Book now" },
  argTypes: { variant: { control: "inline-radio", options: ["primary", "secondary", "ghost", "danger"] }, size: { control: "inline-radio", options: ["sm", "md"] } },
} satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: "secondary", children: "Cancel" } };
export const Danger: Story = { args: { variant: "danger", children: "Cancel booking" } };
export const WithIcon: Story = { args: { icon: <CalendarPlus aria-hidden className="size-4" /> } };
export const Loading: Story = { args: { loading: true, children: "Booking…" } };
export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Button>Primary</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="danger">Danger</Button>
      <Button size="sm">Small</Button>
      <Button disabled>Disabled</Button>
    </div>
  ),
};
