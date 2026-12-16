import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { useNewUser } from '../../prototype/newUser';
import { getHomeTypes, usePropertiesChanged } from '../../prototype/properties';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { AccountHome } from '../../data/sample';
import { AddPropertyDialog } from './_add-property-dialog';
import { homeTab } from './_home-links';
import './C40-my-jobs.css';
import './_properties.css';
import './_properties-list.css';

/**
 * Review change: Properties, where the menu's Property item opens (My Home with no tab, C95): every property the
 * homeowner has, as a table (web: Property, Type, Your Role, Plan) or rows (phone). A row opens that property's page
 * (it becomes the current home). Add Property opens its pop-up (_add-property-dialog.tsx); the new one opens straight away.
 */
export function PropertiesList() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { homes, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePropertiesChanged();
  const [adding, setAdding] = useState(false);
  const open = (h: AccountHome) => {
    setHomeId(h.id);
    navigate(homeTab('property'));
  };
  const rows = homes.map((h) => {
    const [role = 'Owner', plan = h.label] = h.meta.split(' · ');
    const name = propertyName(fresh, h);
    const address = `${h.address}, ${h.city}${h.zip ? ` ${h.zip}` : ''}`;
    return { h, role, plan, name, address: name === h.address ? `${h.city}${h.zip ? ` ${h.zip}` : ''}` : address, types: getHomeTypes(fresh, h.id) };
  });
  const typePills = (types: string[]) =>
    types.length ? (
      <span className="hc-properties-types-list">
        {types.map((t) => (
          <StatusPill key={t} label={t} tone={t === 'Primary Residence' ? 'success' : 'info'} />
        ))}
      </span>
    ) : (
      <span className="hc-muted">—</span>
    );
  const dialog = adding && (
    <AddPropertyDialog
      onSaved={(h) => {
        setAdding(false);
        open(h);
      }}
      onCancel={() => setAdding(false)}
    />
  );

  // Review change: the properties use the shared DataTable: search, sort by a column, filter by Type, Your Role and
  // Plan, drag columns into another order; on the phone the same properties as rows, with search, filter and Sort by
  type Row = (typeof rows)[number];
  const table = (
    <DataTable<Row>
      id="properties-list"
      label="properties"
      layout={device === 'mobile' ? 'list' : 'table'}
      rows={rows}
      rowKey={(r) => r.h.id}
      onRowClick={(r) => open(r.h)}
      searchText={(r) => r.address}
      wrapClassName="hc-properties-table"
      tableClassName="hc-properties-grid"
      columns={[
        {
          key: 'property',
          label: 'Property',
          className: 'hc-properties-col-wide',
          value: (r) => r.name,
          render: (r) => (
            <span className="hc-properties-name">
              <span>{r.name}</span>
              <span className="hc-small hc-muted">{r.address}</span>
            </span>
          ),
        },
        { key: 'type', label: 'Type', className: 'hc-properties-col-wide', filter: true, value: (r) => r.types.join(', '), render: (r) => typePills(r.types) },
        { key: 'role', label: 'Your Role', filter: true, value: (r) => r.role, render: (r) => r.role },
        { key: 'plan', label: 'Plan', filter: true, value: (r) => r.plan, render: (r) => r.plan },
      ]}
      renderList={(list) => (
        <div className="hc-c40-tenant-list">
          {list.map((r) => (
            <div key={r.h.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="link" tabIndex={0} onClick={() => open(r.h)} onKeyDown={onActivateKey(() => open(r.h))}>
              <span className="hc-c40-job-icon" aria-hidden>
                <Icon name="house" size={24} />
              </span>
              <div className="hc-c40-tenant-row__text">
                <p className="hc-medium-semibold">{r.name}</p>
                <p className="hc-small hc-muted">{[r.address, ...r.types].join(' · ')}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    />
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Properties', showBack: false }} tab="house" background="page">
        {table}
        <Button variant="secondary" fullWidth leadingIcon="plus" onClick={() => setAdding(true)}>
          Add Property
        </Button>
        {dialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="house">
      <div className="hc-web">
        <header className="hc-properties-head">
          <h1 className="hc-h2">Properties</h1>
          <Button leadingIcon="plus" onClick={() => setAdding(true)}>
            Add Property
          </Button>
        </header>
        {table}
      </div>
      {dialog}
    </WebShell>
  );
}
