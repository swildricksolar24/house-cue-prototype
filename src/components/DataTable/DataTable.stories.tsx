import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusPill } from '../StatusPill/StatusPill';
import { DataTable, type DataTableColumn } from './DataTable';

// No Figma component yet (like Chip, Card and Pagination): the story has no design link.

type Entry = { id: string; what: string; date: string; item: string; by: string; cost: string; kind: 'Project' | 'Task' | 'Check-up' };

/** Invented sample history, as on a room's History tab */
const ROWS: Entry[] = [
  { id: '1', what: 'Ice maker repaired', date: 'Jan 14, 2024', item: 'Refrigerator', by: 'Pinnacle Appliance Repair', cost: '$165', kind: 'Project' },
  { id: '2', what: 'Water filter replaced', date: 'Aug 3, 2025', item: 'Refrigerator', by: 'You', cost: '$45', kind: 'Task' },
  { id: '3', what: 'Door gasket replaced', date: 'May 5, 2024', item: 'Dishwasher', by: 'Pinnacle Appliance Repair', cost: '$85', kind: 'Project' },
  { id: '4', what: 'Filter cleaned', date: 'Sep 22, 2025', item: 'Dishwasher', by: 'You', cost: '', kind: 'Task' },
  { id: '5', what: 'Photo check-up: all good', date: 'Nov 2, 2024', item: 'Garbage Disposal', by: 'You', cost: '', kind: 'Check-up' },
];

const COLUMNS: DataTableColumn<Entry>[] = [
  { key: 'what', label: 'What', rowHeader: true, value: (r) => r.what, render: (r) => r.what },
  { key: 'date', label: 'Date', value: (r) => r.date, render: (r) => r.date },
  { key: 'for', label: 'For', filter: true, value: (r) => r.item, render: (r) => r.item },
  { key: 'by', label: 'Done by', filter: true, value: (r) => r.by, render: (r) => r.by },
  { key: 'cost', label: 'Cost', value: (r) => r.cost, render: (r) => r.cost || '—' },
  { key: 'type', label: 'Type', filter: true, value: (r) => r.kind, render: (r) => <StatusPill label={r.kind} tone={r.kind === 'Project' ? 'info' : r.kind === 'Task' ? 'success' : 'neutral'} /> },
];

const meta = {
  title: 'Components/Content/DataTable',
  component: DataTable<Entry>,
  args: { id: 'story-history', label: 'history', columns: COLUMNS, rows: ROWS, rowKey: (r: Entry) => r.id },
} satisfies Meta<typeof DataTable<Entry>>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Search, click a header to sort (again to reverse), Filter by For / Done by / Type, drag a header to move the column */
export const Default: Story = {};

/** The phone layout: the same rows as a list, with search, Filter and Sort buttons */
export const List: Story = {
  args: {
    layout: 'list',
    renderList: (rows: Entry[]) => (
      <ul style={{ margin: 0, paddingLeft: 20 }}>
        {rows.map((r) => (
          <li key={r.id}>
            {r.what} · {r.item} · {r.date}
          </li>
        ))}
      </ul>
    ),
  },
  decorators: [(Story) => <div style={{ width: 360 }}><Story /></div>],
};

/** With closed rows (here, last year's): Active, Closed or All in Filter, and how many are left out under the rows */
export const ClosedRows: Story = { args: { closed: { test: (r: Entry) => r.date.endsWith('2024') } } };

/** Heading rows over rows that belong together, until a column is sorted (the Budget page) */
export const Groups: Story = { args: { rows: [...ROWS].sort((a, b) => a.item.localeCompare(b.item)), groupOf: (r: Entry) => r.item } };

/** A table that only ever has a row or two: no tools */
export const NoTools: Story = { args: { tools: false, rows: ROWS.slice(0, 2) } };
