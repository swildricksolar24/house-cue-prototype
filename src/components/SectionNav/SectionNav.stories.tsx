import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router-dom';
import { SectionNav, type SectionNavConfig } from './SectionNav';

// No Figma component yet: the story has no design link.
const property: SectionNavConfig = {
  label: 'Property menu',
  title: '2218 W Palm Ln',
  subtitle: 'Phoenix 85015',
  icon: 'house',
  back: { label: 'All Properties', to: '/properties' },
  groups: [
    {
      items: [
        { key: 'property', label: 'Details', icon: 'information', to: '/details' },
        { key: 'rooms', label: 'Rooms', icon: 'home', to: '/rooms', count: 5 },
        { key: 'appliances', label: 'Appliances', icon: 'devices', to: '/appliances', count: 14 },
        { key: 'plan', label: 'Tasks', icon: 'checkbox-checked', to: '/tasks', count: 28, active: true },
        { key: 'jobs', label: 'Projects', icon: 'tasks', to: '/projects', count: 38 },
        { key: 'budget', label: 'Budget', icon: 'dollar-sign', to: '/budget' },
        { key: 'documents', label: 'Documents', icon: 'document', to: '/documents', count: 30 },
      ],
    },
    {
      heading: 'Tools',
      items: [
        { key: 'suggestions', label: 'Suggestions', icon: 'agent', count: 4, countLabel: '4 waiting', onClick: () => {} },
        { key: 'messages', label: 'Messages', icon: 'chat', to: '/messages', alert: true },
        { key: 'calendar', label: 'Calendar', icon: 'schedule', to: '/calendar' },
        { key: 'people', label: 'People', icon: 'users', count: 2, countLabel: '2 people', onClick: () => {} },
        { key: 'settings', label: 'Property Settings', icon: 'settings', onClick: () => {} },
      ],
    },
  ],
  footer: [{ key: 'emergency', label: 'Report Emergency', icon: 'warning', tone: 'danger', onClick: () => {} }],
};

const meta = {
  title: 'Components/Navigation/SectionNav',
  component: SectionNav,
  decorators: [(Story) => <MemoryRouter><div style={{ height: 800, display: 'flex' }}><Story /></div></MemoryRouter>],
  args: { config: property, collapsed: false, onToggle: () => {} },
} satisfies Meta<typeof SectionNav>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A property's menu: its pages with counts, its tools, Report Emergency pinned at the bottom */
export const Property: Story = {};
/** Folded to icons (tooltips name them) */
export const Collapsed: Story = { args: { collapsed: true } };
/** The panel button folds and opens it */
export const Toggle: Story = {
  render: (args) => {
    const [collapsed, setCollapsed] = useState(false);
    return <SectionNav {...args} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />;
  },
};
