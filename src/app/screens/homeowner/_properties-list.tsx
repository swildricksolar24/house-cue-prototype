import { useEffect, useState } from 'react';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DataTable, SelectableItem } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { useNewUser } from '../../prototype/newUser';
import { getHomeRole, getHomeTypes, usePropertiesChanged } from '../../prototype/properties';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { AccountHome } from '../../data/sample';
import { AddPropertyDialog } from './_add-property-dialog';
import { inactiveLabel, InactiveDialog, reactivateHomes, RemoveDialog } from './_property-status-dialogs';
import { homeTab } from './_home-links';
import './C40-my-jobs.css';
import './_properties.css';
import './_properties-list.css';

/**
 * Review change: Properties, where the menu's Property item opens (My Home with no tab, C95): every property the
 * homeowner has, as a table (web: Property, Type, Your Role, Plan) or rows (phone). A row opens that property's page
 * (it becomes the current home). Add Property opens its pop-up (_add-property-dialog.tsx); the new one opens straight away.
 * Review change: inactive properties are listed apart, under Inactive Properties; both tables have bulk actions.
 */
export function PropertiesList() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { homes, activeHomes, inactive, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePropertiesChanged();
  const [adding, setAdding] = useState(false);
  // Review change: after Remove Property (a property's Details tab), a note on top saying which one went; the bulk
  // actions below leave theirs the same way
  const removed = useSearchParams()[0].get('removed');
  const [note, setNote] = useState<string | null>(removed && `Removed ${removed}`);
  const noteBanner = note && (
    <Banner tone="success" title={note} role="status">
      {note.startsWith('Removed') ? 'Off your account, with the records.' : note.startsWith('Reactivated') ? 'The agent, reminders and upkeep are back on.' : 'The records are kept. Find them under Inactive Properties.'}
    </Banner>
  );
  const open = (h: AccountHome) => {
    setHomeId(h.id);
    navigate(homeTab('property'));
  };
  const rowOf = (h: AccountHome) => {
    const [, plan = h.label] = h.meta.split(' · ');
    // Review change: your role there (prototype/properties.ts getHomeRole: from the invite)
    const role = getHomeRole(fresh, h);
    const name = propertyName(fresh, h);
    const address = `${h.address}, ${h.city}${h.zip ? ` ${h.zip}` : ''}`;
    const off = inactive[h.id];
    return {
      h,
      role,
      plan,
      name,
      address: name === h.address ? `${h.city}${h.zip ? ` ${h.zip}` : ''}` : address,
      types: getHomeTypes(fresh, h.id),
      status: off ? `${inactiveLabel(off)} · since ${off.since}` : '',
      reason: off ? inactiveLabel(off) : '',
      since: off ? `Since ${off.since}` : '',
    };
  };
  type Row = ReturnType<typeof rowOf>;
  const activeRows = activeHomes.map(rowOf);
  const inactiveRows = homes.filter((h) => inactive[h.id]).map(rowOf);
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

  // Review change: bulk actions on the selected properties. Active ones: Mark as Inactive and Remove; inactive ones:
  // Reactivate and Remove. Review change: every property can be made inactive or removed (none has to stay active).
  const [bulk, setBulk] = useState<{ kind: 'inactive' | 'remove'; rows: Row[]; clear: () => void; fromActive: boolean } | null>(null);
  const targets = (rows: Row[]) => rows.map((r) => ({ id: r.h.id, name: r.name, address: r.h.address }));
  const count = (n: number) => (n === 1 ? '1 property' : `${n} properties`);
  const bulkButtons = (fromActive: boolean) => (rows: Row[], clear: () => void) => {
    return (
      <>
        {fromActive ? (
          <Button variant="secondary" size="small" onClick={() => setBulk({ kind: 'inactive', rows, clear, fromActive })}>
            Mark as Inactive
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              reactivateHomes(fresh, targets(rows));
              setNote(`Reactivated ${count(rows.length)}`);
              clear();
            }}
          >
            Reactivate
          </Button>
        )}
        <Button variant="destructive" size="small" onClick={() => setBulk({ kind: 'remove', rows, clear, fromActive })}>
          Remove
        </Button>
      </>
    );
  };
  const bulkDialog =
    bulk &&
    (bulk.kind === 'inactive' ? (
      <InactiveDialog
        fresh={fresh}
        targets={targets(bulk.rows)}
        onDone={() => {
          setNote(`Marked ${count(bulk.rows.length)} as inactive`);
          bulk.clear();
          setBulk(null);
        }}
        onCancel={() => setBulk(null)}
      />
    ) : (
      <RemoveDialog
        fresh={fresh}
        targets={targets(bulk.rows)}
        onDone={() => {
          setNote(`Removed ${bulk.rows.length === 1 ? bulk.rows[0].name : count(bulk.rows.length)}`);
          bulk.clear();
          setBulk(null);
        }}
        onCancel={() => setBulk(null)}
        onInactiveInstead={bulk.fromActive ? () => setBulk({ ...bulk, kind: 'inactive' }) : undefined}
      />
    ));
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
  // Plan, drag columns into another order; on the phone the same properties as rows, with search, filter and Sort by.
  // Review change: inactive properties have a table of their own under Inactive Properties (with why and since when)
  const table = (rows: Row[], fromActive: boolean) => (
    <DataTable<Row>
      id={fromActive ? 'properties-list' : 'properties-inactive'}
      label={fromActive ? 'properties' : 'inactive properties'}
      layout={device === 'mobile' ? 'list' : 'table'}
      rows={rows}
      rowKey={(r) => r.h.id}
      rowLabel={(r) => r.name}
      onRowClick={(r) => open(r.h)}
      searchText={(r) => r.address}
      wrapClassName="hc-properties-table"
      tableClassName="hc-properties-grid"
      bulkActions={bulkButtons(fromActive)}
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
        // Review change: Status on both tables: Active, or Inactive with why and since when under it (the property's own
        // page no longer repeats it in a header on the web: its side menu shows it)
        fromActive
          ? { key: 'status', label: 'Status', value: () => 'Active', render: () => <StatusPill label="Active" tone="success" /> }
          : {
              key: 'status',
              label: 'Status',
              filter: true,
              value: (r: Row) => r.reason,
              render: (r: Row) => (
                <span className="hc-properties-name">
                  <StatusPill label="Inactive" tone="neutral" />
                  <span className="hc-small hc-muted">
                    {r.reason} · {r.since}
                  </span>
                </span>
              ),
            },
        { key: 'type', label: 'Type', className: 'hc-properties-col-wide', filter: true, value: (r) => r.types.join(', '), render: (r) => typePills(r.types) },
        { key: 'role', label: 'Your Role', filter: true, value: (r) => r.role, render: (r) => r.role },
        ...(fromActive ? [{ key: 'plan', label: 'Plan', filter: true, value: (r: Row) => r.plan, render: (r: Row) => r.plan }] : []),
      ]}
      renderList={(list, pick) => (
        <div className="hc-c40-tenant-list">
          {list.map((r) => {
            const row = (
              <div key={r.h.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="link" tabIndex={0} onClick={() => open(r.h)} onKeyDown={onActivateKey(() => open(r.h))}>
                <span className="hc-c40-job-icon" aria-hidden>
                  <Icon name="house" size={24} />
                </span>
                <div className="hc-c40-tenant-row__text">
                  <p className="hc-medium-semibold">{r.name}</p>
                  <p className="hc-small hc-muted">{[r.address, ...(r.status ? [`Inactive: ${r.status}`] : ['Active', ...r.types])].join(' · ')}</p>
                </div>
              </div>
            );
            return pick ? (
              <SelectableItem key={r.h.id} checked={pick.isPicked(r)} label={r.name} onToggle={() => pick.toggle(r)}>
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
  const inactiveSection = inactiveRows.length > 0 && (
    <section className="hc-properties-inactive" aria-labelledby="hc-properties-inactive-title">
      <h2 id="hc-properties-inactive-title" className="hc-large-bold">
        Inactive Properties
      </h2>
      <p className="hc-small hc-muted">Records kept; the agent, reminders and upkeep are off. Open one to reactivate it, or select several.</p>
      {table(inactiveRows, false)}
    </section>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Properties', showBack: false }} tab="house" background="page">
        <Explainer k="properties" />
        {noteBanner}
        {table(activeRows, true)}
        <Button variant="secondary" fullWidth leadingIcon="plus" onClick={() => setAdding(true)}>
          Add Property
        </Button>
        {inactiveSection}
        {dialog}
        {bulkDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="house" section={null}>
      <div className="hc-web">
        <header className="hc-properties-head">
          <ExplainedTitle k="properties">
            <h1 className="hc-h2">Properties</h1>
          </ExplainedTitle>
          <Button leadingIcon="plus" onClick={() => setAdding(true)}>
            Add Property
          </Button>
        </header>
        {noteBanner}
        {table(activeRows, true)}
        {inactiveSection}
      </div>
      {dialog}
      {bulkDialog}
    </WebShell>
  );
}

/**
 * Review change: Property when the account has no property (its only one was removed): an Add Property pop-up first,
 * over a page that says there's none yet (with Add Property, for when the pop-up is closed). Right after Remove Property
 * the page says which one went instead of opening the pop-up. Adding one opens it.
 */
export function NoPropertyPage() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { setHomeId } = useCurrentHome();
  const removed = useSearchParams()[0].get('removed');
  const [adding, setAdding] = useState(!removed);
  // Each time you open Property (the menu, the tab bar) the pop-up opens, but not right after Remove Property (the page
  // shows as the last property goes, a moment before ?removed= is added): then just the note
  const visit = useLocation().key;
  useEffect(() => {
    setAdding(!removed);
  }, [removed, visit]);
  const body = (
    <>
      {removed && (
        <Banner tone="success" title={`Removed ${removed}`} role="status">
          Off your account, with the records.
        </Banner>
      )}
      <StateBlock
        title="No property yet"
        body="Add your home or a rental to keep its record, plan its upkeep and get pros booked."
        actionLabel="Add Property"
        onAction={() => setAdding(true)}
      />
      {adding && (
        <AddPropertyDialog
          onSaved={(h) => {
            setAdding(false);
            setHomeId(h.id);
            navigate(homeTab('property'));
          }}
          onCancel={() => setAdding(false)}
        />
      )}
    </>
  );
  if (device === 'mobile')
    return (
      <MobileShell header={{ title: 'Property', showBack: false }} tab="house" background="page">
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav="house" section={null}>
      <div className="hc-web">
        <header className="hc-properties-head">
          <h1 className="hc-h2">Property</h1>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
