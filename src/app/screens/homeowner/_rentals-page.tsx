import { useNavigate } from 'react-router-dom';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { AccountHome } from '../../data/sample';
import { useCurrentHome } from '../../prototype/HomeContext';
import { usePropertiesChanged } from '../../prototype/properties';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useNewUser } from '../../prototype/newUser';
import { getRental, isRental, useRentalsChanged } from '../../prototype/rentals';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { propertyName } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import './_rentals-page.css';

/**
 * Review change (not in Figma): a homeowner's rentals (prototype/rentals.ts) across properties.
 * - RentalsCard: on the Dashboard (C08) when any active property is a rental: each one's tenants and requests waiting
 * - RentalsPage: the menu's Rentals (C95 ?all=rentals), shown in Overview once two or more properties are rentals: a
 *   table of them; a row opens that property's Rental tab
 */

type Row = { home: AccountHome; name: string; units: number; tenants: string[]; waiting: number; limit: number };

/** The account's active rental properties, with what the Rental tab shows */
export function useRentalRows(): Row[] {
  const { activeHomes } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePropertiesChanged();
  useRentalsChanged();
  return activeHomes
    .filter((h) => isRental(fresh, h.id))
    .map((h) => {
      const r = getRental(fresh, h.id);
      return {
        home: h,
        name: propertyName(fresh, h),
        units: r.units.length,
        tenants: r.units.flatMap((u) => (u.tenant ? [u.tenant.name] : [])),
        waiting: r.requests.filter((q) => q.status === 'waiting').length,
        limit: r.limit,
      };
    });
}

function useOpenRental() {
  const { setHomeId } = useCurrentHome();
  const navigate = useNavigate();
  return (h: AccountHome) => {
    setHomeId(h.id);
    navigate(`${screenPath('C95', 'homeowner')}?tab=rental`);
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const summary = (r: Row) =>
  `${plural(r.units, 'unit')} · ${r.tenants.length ? plural(r.tenants.length, 'tenant') : 'no tenants'}`;

/** Dashboard: your rentals, when you have any */
export function RentalsCard() {
  const rows = useRentalRows();
  const open = useOpenRental();
  if (!rows.length) return null;
  return (
    <Card padding="large" gap={1} className="hc-rentals-card">
      <h2 className="hc-large-bold">Rentals</h2>
      <ul className="hc-rentals-card__list">
        {rows.map((r) => (
          <li key={r.home.id}>
            <button type="button" className="hc-rentals-card__row" onClick={() => open(r.home)}>
              <span className="hc-rentals-card__icon" aria-hidden>
                <Icon name="users" size={20} />
              </span>
              <span className="hc-rentals-card__text">
                <span className="hc-medium-semibold">{r.name}</span>
                <span className="hc-small hc-muted">{summary(r)}</span>
              </span>
              {r.waiting > 0 && <StatusPill label={`${r.waiting} waiting`} tone="danger" />}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The menu's Rentals: every rental property in a table */
export function RentalsPage() {
  const { device } = usePrototype();
  const rows = useRentalRows();
  const open = useOpenRental();
  const columns: DataTableColumn<Row>[] = [
    {
      key: 'property',
      label: 'Property',
      rowHeader: true,
      value: (r) => r.name,
      render: (r) => (
        <span className="hc-rentals-page__name">
          <span className="hc-medium-semibold">{r.name}</span>
          <span className="hc-small hc-muted">
            {r.home.city} {r.home.zip}
          </span>
        </span>
      ),
    },
    { key: 'units', label: 'Units', value: (r) => r.units, render: (r) => r.units },
    { key: 'tenants', label: 'Tenants', value: (r) => r.tenants.join(', ') || 'None', render: (r) => r.tenants.join(', ') || <span className="hc-muted">None</span> },
    {
      key: 'waiting',
      label: 'Requests Waiting',
      value: (r) => r.waiting,
      render: (r) => (r.waiting ? <StatusPill label={`${r.waiting} waiting`} tone="danger" /> : <span className="hc-muted">None</span>),
    },
    { key: 'limit', label: 'Approval Limit', value: (r) => r.limit, render: (r) => (r.limit ? `$${r.limit.toLocaleString('en-US')}` : 'Asks every time') },
  ];
  const intro = 'Your rental properties. Open one for its tenants, requests, approval limit and move-outs.';
  const table = (
    <DataTable
      id="rentals"
      label="rentals"
      columns={columns}
      rows={rows}
      rowKey={(r) => r.home.id}
      onRowClick={(r) => open(r.home)}
      searchText={(r) => `${r.home.address} ${r.home.city}`}
      layout={device === 'mobile' ? 'list' : 'table'}
      renderList={(list) => (
        <ul className="hc-rentals-card__list">
          {list.map((r) => (
            <li key={r.home.id}>
              <button type="button" className="hc-rentals-card__row" onClick={() => open(r.home)}>
                <span className="hc-rentals-card__text">
                  <span className="hc-medium-semibold">{r.name}</span>
                  <span className="hc-small hc-muted">{summary(r)}</span>
                </span>
                {r.waiting > 0 && <StatusPill label={`${r.waiting} waiting`} tone="danger" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    />
  );
  if (device === 'mobile')
    return (
      <MobileShell header={{ title: 'Rentals' }} tab="house" className="hc-rentals-page">
        <p className="hc-small hc-muted">{intro}</p>
        {table}
      </MobileShell>
    );
  return (
    <WebShell nav="rentals" className="hc-rentals-page">
      <div className="hc-web">
        <h1 className="hc-h2">Rentals</h1>
        <p className="hc-medium hc-muted">{intro}</p>
        {table}
      </div>
    </WebShell>
  );
}
