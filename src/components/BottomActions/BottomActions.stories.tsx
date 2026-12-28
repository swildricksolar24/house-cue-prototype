import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { Button } from '../Button/Button';
import { BottomActions } from './BottomActions';
import { figma } from '../../storybook/figma';

const meta = {
  title: 'Components/Navigation/BottomActions',
  component: BottomActions,
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
  parameters: { design: figma('6:153') },
} satisfies Meta<typeof BottomActions>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { secondaryLabel: 'Secondary action' } };
export const PrimaryOnly: Story = { args: { primaryLabel: 'Continue' } };
/** Review change (pro sign-up): a Back button beside the primary */
export const WithBack: Story = { args: { primaryLabel: 'Continue', backLabel: 'Back' } };
/** Review change (projects, quotes and tasks): Message and More Actions beside the primary */
export const WithTrailing: Story = {
  args: {
    primaryLabel: 'Review Change',
    trailing: (
      <>
        <Button variant="secondary" icon="chat" aria-label="Message the Pro" onClick={() => {}} />
        <Button variant="secondary" icon="more" aria-label="More Actions" onClick={() => {}} />
      </>
    ),
  },
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <BottomActions secondaryLabel="Secondary action" />
      <BottomActions primaryLabel="Send request" />
      <BottomActions primaryLabel="Continue" primaryDisabled secondaryLabel="Skip for now" />
      <BottomActions primaryLabel="Continue" primaryLoading />
      <BottomActions primaryLabel="Continue" backLabel="Back" />
    </div>
  ),
};
