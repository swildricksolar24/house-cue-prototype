import { useState } from 'react';
import { AgentFab } from '../../shells/AgentFab';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { DataTable } from '../../../components/DataTable/DataTable';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useNewUser } from '../../prototype/newUser';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { screenPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C87-move-out-turnover.css';

const checklist = [
  { id: 'paint', label: 'Paint touch-up', done: false },
  { id: 'clean', label: 'Deep clean', done: true },
  { id: 'filter', label: 'Replace HVAC filter', done: false },
  { id: 'alarms', label: 'Test smoke alarms', done: true },
  { id: 'rekey', label: 'Rekey locks', done: false },
];

type OpenItem = { item: string; type: string; after: string; tone: 'warning' | 'info' | 'neutral' };
const openItems: OpenItem[] = [
  { item: 'Smoke alarm test · Dec 2', type: 'Visit', after: 'Reassign to you', tone: 'warning' },
  { item: 'Closet door off track', type: 'Request', after: 'Stays with property', tone: 'info' },
  { item: 'Likely tenant-caused: wall gouge', type: 'Damage flag', after: 'Kept on your record', tone: 'neutral' },
];

/** C87 Move-out and turnover — Figma mobile 272:32315, web 272:33422 (J1 Landlord portfolio step 9, last step) */
export default function MoveOutTurnover(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [done, setDone] = useState<string[]>(checklist.filter((c) => c.done).map((c) => c.id));
  const [date, setDate] = useState('Nov 30, 2026');
  const [editingDate, setEditingDate] = useState(false);

  const toggle = (id: string) => setDone((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id]));
  const shortDate = date.replace(/, \d{4}$/, '');
  const endLabel = `End tenancy on ${shortDate}`;
  // Last step of the journey: ending the tenancy returns to the portfolio dashboard
  const endTenancy = () => flow.go('C79');
  // Review change: the new landlord has no tenants yet, so there's no one to move out: an empty state with Back to
  // portfolio. They used to see the demo's 1418 E Roosevelt St, Unit B · Sam Baines, its open items and damage flag.
  const fresh = useNewUser() === 'landlord';
  if (fresh) {
    const empty = (
      <StateBlock
        title="No tenants to move out"
        body="When a tenant leaves one of your properties, you end their tenancy, hand off open items and run the turnover checklist here."
        actionLabel="Back to portfolio"
        onAction={() => flow.go('C79')}
      />
    );
    if (device === 'mobile') {
      return (
        <MobileShell header={{ title: 'Move-out', onBack: flow.goBack }}>
          {empty}
        </MobileShell>
      );
    }
    return (
      <WebShell role="landlord" nav="portfolio">
        <div className="hc-web">
          <ConsoleBreadcrumb parent="Portfolio" parentTo={screenPath('C79')} current="Move-out" />
          <h1 className="hc-h2">Move-out and turnover</h1>
          {empty}
        </div>
      </WebShell>
    );
  }

  const dateRow = editingDate ? (
    <div className="hc-c87-date">
      <Input label="Move-out date" value={date} onValueChange={setDate} />
      <Button variant="secondary" onClick={() => setEditingDate(false)}>
        Save
      </Button>
    </div>
  ) : (
    <DetailRow label="Move-out date" value={date} actionLabel="Edit" onAction={() => setEditingDate(true)} />
  );


  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Move-out' }}
        bottom={<BottomActions primaryLabel={endLabel} onPrimary={endTenancy} secondaryLabel="Cancel" onSecondary={flow.goBack} />}
      >
        <DetailRow label="Tenant" value="Sam Baines · Unit B" />
        {dateRow}
        <h2 className="hc-c87-label">Open items</h2>
        <ListRow title="Visit Dec 2 · smoke alarm test" description="Reassign to you as the contact" />
        <Banner tone="warning" title={`Access ends ${shortDate}`}>
          Their requests, messages and photos stay with the property as “Previous tenant”, hidden from the next tenant.
        </Banner>
        <h2 className="hc-c87-label">Turnover checklist</h2>
        <div>
          {checklist.slice(0, 2).map((c) => (
            <Checkbox key={c.id} label={c.label} checked={done.includes(c.id)} onChange={() => toggle(c.id)} />
          ))}
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="portfolio">
      <div className="hc-web">
        <header className="hc-c87-web__head">
          <div className="hc-c87-web__title">
            <ConsoleBreadcrumb
              parent="Portfolio"
              parentTo={screenPath('C79')}
              trail={[
                { label: '1418 E Roosevelt St', onClick: () => flow.go('C79', '?property=roosevelt') },
                { label: 'Tenants & access', onClick: () => flow.go('C82', '?property=roosevelt') },
              ]}
              current="Move-out"
            />
            <h1 className="hc-h2">Move-out and turnover</h1>
            <p className="hc-medium hc-muted">1418 E Roosevelt St, Unit B · Sam Baines</p>
          </div>
          <Button variant="secondary" onClick={flow.goBack}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={endTenancy}>
            {endLabel}
          </Button>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c87-web__main">
            <Card>
              <h2 className="hc-large-bold">Tenancy</h2>
              {dateRow}
              <DetailRow label="Access revoked" value={`${shortDate} at 11:59 PM`} />
              <DetailRow label="Tenant told" value="Yes · Nov 9" />
            </Card>
            <Card>
              <h2 className="hc-large-bold">Open items</h2>
              {/* Review change: the table now uses the shared DataTable (search, sort, a Type and After move-out filter,
                  columns dragged into another order) */}
              <DataTable<OpenItem>
                id="move-out-open-items"
                label="open items"
                rows={openItems}
                rowKey={(o) => o.item}
                rowClassName={() => 'hc-c87-table__row'}
                wrapClassName="hc-c87-table"
                tableClassName="hc-c87-dt"
                columns={[
                  // Review change: each column carries its width (its track in the row grid), so it moves with a dragged column
                  { key: 'item', label: 'Item', width: 'minmax(0, 1fr)', value: (o) => o.item, render: (o) => <span className="hc-medium-semibold">{o.item}</span> },
                  { key: 'type', label: 'Type', width: '110px', filter: true, value: (o) => o.type, render: (o) => o.type },
                  { key: 'after', label: 'After move-out', width: '190px', className: 'hc-c87-col--flex', filter: true, value: (o) => o.after, render: (o) => <StatusPill label={o.after} tone={o.tone} /> },
                ]}
              />
            </Card>
          </div>
          <aside className="hc-c87-web__side">
            <Banner tone="info" title="History stays with the property">
              The next tenant sees prior maintenance projects only. You keep the full history, including “Previous tenant” items (#189).
            </Banner>
            <Card>
              <h2 className="hc-large-bold">Turnover checklist</h2>
              <div>
                {checklist.map((c) => (
                  <Checkbox key={c.id} label={c.label} checked={done.includes(c.id)} onChange={() => toggle(c.id)} />
                ))}
              </div>
              <Button variant="secondary" fullWidth onClick={() => flow.go('C82')}>
                Invite next tenant
              </Button>
            </Card>
          </aside>
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c87-fab" />
    </WebShell>
  );
}
