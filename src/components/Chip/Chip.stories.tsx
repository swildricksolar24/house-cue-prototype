import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Chip, ChipGroup } from './Chip';

// No Figma component yet (like DatePicker): the story has no design link.
const meta = {
  title: 'Components/Forms/Chip',
  component: Chip,
  args: { children: 'Plumbing' },
  argTypes: {
    size: { control: 'inline-radio', options: ['medium', 'small'] },
    selected: { control: 'boolean' },
    disabled: { control: 'boolean' },
  },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const Selected: Story = { args: { selected: true } };
export const Small: Story = { args: { size: 'small', children: 'Receipts' } };
export const SmallSelected: Story = { args: { size: 'small', selected: true, children: 'Receipts' } };

/** Pick one: a filter row (toggle chips, aria-pressed) */
export const FilterRow: Story = {
  render: () => {
    const options = ['All', 'Open', 'Waiting on you', 'Resolved'];
    const [value, setValue] = useState('All');
    return (
      <ChipGroup aria-label="Filter">
        {options.map((o) => (
          <Chip key={o} selected={value === o} onClick={() => setValue(o)}>{o}</Chip>
        ))}
      </ChipGroup>
    );
  },
};

/** Pick several: tags */
export const MultiSelect: Story = {
  render: () => {
    const options = ['On time', 'Clean work', 'Good value', 'Explained clearly', 'Friendly'];
    const [picked, setPicked] = useState<string[]>(['Clean work']);
    return (
      <ChipGroup aria-label="What went well">
        {options.map((o) => (
          <Chip key={o} selected={picked.includes(o)} onClick={() => setPicked((p) => (p.includes(o) ? p.filter((x) => x !== o) : [...p, o]))}>{o}</Chip>
        ))}
      </ChipGroup>
    );
  },
};

/** One row that scrolls sideways on a phone (small chips above a list) */
export const ScrollingRow: Story = {
  render: () => {
    const options = ['All', 'Receipts', 'Warranties', 'Manuals', 'Permits', 'Inspections', 'Insurance'];
    const [value, setValue] = useState('All');
    return (
      <div style={{ width: 320 }}>
        <ChipGroup scroll aria-label="Document type">
          {options.map((o) => (
            <Chip key={o} size="small" selected={value === o} onClick={() => setValue(o)}>{o}</Chip>
          ))}
        </ChipGroup>
      </div>
    );
  },
};
