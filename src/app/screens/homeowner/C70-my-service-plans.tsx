import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { DataTable, type DataTableColumn } from '../../../components/DataTable/DataTable';
import './C70-my-service-plans.css';

type Plan = { id: string; plan: string; next: string; nextAt: string; price: string; status: string };

/**
 * C70 My service plans — Figma mobile 218:20250, web 218:21760 (J1 Membership & credits step 9, last step).
 * Pause toggles the Desert Air plan between Active and Paused; Cancel goes back to the offer (C69).
 */
export default function MyServicePlans(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [paused, setPaused] = useState(false);
  // Review change: the new homeowner (prototype/newUser.ts) has no service plans, so the page shows an empty state
  // ("No service plans yet", See plan offers opens the offer, C69). They used to see the demo's Desert Air HVAC care
  // plan (Mar 4 · $15/mo, its visits and Mar 1 renewal) and the paused Glasswing Pools plan.
  const fresh = useNewUser() === 'homeowner';
  // Review change: right after Subscribe on the offer (C69, ?subscribed=1) the new homeowner sees the one plan they just
  // took: Desert Air, its first visit coming up, no paused Glasswing Pools plan and no past visits
  const [params] = useSearchParams();
  const justJoined = fresh && params.get('subscribed') === '1';
  const showEmpty = fresh && !justJoined;
  const empty = (
    <StateBlock
      title="No service plans yet"
      body="When you subscribe to a pro’s care plan, its next visit, price and status show up here."
      actionLabel="See plan offers"
      onAction={() => flow.go('C69')}
    />
  );

  const desertStatus = paused ? 'Paused' : 'Active';
  const pauseLabel = paused ? 'Resume' : 'Pause';
  // The web table's rows; `nextAt` is the next visit as a date, so Next visit sorts by it
  const plans: Plan[] = [
    { id: 'desert-air', plan: 'Desert Air · HVAC care', next: 'Mar 4 · 9–11 am', nextAt: '2027-03-04', price: '$15/mo', status: desertStatus },
    ...(fresh ? [] : [{ id: 'glasswing', plan: 'Glasswing Pools · Monthly', next: 'Jan 5', nextAt: '2027-01-05', price: '$95/mo', status: 'Paused' }]),
  ];
  const planColumns: DataTableColumn<Plan>[] = [
    { key: 'plan', label: 'Plan', className: 'hc-c70-col-plan', value: (p) => p.plan, render: (p) => p.plan },
    { key: 'next', label: 'Next visit', className: 'hc-c70-col-next', value: (p) => p.nextAt, render: (p) => p.next },
    { key: 'price', label: 'Price', className: 'hc-c70-col-price', value: (p) => p.price, render: (p) => p.price },
    { key: 'status', label: 'Status', className: 'hc-c70-col-status', filter: true, value: (p) => p.status, render: (p) => p.status },
  ];

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'My service plans' }} tab="jobs" background="page">
        <div className="hc-c70-stack">
          {showEmpty ? (
            empty
          ) : (
            // Review change: the plan cards go through the shared DataTable's list layout: search, filter by Status and
            // Sort by (the tools show once there are two plans)
            <DataTable<Plan>
              id="service-plans"
              label="service plans"
              layout="list"
              rows={plans}
              rowKey={(p) => p.id}
              searchText={(p) => (p.id === 'desert-air' ? 'HVAC care plan Mar 4 · 9–11 am $15 a month' : 'Monthly service Paused until Jan 5 $95 a month')}
              columns={planColumns}
              renderList={(list) => (
                <div className="hc-c70-stack">
                  {list.map((p) =>
                    p.id === 'desert-air' ? (
                      <Card key={p.id}>
                        <h2 className="hc-large-bold">Desert Air · HVAC care plan</h2>
                        <MetricRow label="Next visit" value="Mar 4 · 9–11 am" />
                        <MetricRow label="Price" value="$15 a month" />
                        <div className="hc-c70-pills">
                          <StatusPill label={desertStatus} tone={paused ? 'warning' : 'success'} />
                        </div>
                        <div className="hc-c70-actions">
                          <Button variant="secondary" onClick={() => setPaused((x) => !x)}>
                            {pauseLabel}
                          </Button>
                          <Button variant="secondary" onClick={flow.goBack}>
                            Cancel
                          </Button>
                        </div>
                      </Card>
                    ) : (
                      <Card key={p.id}>
                        <h2 className="hc-large-bold">Glasswing Pools · Monthly service</h2>
                        <MetricRow label="Next visit" value="Paused until Jan 5" />
                        <MetricRow label="Price" value="$95 a month" />
                        <div className="hc-c70-pills">
                          <StatusPill label="Paused" tone="warning" />
                        </div>
                      </Card>
                    ),
                  )}
                </div>
              )}
            />
          )}
          <p className="hc-small hc-muted">Plan visits also appear in My projects.</p>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        <header className="hc-c70-web__head">
          <h1 className="hc-h2">My service plans</h1>
          <p className="hc-medium hc-muted">Active plans, next visits, pause or cancel · visits also show in My projects</p>
        </header>
        {showEmpty ? (
          empty
        ) : (
          <div className="hc-web__cols">
            <div className="hc-web__col">
              {/* Review change: the plans table uses the shared DataTable: search, sort by a column, filter by Status,
                  drag columns into another order (the tools show once there are two plans) */}
              <DataTable<Plan>
                id="service-plans"
                label="service plans"
                rows={plans}
                rowKey={(p) => p.id}
                searchText={(p) => p.next}
                tableClassName="hc-c70-table"
                columns={planColumns}
              />
              <div className="hc-c70-actions">
                <Button variant="secondary" onClick={() => setPaused((p) => !p)}>
                  {pauseLabel}
                </Button>
                <Button variant="secondary" onClick={flow.goBack}>
                  Cancel plan
                </Button>
              </div>
            </div>
            <div className="hc-c70-web__side">
              <Card>
                <h2 className="hc-large-bold">Desert Air visits</h2>
                <ol className="hc-c70-timeline">
                  {!fresh && <TimelineStep state="done" title="Fall furnace check" meta="Oct 2 · completed" />}
                  <TimelineStep state="upcoming" title="Spring AC tune-up" meta="Mar 4 · 9–11 am" />
                </ol>
              </Card>
              <Banner title="Renewal Mar 1">Price stays $15 a month. Any change needs your approval.</Banner>
            </div>
          </div>
        )}
      </div>
    </WebShell>
  );
}
