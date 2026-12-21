import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { ComboBox, type ComboBoxOption } from './ComboBox';

// No Figma component yet (like DatePicker and Chip): the story has no design link.
const PROJECTS: ComboBoxOption[] = [
  { value: 'pr-2214', label: 'PR-2214 · Water heater replacement', detail: 'Copperwick Pipe Co. · Quote sent' },
  { value: 'pr-2231', label: 'PR-2231 · HVAC care · Visit 1 of 2', detail: 'Desert Air · SP-1042' },
  { value: 'pr-2240', label: 'PR-2240 · Garbage disposal', detail: 'Copperwick Pipe Co. · Booked' },
  { value: 'pr-2252', label: 'PR-2252 · Kitchen faucet leak', detail: 'Ironwood Plumbing · Done' },
];

const meta = {
  title: 'Components/Forms/ComboBox',
  component: ComboBox,
  args: { label: 'Project', options: PROJECTS, noneLabel: 'None', searchPlaceholder: 'Search projects' },
} satisfies Meta<typeof ComboBox>;

export default meta;
type Story = StoryObj<typeof meta>;

const Live = (args: Story['args']) => {
  const [value, setValue] = useState(args?.value ?? '');
  return (
    <div style={{ maxWidth: 420, minHeight: 360 }}>
      <ComboBox {...(args as Parameters<typeof ComboBox>[0])} value={value} onValueChange={setValue} />
    </div>
  );
};

export const Default: Story = { render: Live };
export const Chosen: Story = { args: { value: 'pr-2231' }, render: Live };
export const Open: Story = { args: { defaultOpen: true }, render: Live };
export const Inline: Story = { args: { defaultOpen: true, inline: true }, render: Live };
export const Required: Story = { args: { noneLabel: undefined, required: true, error: 'Choose a project.' }, render: Live };
