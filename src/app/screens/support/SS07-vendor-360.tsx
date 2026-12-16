import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { NEXT_BATCH, RowLink, SupportPage, supportPath, ticketPath, useCrumb } from './_console';

const TABS = ['Overview', 'Compliance', 'Jobs', 'Payouts and holds', 'Clawbacks', 'Subscription', 'Ratings', 'Disputes'] as const;
type Tab = (typeof TABS)[number];

const JOBS: { job: string; id?: string; status: string; tone: StatusTone; payout: string }[] = [
  { job: 'Water heater repair', id: 'J-20931', status: 'Approved', tone: 'success', payout: '$361.80 + $42.10 held' },
  { job: 'Faucet replacement', status: 'Auto-approved', tone: 'success', payout: '$164.60' },
  { job: 'Drain clearing', status: 'Disputed', tone: 'warning', payout: 'Held' },
];
const DOCS: { doc: string; expires: string; status: string; tone: StatusTone }[] = [
  { doc: 'License ROC 312845', expires: 'Aug 31, 2027', status: 'Verified', tone: 'success' },
  { doc: 'General liability', expires: 'Dec 1, 2026', status: 'Expiring', tone: 'warning' },
  { doc: 'Background check', expires: '—', status: 'Passed', tone: 'success' },
];
const CLAWBACK: [string, string][] = [
  ['Amount', '$120 · dispute ruling, job J-19004'],
  ['Recovered', '$0'],
  ['Due', 'Wed, Nov 19 (3 business days)'],
  ['Freeze', 'Starts automatically if unpaid'],
];

/**
 * SS07 Vendor 360 · Copperwick Pipe Co. — Figma web 214:2123 (J3 Support, SW3, SW13). A read-only record of the pro on
 * ticket #48207: score and tier, plan, compliance and what they owe HouseCue (Overview, as drawn), then a tab each for
 * compliance, jobs, payouts and holds, the clawback, subscription, ratings and disputes (review change: Figma draws
 * Overview only). The water heater repair opens its timeline (SS08); the drain clearing dispute opens SS09. Open ticket
 * opens #48207. View as user isn't in the prototype.
 */
export default function Vendor360(_: ScreenProps) {
  const [tab, setTab] = useState<Tab>('Overview');

  const jobsTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table">
        <thead>
          <tr>
            <th scope="col">Job</th>
            <th scope="col">Status</th>
            <th scope="col">Payout</th>
          </tr>
        </thead>
        <tbody>
          {JOBS.map((j) => (
            <tr key={j.job}>
              <th scope="row">
                {j.id ? (
                  <RowLink to={supportPath('SS08', `?job=${j.id}&from=vendor`)}>{j.job}</RowLink>
                ) : j.status === 'Disputed' ? (
                  <RowLink to={supportPath('SS09', '?case=J-19004&from=vendor')}>{j.job}</RowLink>
                ) : (
                  j.job
                )}
              </th>
              <td>
                <StatusPill label={j.status} tone={j.tone} />
              </td>
              <td>{j.payout}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const docsTable = (
    <div className="hc-support-table-wrap">
      <table className="hc-support-table">
        <thead>
          <tr>
            <th scope="col">Document</th>
            <th scope="col">Expires</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {DOCS.map((d) => (
            <tr key={d.doc}>
              <th scope="row">{d.doc}</th>
              <td>{d.expires}</td>
              <td>
                <StatusPill label={d.status} tone={d.tone} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const clawback = (
    <Card gap={3}>
      <h2 className="hc-large-bold">Clawback</h2>
      <dl className="hc-support-kv">
        {CLAWBACK.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="hc-small hc-muted">Recovery is tried from the next payouts; the vendor can also pay directly.</p>
    </Card>
  );
  const kvCard = (title: string, rows: [string, string][]) => (
    <Card gap={3}>
      <h2 className="hc-large-bold">{title}</h2>
      <dl className="hc-support-kv">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );

  return (
    <SupportPage
      active="people"
      breadcrumb={useCrumb('Vendor 360')}
      title="Vendor 360 · Copperwick Pipe Co."
      subtitle="Read-only · Approved tier · Free plan · Tucson"
      actions={
        <>
          <Button variant="secondary" disabled title={NEXT_BATCH}>
            View as user
          </Button>
          <Button to={ticketPath('48207', 'vendor')}>Open ticket</Button>
        </>
      }
    >
      <div className="hc-support-tabs" role="tablist" aria-label="Record sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="hc-support__stack">
        {tab === 'Overview' && (
          <>
            <div className="hc-support__tiles">
              <StatTile label="Score and tier" value="78 · Approved" meta="Holdback applies" />
              <StatTile label="Plan" value="Free · 5%" meta="No subscription" />
              <StatTile label="Compliance" value="Expiring" meta="Insurance Dec 1" />
              <StatTile label="Owed to HouseCue" value="$120" meta="Freeze in 2 business days" />
            </div>
            <div className="hc-support__cols">
              <div className="hc-support__side">{clawback}</div>
              <div className="hc-support__col">
                <h2 className="hc-large-bold">Recent jobs</h2>
                {jobsTable}
              </div>
            </div>
            <h2 className="hc-large-bold">Compliance</h2>
            {docsTable}
          </>
        )}
        {tab === 'Compliance' && docsTable}
        {tab === 'Jobs' && jobsTable}
        {tab === 'Payouts and holds' &&
          kvCard('Payouts and holds', [
            ['Paid this month', '$1,826.40'],
            ['Held now', '$42.10 holdback (water heater) · drain clearing (disputed)'],
            ['Holdback', '10% for 30 days (Approved tier)'],
            ['Next payout', 'Fri, Nov 21'],
          ])}
        {tab === 'Clawbacks' && clawback}
        {tab === 'Subscription' &&
          kvCard('Subscription', [
            ['Plan', 'Free'],
            ['Booking fee', '5% of each job'],
            ['Pro plan', 'Not subscribed'],
          ])}
        {tab === 'Ratings' &&
          kvCard('Ratings', [
            ['Average', '★4.6 · 38 reviews'],
            ['Last 30 days', '★4.8 · 6 reviews'],
            ['Flagged reviews', 'None'],
          ])}
        {tab === 'Disputes' && (
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Dispute</th>
                  <th scope="col">Stage</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">
                    <RowLink to={supportPath('SS09', '?case=J-19004&from=vendor')}>Drain clearing · J-19004</RowLink>
                  </th>
                  <td>
                    <StatusPill label="Appeal · senior review" tone="info" />
                  </td>
                  <td>$650 held</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SupportPage>
  );
}
