import type { KeyboardEvent, ReactNode } from 'react';
import { Explainer, ExplainedTitle } from '../../shells/Explainer';
import { Banner } from '../../../components/Banner/Banner';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { useEmbedded } from '../../shells/Embedded';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C27-savings-center.css';

const REBATES = [
  { id: 'srp-ac', name: 'SRP AC rebate', amount: '$400', deadline: 'Mar 31', status: 'Ready', note: 'Needs AHRI certificate · deadline Mar 31' },
  { id: 'rheem', name: 'Rheem water heater', amount: '$150', deadline: 'Jun 30', status: 'Needs proof', note: 'Manufacturer rebate · model match' },
  { id: 'tep', name: 'TEP smart thermostat', amount: '$75', deadline: 'Paid', status: 'Paid Nov 2', note: '' },
];
type Rebate = (typeof REBATES)[number];

/** Enter / Space activate a div that acts as a button */
const onKey = (open: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    open();
  }
};

/** C27 Savings center — Figma mobile 218:19856, web 218:21231 (J1 Membership & credits step 6). Rebates open C68. */
export default function SavingsCenter(_: ScreenProps) {
  // Review change: the home you're in (a new homeowner's own address), not the demo's 2218 W Palm Ln
  const currentHome = useCurrentHome().home;
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: the new homeowner (prototype/newUser.ts) has claimed and saved nothing yet: $0 / 0 totals, no
  // deadline banner, and short empty lines under Rebates and Fair-price checks that say what will show up there. They
  // used to see the demo's rebates (SRP AC $400, Rheem $150, TEP $75 paid Nov 2), $312 saved and the Desert Air
  // tune-up price check. "Start a rebate claim" still opens the rebate claim (C68), so the journey goes on.
  const fresh = useNewUser() === 'homeowner';
  // Review change: shown on a property's Budget tab (_budget.tsx) as its Savings section (a heading in place of the page
  // title); on its own it sits under Budget (was Plan)
  const embedded = useEmbedded();
  const noRebates = (
    <p className="hc-medium hc-muted">No rebates yet. When your agent finds a rebate your home qualifies for, it shows up here with its deadline.</p>
  );
  const noPriceChecks = (
    <p className="hc-medium hc-muted">No fair-price checks yet. When you get a quote, your agent compares it with the local median here.</p>
  );
  // Review change: the rebates through the shared DataTable: search, sort by any column, filter (Status) and drag
  // columns into another order; on the phone (renderList) the same rebates as rows, with search, filter and Sort by
  const rebatesTable = (list: Rebate[], renderList?: (shown: Rebate[]) => ReactNode) => (
    <DataTable<Rebate>
      id="savings-rebates"
      compactTools
      label="rebates"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={list}
      rowKey={(r) => r.id}
      onRowClick={() => flow.goNext()}
      searchText={(r) => r.note}
      tableClassName="hc-c27-table"
      columns={[
        { key: 'rebate', label: 'Rebate', className: 'hc-c27-table__name', value: (r) => r.name, render: (r) => r.name },
        { key: 'amount', label: 'Amount', className: 'hc-c27-table__amount', value: (r) => r.amount, render: (r) => r.amount },
        // "Mar 31" sorts as a date; a paid rebate has no deadline left, so it sorts last
        { key: 'deadline', label: 'Deadline', className: 'hc-c27-table__deadline', value: (r) => (r.deadline === 'Paid' ? null : Date.parse(`${r.deadline}, 2027`)), render: (r) => r.deadline },
        { key: 'status', label: 'Status', className: 'hc-c27-table__status', filter: true, value: (r) => r.status, render: (r) => r.status },
      ]}
    />
  );

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Savings center' }} tab="house" background="page">
        <div className="hc-c27-stack">
          {embedded ? (
            <ExplainedTitle k="savings">
              <h2 className="hc-h3">Savings</h2>
            </ExplainedTitle>
          ) : (
            <Explainer k="savings" />
          )}
          <div className="hc-c27-row">
            <Card className="hc-c27-card--stat" as="div">
              <p className="hc-small hc-muted">Saved this year</p>
              <p className="hc-large-bold">{fresh ? '$0' : '$312'}</p>
            </Card>
            <Card className="hc-c27-card--stat" as="div">
              <p className="hc-small hc-muted">Rebates open</p>
              <p className="hc-large-bold">{fresh ? '0' : '2'}</p>
            </Card>
          </div>
          {!fresh && (
            <Banner tone="warning" title="Deadline in 12 days">
              SRP AC rebate closes Mar 31.
            </Banner>
          )}
          <Card>
            <h2 className="hc-large-bold">Rebates for your home</h2>
            {fresh ? (
              <>
                {noRebates}
                <Button variant="secondary" fullWidth onClick={flow.goNext}>
                  Start a rebate claim
                </Button>
              </>
            ) : (
              rebatesTable(REBATES.slice(0, 2), (shown) =>
                shown.map((r) => (
                  <div key={r.id} role="button" tabIndex={0} className="hc-c27-rowbtn hc-focus-ring" onClick={flow.goNext} onKeyDown={onKey(flow.goNext)}>
                    <ListRow title={`${r.name} · ${r.amount}`} description={r.note} />
                  </div>
                )),
              )
            )}
          </Card>
          <Card>
            <h2 className="hc-large-bold">Fair-price checks</h2>
            {fresh ? (
              noPriceChecks
            ) : (
              <>
                <MetricRow label="AC tune-up quote" value="$129" />
                <MetricRow label="Local median" value="$149" />
              </>
            )}
          </Card>
          <p className="hc-small hc-muted">Neighborhood deals arrive in Wave 3.</p>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="budget">
      <div className="hc-web">
        <header className="hc-c27-web__head">
          {embedded ? <h2 className="hc-h3">Savings</h2> : <h1 className="hc-h2">Savings center</h1>}
          <p className="hc-medium hc-muted">{embedded ? 'Rebates and fair-price checks for this property' : `Members · rebates and fair-price checks for ${currentHome.address}`}</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-web__col">
            <div className="hc-c27-row">
              <Card className="hc-c27-card--stat" as="div">
                <p className="hc-small hc-muted">Saved this year</p>
                <p className="hc-h3">{fresh ? '$0' : '$312'}</p>
                <p className="hc-small hc-muted">{fresh ? 'Nothing saved yet' : 'Fair price $90 · warranty $222'}</p>
              </Card>
              <Card className="hc-c27-card--stat" as="div">
                <p className="hc-small hc-muted">Rebates open</p>
                <p className="hc-h3">{fresh ? '0' : '2'}</p>
                <p className="hc-small hc-muted">{fresh ? '$0 available' : '$550 available'}</p>
              </Card>
            </div>
            {/* Review change: the new homeowner gets an empty Rebates card in place of the demo's rebates table */}
            {fresh ? (
              <Card>
                <h2 className="hc-large-bold">Rebates for your home</h2>
                {noRebates}
                <div>
                  <Button variant="secondary" onClick={flow.goNext}>
                    Start a rebate claim
                  </Button>
                </div>
              </Card>
            ) : (
              rebatesTable(REBATES)
            )}
          </div>
          <div className="hc-c27-web__side">
            <Card>
              <h2 className="hc-large-bold">Fair-price checks</h2>
              {fresh ? (
                noPriceChecks
              ) : (
                <>
                  <MetricRow label="AC tune-up · Desert Air" value="$129" />
                  <MetricRow label="Local median" value="$149" />
                  <MetricRow label="Permit needed" value="No" />
                </>
              )}
            </Card>
            <Banner title="Deals">Neighborhood deals join this page in Wave 3.</Banner>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
