import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from './Card';
import { Button } from '../Button/Button';

// No Figma component yet (like DatePicker): the story has no design link.
const meta = {
  title: 'Components/Content/Card',
  component: Card,
  argTypes: {
    padding: { control: 'inline-radio', options: ['medium', 'large'] },
    gap: { control: 'inline-radio', options: [0, 1, 2, 3, 4] },
    as: { control: 'select', options: ['section', 'div', 'article', 'li', 'aside'] },
  },
  args: {
    children: (
      <>
        <h2 className="hc-large-bold" style={{ margin: 0 }}>Water heater</h2>
        <p className="hc-medium hc-muted" style={{ margin: 0 }}>Rheem 50 gal · installed 2016 · flush due in March</p>
      </>
    ),
  },
  decorators: [(Story) => <div style={{ width: 360 }}><Story /></div>],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

/** 16px padding, 8px between children */
export const Default: Story = {};
/** 24px padding: dashboard and page cards on web */
export const Large: Story = { args: { padding: 'large' } };

export const WithAction: Story = {
  args: {
    padding: 'large',
    gap: 3,
    children: (
      <>
        <h2 className="hc-large-bold" style={{ margin: 0 }}>Annual AC tune-up</h2>
        <p className="hc-medium hc-muted" style={{ margin: 0 }}>Due in 2 weeks. Your agent can find a pro and book it.</p>
        <Button variant="secondary" size="small">Book it</Button>
      </>
    ),
  },
};
