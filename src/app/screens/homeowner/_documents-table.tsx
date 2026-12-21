import type { ReactNode } from 'react';
import { DataTable, SelectableItem } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TaskRow, type TaskRowTagTone } from '../../../components/TaskRow/TaskRow';
import './_documents-table.css';

/**
 * Review change: the documents table, shared so every document list looks and works the same (it was C24's own table;
 * a room's Documents tab used the room tabs' table, which looked different). Web: Document (icon and name), Type, For,
 * Details, with the DataTable's search, sort, Filter menu, column moving and multi-select. Phone: TaskRow list rows
 * (Select turns on picking). A row opens the document pop-up. Not a screen.
 */
export type DocTableRow = {
  id: string;
  title: string;
  tag: string;
  tone: StatusTone;
  /** What it's for: an appliance, a room, "Whole home" */
  for: string;
  /** The Details column (web) */
  details: string;
  /** The line under the name (phone) */
  meta: string;
};

export function DocumentsTable({
  id,
  rows,
  mobile,
  onOpen,
  onShownChange,
  bulkActions,
  actions,
}: {
  /** Unique per table (keeps its column order for the session) */
  id: string;
  rows: DocTableRow[];
  mobile: boolean;
  onOpen: (row: DocTableRow) => void;
  onShownChange?: (rows: DocTableRow[]) => void;
  bulkActions?: (picked: DocTableRow[], clear: () => void) => ReactNode;
  /** Review change: an Add button, at the end of one line of Search, Filter and Sort icons (DataTable compactTools) */
  actions?: ReactNode;
}) {
  return (
    <DataTable<DocTableRow>
      id={id}
      label="documents"
      layout={mobile ? 'list' : 'table'}
      rows={rows}
      rowKey={(d) => d.id}
      rowLabel={(d) => d.title}
      onRowClick={onOpen}
      onShownChange={onShownChange}
      bulkActions={bulkActions}
      actions={actions}
      compactTools={!!actions}
      rowClassName={() => 'hc-doc-table__row'}
      searchText={(d) => d.meta}
      wrapClassName="hc-doc-table-wrap"
      tableClassName="hc-doc-table"
      columns={[
        {
          key: 'document',
          label: 'Document',
          rowHeader: true,
          value: (d) => d.title,
          render: (d) => (
            <span className="hc-doc-table__doc">
              <span className="hc-doc-table__icon" aria-hidden>
                <Icon name="document" size={20} />
              </span>
              {d.title}
            </span>
          ),
        },
        { key: 'type', label: 'Type', className: 'hc-doc-table__type', filter: true, value: (d) => d.tag, render: (d) => <StatusPill label={d.tag} tone={d.tone} /> },
        { key: 'for', label: 'For', className: 'hc-doc-table__for', filter: true, value: (d) => d.for, render: (d) => d.for },
        { key: 'details', label: 'Details', value: (d) => d.details, render: (d) => <span className="hc-muted">{d.details}</span> },
      ]}
      renderList={(shown, pick) => (
        <div className="hc-doc-list">
          {shown.map((d) => {
            const row = (
              <TaskRow
                key={d.id}
                title={d.title}
                meta={d.meta}
                icon="document"
                tag={d.tag}
                // TaskRow has no neutral tag tone; a rule in _documents-table.css styles it (reported as a gap)
                tagTone={d.tone as TaskRowTagTone}
                onClick={() => onOpen(d)}
              />
            );
            return pick ? (
              <SelectableItem key={d.id} checked={pick.isPicked(d)} label={d.title} onToggle={() => pick.toggle(d)}>
                {row}
              </SelectableItem>
            ) : (
              row
            );
          })}
        </div>
      )}
    />
  );
}
