import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { ConsoleBreadcrumb } from './ConsoleBreadcrumb';
import { figma } from '../../storybook/figma';

const meta = {
  title: 'Components/Navigation/ConsoleBreadcrumb',
  component: ConsoleBreadcrumb,
  decorators: [(Story) => <MemoryRouter><Story /></MemoryRouter>],
  parameters: { design: figma('239:27269') },
} satisfies Meta<typeof ConsoleBreadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { parentTo: '/support/queue' } };

/** Review change: a home icon first (`homeTo`), e.g. the landlord Portfolio on the prototype's landlord pages */
export const WithHome: Story = {
  args: { homeTo: '/landlord/portfolio', homeLabel: 'Portfolio', parent: '5602 E Pima St', parentTo: '/landlord/portfolio', current: 'Property rules' },
};

/** Review change: one level, on a main menu page */
// Review change: the back arrow at the start (in the app it comes from the page frame and goes to the previous page)
export const WithBack: Story = { args: { parentTo: '/support/queue', onBack: () => {} } };
export const SingleLevel: Story = { args: { parent: 'Jobs', current: null } };

/** Review change: more than two levels (landlord unit page) */
export const WithTrail: Story = {
  args: { parent: 'Portfolio', parentTo: '/landlord/portfolio', trail: [{ label: '1418 E Roosevelt St', to: '/landlord/portfolio' }], current: 'Unit A' },
};

export const AllVariants: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <ConsoleBreadcrumb parentTo="/support/queue" />
      <ConsoleBreadcrumb parent="People" parentTo="/admin/people" current="Marty McFly" />
      <ConsoleBreadcrumb parent="Disputes" current="DSP-1042 (not linked)" />
    </div>
  ),
};
