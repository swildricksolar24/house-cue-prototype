import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { SummaryTiles, type SummaryTile } from './SummaryTiles';
import { figma } from '../../storybook/figma';

const tiles: SummaryTile[] = [
  { key: 'needs-you', label: 'Needs You', value: 2, meta: 'Kitchen faucet + 1 more', action: true },
  { key: 'next-visit', label: 'Next Visit', value: 'Thu, Nov 20', meta: 'Bluequail Air · 8–10 AM' },
  { key: 'in-progress', label: 'In Progress', value: 0, meta: 'No one on site', empty: true },
  { key: 'held', label: 'Held on Your Card', value: '$512', meta: '3 projects · not charged yet' },
];

const meta = {
  title: 'Components/Content/SummaryTiles',
  component: SummaryTiles,
  args: { label: 'Project summary', tiles, onSelect: () => {} },
  // No Figma component yet: built on HC/Stat Tile
  parameters: { design: figma('261:1038') },
} satisfies Meta<typeof SummaryTiles>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => {
    const [on, setOn] = useState<string | null>(null);
    return <SummaryTiles {...args} selected={on} onSelect={setOn} />;
  },
};
export const Picked: Story = { args: { selected: 'next-visit' } };
export const Phone: Story = { decorators: [(Story) => <div style={{ width: 327 }}><Story /></div>] };
