import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { killSwitchSummary, useKillSwitch } from './_agent-data';
import { useProviders } from './_platform-data';
import { METRO_ROWS, bookingOn, useScoringState } from './_scoring-data';
import { useStaffState } from './_staff-data';
import './AD01-operations-overview.css';

const from = '?from=overview';
const to = (code: string) => adminPath(code, from);
/** A value's unit ("MRR") in smaller type, so "$6,425 MRR" fits its tile on one line */
const unit = (v: string) => {
  const [n, u] = v.split(' ');
  return u ? (
    <>
      {n} <span className="hc-ad01-unit">{u}</span>
    </>
  ) : (
    v
  );
};

/** The tiles, as drawn; each links to its screen */
const TILES: { label: string; value: string; meta: string; code: string }[] = [
  { label: 'Bookings this week', value: '412', meta: '+8% vs last week', code: 'AD21' },
  { label: 'Revenue this week', value: '$18.4K', meta: 'All streams', code: 'AD07' },
  { label: 'Held funds', value: '$96.2K', meta: 'Sign-off holds + holdbacks', code: 'AD08' },
  { label: 'Live booking metros', value: '2', meta: 'Phoenix · Tucson (gated)', code: 'AD12' },
  { label: 'Booking fees', value: '$7.3K', meta: 'Pro 2.5% $3.1K · Free 5% $4.2K', code: 'AD17' },
  { label: 'Pro subscriptions', value: '$6,425 MRR', meta: '257 Pro · 9 in grace · 500-promo 312', code: 'AD37' },
  { label: 'Memberships', value: '$9.8K', meta: 'IAP 80% · web 20%', code: 'AD20' },
  { label: 'Instant payout fees', value: '$640', meta: '2.5% of early payouts', code: 'AD08' },
];

type Alert = { text: string; pill: string; tone: StatusTone; code: string };

const ALERTS: Alert[] = [
  { text: 'Tucson · Electrical has 3 vendors (needs 5 for five quotes)', pill: 'Coverage', tone: 'danger', code: 'AD12' },
  { text: '2 holds past their release date', pill: 'Money', tone: 'danger', code: 'AD08' },
];

/** Where the admin's work is: the queues, the cases and money, the agent, and the platform's settings */
const SECTIONS: { title: string; links: { code: string; label: string; line: string }[] }[] = [
  {
    title: 'Queues',
    links: [
      { code: 'AD04', label: 'Vendor verification queue', line: 'Licences, insurance and background checks' },
      { code: 'AD26', label: 'Fraud queue', line: 'Flagged accounts, payments and reviews' },
      { code: 'AD14', label: 'Review moderation', line: 'Reported and held reviews' },
      { code: 'AD19', label: 'Message moderation', line: 'Flagged messages between users' },
      { code: 'AD15', label: 'Privacy requests', line: 'Access, deletion and opt-out requests' },
    ],
  },
  {
    title: 'People, disputes and money',
    links: [
      { code: 'AD02', label: 'User management', line: 'Homeowners, landlords, tenants and pros' },
      { code: 'AD09', label: 'Dispute decisions and appeals', line: 'Rulings and appeals' },
      { code: 'AD07', label: 'Payments and holdback ledger', line: 'Holds, payouts and holdbacks' },
    ],
  },
  {
    title: 'AI agent',
    links: [
      { code: 'AD10', label: 'Agent action audit log', line: 'What the agent did, and why' },
      { code: 'AD24', label: 'Agent kill switch', line: 'Stop the agent across the platform' },
    ],
  },
  {
    title: 'Platform and settings',
    links: [
      { code: 'AD30', label: 'Provider connections', line: 'Payments, checks, communications' },
      { code: 'AD16', label: 'System audit log', line: 'Every staff action, by who and when' },
      { code: 'AD03', label: 'Staff roles and permissions', line: 'Who can do what' },
      { code: 'AD22', label: 'Feature flags and app config', line: 'Turn features on by metro' },
      { code: 'AD12', label: 'Metro and coverage manager', line: 'Metros, trades and vendor coverage' },
    ],
  },
];

/**
 * AD01 Operations overview — Figma web 215:357 (J4 Admin, AW1). The admin's home (nav: Platform): the Phoenix beta
 * goals, eight tiles (bookings, revenue, held funds, metros; fees, subscriptions, memberships, instant payout fees),
 * Alerts and Disputes and appeals. "Each tile links to its screen" (Figma's subtitle): the tiles, alerts and the
 * disputes card open their admin page with ?from=overview, so its breadcrumb returns here. Export snapshot says it's
 * done.
 * Review change (fit to the content column): Disputes and appeals goes under Alerts, full width (Figma: a 420px column
 * beside it).
 * Review change: Disputes and appeals has an "Open" button to Dispute decisions and appeals (AD09) (Figma: none). The
 * tiles go to: Bookings → Reports and exports (AD21), Revenue → Payments ledger (AD07), Held funds and Instant payout
 * fees → Payout release (AD08), Live booking metros → Metros (AD12), Booking fees → Fees (AD17), Pro subscriptions →
 * Vendor subscriptions (AD37), Memberships → Promotions (AD20); the alerts to Metros (AD12), Payout release (AD08),
 * Routing rules and SLA targets (AD32) and the Agent kill switch (AD24). Export snapshot shows a success note and is
 * then done for the visit.
 * Review change: a provider that's been disconnected on Provider connections (AD30) shows as an alert ("Providers",
 * danger) at the top of Alerts (Figma: four fixed alerts).
 * Review change: "Queues and tools" under the cards: the admin's queues, cases and money, agent and settings pages,
 * each with a line on what it's for, in four cards two across (Figma: none; the page is where the admin's work is
 * reached from, besides the nav).
 * Review change: "MRR" on the Pro subscriptions tile is in smaller type after $6,425 (Figma: one size), so the value
 * stays on one line in its tile.
 * Review change: the beta goals tile reads "Phoenix beta goals →" (Figma: "→ AD43", a screen code); it
 * opens Beta and rater oversight (AD43).
 * Review change: the Live booking metros tile and the subtitle's metro line follow the booking switches in Metros and coverage (AD12); they open as Figma draws them.
 * Review change: the chat SLA alert's target follows the breach target set in Routing rules and SLA targets (AD32); above target it's a warning.
 */
export default function OperationsOverview(_: ScreenProps) {
  const providers = useProviders();
  const killSwitch = killSwitchSummary(useKillSwitch());
  // Live booking metros follow Metros and coverage (AD12): live where booking is on, plus metros gated until beta exit
  const scoring = useScoringState();
  // The chat SLA alert compares this week's 7% with the breach target set in Routing rules and SLA targets (AD32)
  const breachTarget = useStaffState().breachTarget;
  const slaAlert: Alert = {
    text: `Chat SLA breaches 7% (target ${breachTarget})`,
    pill: 'Support',
    tone: 7 > parseFloat(breachTarget) ? 'warning' : 'success',
    code: 'AD32',
  };
  const live = METRO_ROWS.filter((m) => bookingOn(scoring, m)).sort((x, y) => x.name.localeCompare(y.name));
  const gated = METRO_ROWS.filter((m) => m.booking === 'gated' && !bookingOn(scoring, m));
  const tiles = TILES.map((t) =>
    t.code === 'AD12'
      ? { ...t, value: String(live.length + gated.length), meta: [...live.map((m) => m.name), ...gated.map((m) => `${m.name} (gated)`)].join(' · ') }
      : t,
  );
  const metroLine = [
    live.length ? `${live.map((m) => m.name).join(' and ')} live` : 'No metro live',
    ...gated.map((m) => `${m.name} booking gated: opens on beta exit`),
  ].join(' · ');
  const [exported, setExported] = useState(false);

  const down = providers.filter((p) => !p.connected);
  const alerts: Alert[] = [
    ...down.map((p) => ({ text: `${p.name} is not connected`, pill: 'Providers', tone: 'danger' as StatusTone, code: 'AD30' })),
    ...ALERTS,
    slaAlert,
    { ...killSwitch, code: 'AD24' },
  ];

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Operations overview')}
      title="Operations overview"
      subtitle={`Tue, Nov 18 · ${metroLine} · each tile links to its screen`}
      actions={
        <Button variant="secondary" onClick={() => setExported(true)} disabled={exported}>
          Export snapshot
        </Button>
      }
    >
      {exported && (
        <Banner tone="success" onClose={() => setExported(false)}>
          Snapshot exported: the tiles, alerts and disputes as of Tue, Nov 18. It's in Reports and exports.
        </Banner>
      )}

      <Link to={to('AD43')} className="hc-ad01-tile">
        <StatTile
          label="Phoenix beta goals →"
          value="2 of 3 met"
          meta="photos 92% · rater agreement 87% · disputes inconclusive (30-day lag)"
        />
      </Link>

      <div className="hc-support__tiles">
        {tiles.map((t) => (
          <Link key={t.label} to={to(t.code)} className="hc-ad01-tile">
            <StatTile label={t.label} value={unit(t.value)} meta={t.meta} />
          </Link>
        ))}
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">Alerts</h2>
        <ul className="hc-ad01-alerts">
          {alerts.map((a) => (
            <li key={a.text}>
              <Link to={to(a.code)} className="hc-ad01-alert">
                <span className="hc-medium">{a.text}</span>
                <StatusPill label={a.pill} tone={a.tone} />
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      <Card gap={3}>
        <div className="hc-ad01-card-head">
          <h2 className="hc-large-bold">Disputes and appeals</h2>
          <Button size="small" variant="secondary" to={to('AD09')}>
            Open
          </Button>
        </div>
        <dl className="hc-support-kv">
          <div>
            <dt>Open disputes</dt>
            <dd>14</dd>
          </div>
          <div>
            <dt>Appeals awaiting your ruling</dt>
            <dd>3</dd>
          </div>
          <div>
            <dt>Emergencies open</dt>
            <dd>3 (1 asked for help)</dd>
          </div>
        </dl>
      </Card>

      <h2 className="hc-large-bold hc-ad01-section">Queues and tools</h2>
      <div className="hc-support__grid2">
        {SECTIONS.map((s) => (
          <Card key={s.title} gap={2}>
            <h3 className="hc-medium-semibold hc-muted">{s.title}</h3>
            <ul className="hc-ad01-links">
              {s.links.map((l) => (
                <li key={l.code}>
                  <Link to={to(l.code)} className="hc-ad01-link">
                    <span className="hc-admin-cell">
                      <span className="hc-medium-semibold">{l.label}</span>
                      <span className="hc-small hc-muted">{l.line}</span>
                    </span>
                    <span className="hc-ad01-link__go" aria-hidden>›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </AdminPage>
  );
}
