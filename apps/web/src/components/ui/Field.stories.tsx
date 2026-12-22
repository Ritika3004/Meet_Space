import type { Meta, StoryObj } from "@storybook/react-vite";
import { SelectField, TextField } from "./Field";

const meta = { title: "UI/TextField", component: TextField, args: { label: "Meeting title", placeholder: "e.g. Sprint planning" } } satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithHint: Story = { args: { hint: "Only you and admins can see the title." } };
export const WithError: Story = { args: { error: "Add a title.", required: true } };
export const Disabled: Story = { args: { disabled: true, value: "Read-only", readOnly: true } };
export const Select: Story = {
  render: () => (
    <SelectField label="Floor" options={[{ value: "", label: "Any floor" }, { value: "1", label: "Floor 1" }, { value: "2", label: "Floor 2" }]} />
  ),
};
