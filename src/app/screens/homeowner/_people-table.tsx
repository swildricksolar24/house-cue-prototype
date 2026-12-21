import { DataTable } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import './_people-table.css';

/** A person at one of the properties: a row of the People page */
export type PeopleRow = {
  id: string;
  name: string;
  /** Under the name (email, or a phone number) */
  detail?: string;
  role: string;
  property: string;
  /** Review change: a line under the property (the pro's nickname for it, else its primary contact) */
  propertyLabel?: string;
  /** "Active", "Invited Nov 4", or what they do on a pro's job */
  status: string;
  /** Pill tone for the status: invited ones are pending */
  pending?: boolean;
  /** Opens where the person is managed (the property's People and access, a job) */
  onOpen?: () => void;
};

/**
 * Review change: everyone across several properties in one list (the homeowner's People page, _all-people.tsx, and the
 * pro's, vendor/_pro-people.tsx): a table on web (Name, Role, Property, Status; search, Filter by role, property or
 * status, Sort), a list on the phone. A row opens where that person is managed.
 */
export function PeopleTable({ id, rows, statusLabel = 'Status' }: { id: string; rows: PeopleRow[]; statusLabel?: string }) {
  const { device } = usePrototype();
  return (
    <DataTable<PeopleRow>
      id={id}
      label="people"
      layout={device === 'mobile' ? 'list' : 'table'}
      rows={rows}
      rowKey={(r) => r.id}
      rowLabel={(r) => r.name}
      onRowClick={(r) => r.onOpen?.()}
      searchText={(r) => [r.name, r.detail, r.role, r.property].join(' ')}
      sortButton
      columns={[
        {
          key: 'name',
          label: 'Name',
          rowHeader: true,
          value: (r) => r.name,
          render: (r) => (
            <span className="hc-people-table__name">
              <span>{r.name}</span>
              {r.detail && <span className="hc-small hc-muted">{r.detail}</span>}
            </span>
          ),
        },
        { key: 'role', label: 'Role', filter: true, value: (r) => r.role, render: (r) => r.role },
        {
          key: 'property',
          label: 'Property',
          filter: true,
          value: (r) => r.property,
          render: (r) =>
            r.propertyLabel ? (
              <span className="hc-people-table__name">
                <span>{r.property}</span>
                <span className="hc-small hc-muted">{r.propertyLabel}</span>
              </span>
            ) : (
              r.property
            ),
        },
        {
          key: 'status',
          label: statusLabel,
          filter: true,
          value: (r) => r.status,
          render: (r) => <StatusPill label={r.status} tone={r.pending ? 'warning' : 'neutral'} />,
        },
      ]}
      renderList={(list) => (
        <div className="hc-people-table__list">
          {list.map((r) => (
            <div
              key={r.id}
              className={['hc-people-table__row', r.onOpen && 'hc-people-table__row--link'].filter(Boolean).join(' ')}
              role={r.onOpen ? 'link' : undefined}
              tabIndex={r.onOpen ? 0 : undefined}
              onClick={r.onOpen}
              onKeyDown={r.onOpen ? onActivateKey(r.onOpen) : undefined}
            >
              <span className="hc-people-table__icon" aria-hidden>
                <Icon name="account" size={24} />
              </span>
              <span className="hc-people-table__text">
                <span className="hc-medium-semibold">{r.name}</span>
                <span className="hc-small hc-muted">
                  {r.role} · {r.property}
                  {r.propertyLabel ? ` (${r.propertyLabel})` : ''}
                </span>
              </span>
              <StatusPill label={r.status} tone={r.pending ? 'warning' : 'neutral'} />
            </div>
          ))}
        </div>
      )}
    />
  );
}
