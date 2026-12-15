import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { fn } from 'storybook/test';
import { DetailRow } from './DetailRow';
import { Icon } from '../Icon/Icon';
import { figma } from '../../storybook/figma';

const meta = {
  title: 'Components/Content/DetailRow',
  component: DetailRow,
  args: { label: 'Label', value: 'Value', onAction: fn() },
  decorators: [(Story) => <MemoryRouter><div style={{ maxWidth: 342 }}><Story /></div></MemoryRouter>],
  parameters: { design: figma('6:128') },
} satisfies Meta<typeof DetailRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithAction: Story = {};
export const ReadOnly: Story = { args: { onAction: undefined } };
/** Review change: the action as a pencil icon (the appliance pop-up's phone rows) */
export const PencilAction: Story = { args: { actionIcon: true } };

export const AllVariants: Story = {
  render: () => (
    <div>
      <DetailRow label="Address" value="2218 W Palm Ln, Phoenix AZ 85009" onAction={() => {}} />
      <DetailRow label="Year built · from county records" value="1998" onAction={() => {}} />
      <DetailRow label="Square feet" value="1,840" actionTo="/home/details/size" />
      <DetailRow label="Home type" value="Single-family" />
    </div>
  ),
};

/** With an icon tile at the left (task details card, C12) */
export const WithIcons: Story = {
  render: () => (
    <div>
      <DetailRow icon={<Icon name="devices" size={20} />} label="Item" value="Refrigerator · LG LRMVS3006S" />
      <DetailRow icon={<Icon name="calendar" size={20} />} label="Due" value="Feb 3 · every 6 months" />
      <DetailRow icon={<Icon name="clock" size={20} />} label="Time" value="About 10 minutes" />
      <DetailRow icon={<Icon name="dollar-sign" size={20} />} label="Cost" value="$40–$50 for the filter" />
    </div>
  ),
};
