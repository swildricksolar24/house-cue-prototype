import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pagination } from './Pagination';

// No Figma component yet (like Chip and Card): the story has no design link.
const meta = {
  title: 'Components/Navigation/Pagination',
  component: Pagination,
  args: { page: 1, pageCount: 3, label: 'Article pages', onPageChange: () => {} },
  render: (args) => {
    const [page, setPage] = useState(args.page);
    return <Pagination {...args} page={page} onPageChange={setPage} />;
  },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Three pages, as on Help: Previous is greyed out on the first page */
export const Default: Story = {};

/** Many pages: the first, the last and the current page's neighbours, with gaps */
export const ManyPages: Story = { args: { page: 6, pageCount: 12 } };

/** Under 400px wide it shows the arrows and "Page 1 of 3" */
export const Narrow: Story = {
  decorators: [(Story) => <div style={{ width: 320 }}><Story /></div>],
};
