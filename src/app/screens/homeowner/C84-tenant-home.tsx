import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { HomeHeader } from '../../../components/HomeHeader/HomeHeader';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useAccounts } from '../../prototype/accounts';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { stepPath } from '../../prototype/journeys';
import { useCompanyName, useTenants } from '../../prototype/portfolio';
import { useTenantEmergency } from '../../prototype/tenantEmergency';
import { cityLine, firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { portfolioProperties } from '../../data/sample';
import { MobileShell } from '../../shells/MobileShell';
import { tenantPaths, utilityPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { emergencyRow } from './_tenant-emergency';
import { personaTenant, tenantJobs, type TenantJob } from './_tenant-jobs';
import './C08-home-dashboard.css';
import './C84-tenant-home.css';

/** Prior maintenance the sample tenant (Clara, Unit A) can see; a tenant who just joined sees only their closed jobs */
const SAMPLE_HISTORY: TenantJob[] = [
  { id: 'history-water-heater', title: 'Water heater flushed', status: 'Done', tone: 'success', next: 'Jun 2026 · Copperwick Pipe Co.', kind: 'closed' },
  { id: 'history-hvac-filter', title: 'HVAC filter replaced', status: 'Done', tone: 'success', next: 'Apr 2026 · Bluequail Air Service', kind: 'closed' },
];

/** Review change: Your requests, Visits and Home history are one card with filter chips */
type Filter = 'all' | 'open' | 'visit' | 'closed';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'open', label: 'Requests' },
  { key: 'visit', label: 'Visits' },
  { key: 'closed', label: 'History' },
];
const FIRST_COLUMN: Record<Filter, string> = { all: 'Request or visit', open: 'Request', visit: 'Visit', closed: 'Job' };
const EMPTY: Record<Filter, string> = {
  all: 'Nothing here yet. Report an issue and the agent sends it to your landlord.',
  open: 'Nothing reported yet. Report an issue and the agent sends it to your landlord.',
  visit: 'No visits planned. You’ll get an entry notice before anyone comes.',
  closed: 'No earlier maintenance shared yet.',
};

/**
 * C84 Tenant home — Figma mobile 272:34071, web 272:34961 (J1 Tenant step 3).
 * Review change: built on the homeowner Home dashboard (C08, B2) in tenant mode: a greeting with the tenant's name, Ask
 * the agent, one Requests and visits card (requests, visits and the home's history from the landlord's jobs on this
 * unit, status only, no costs) and Access. It shows the tenant who accepted the landlord's invite this visit
 * (prototype/tenantInvite.ts), or the sample tenant Clara Clayton (1418 E Roosevelt St, Unit A).
 */
export default function TenantHome(_: ScreenProps) {
  const company = useCompanyName();
  const { device } = usePrototype();
  const flow = useFlow();
  const navigate = useNavigate();
  const { hasOthers } = useAccounts();
  const { persona } = useTenantInvite();
  const [filter, setFilter] = useState<Filter>('all');
  // Re-render when the landlord side changes the tenant (access windows, move-in)
  const rentalProperty = portfolioProperties.find((p) => p.id === persona.propertyId);
  useTenants(rentalProperty ?? portfolioProperties[0]);
  const me = personaTenant(persona);
  const first = firstName(persona.name);
  const rental = rentalLabel(persona);
  const isSample = persona.tenantId === 'clara';
  // Review change: an emergency the tenant raised this visit comes first (tenant Emergency, C22)
  const emergency = useTenantEmergency();
  // Open requests, then visits, then history (tenantJobs sorts them that way)
  const items: TenantJob[] = [...(emergency ? [emergencyRow(emergency)] : []), ...tenantJobs(persona), ...(isSample ? SAMPLE_HISTORY : [])];
  const shown = filter === 'all' ? items : items.filter((j) => j.kind === filter);
  const count = (f: Filter) => (f === 'all' ? items.length : items.filter((j) => j.kind === f).length);

  /** Jump to a later step of this (tenant) journey, so C13/C18/C85 open in their tenant variants */
  const goInJourney = (code: string) => {
    const i = flow.journey.steps.findIndex((s) => s.code === code);
    if (i >= 0) navigate(stepPath(flow.journey.slug, i + 1));
    else flow.go(code);
  };
  const openJob = () => goInJourney('C18');
  // The emergency row opens Emergency (its status); other rows open the job tracker
  const open = (j: TenantJob) => (j.id === 'emergency' ? navigate(utilityPaths.emergency) : openJob());
  const allJobs = () => navigate(tenantPaths.jobs);
  const report = () => goInJourney('C13');
  /** The sample history rows are records only; jobs open their status page */
  const opens = (j: TenantJob) => !j.id.startsWith('history-');

  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const access = (
    <>
      <DetailRow label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={() => goInJourney('C85')} />
      {/* Review change: no Next visit row (visits are on the Requests and visits card) */}
      <DetailRow label="Entry when out" value={me?.entry ?? (isSample ? 'Allowed · lockbox' : 'Ask me first')} actionLabel="Edit" onAction={() => goInJourney('C85')} />
    </>
  );
  const historyNote =
    filter === 'all' || filter === 'closed' ? (
      <p className="hc-small hc-muted">History shows prior maintenance only. Earlier tenants’ requests are never shown (#189).</p>
    ) : null;

  /** Counts on web; the phone leaves them off so the four chips fit on one row */
  const chips = (counts: boolean) => (
    <div className="hc-c84-chips" role="radiogroup" aria-label="Show">
      {FILTERS.map((f) => (
        <button
          key={f.key}
          type="button"
          role="radio"
          aria-checked={filter === f.key}
          className={['hc-c84-chip', filter === f.key && 'hc-c84-chip--selected'].filter(Boolean).join(' ')}
          onClick={() => setFilter(f.key)}
        >
          {f.label}
          {counts && <span className="hc-c84-chip__count">{count(f.key)}</span>}
        </button>
      ))}
    </div>
  );

  const table = shown.length ? (
    <div className="hc-c84-table" role="table" aria-label="Requests and visits">
      <div className="hc-c84-table__row hc-c84-table__row--head" role="row">
        <span role="columnheader">{FIRST_COLUMN[filter]}</span>
        <span role="columnheader">Status</span>
        <span role="columnheader">{filter === 'closed' ? 'When' : 'Next step'}</span>
      </div>
      {shown.map((r) => (
        <div
          key={r.id}
          className={['hc-c84-table__row', opens(r) && 'hc-c84-table__row--link'].filter(Boolean).join(' ')}
          role="row"
          tabIndex={opens(r) ? 0 : undefined}
          onClick={opens(r) ? () => open(r) : undefined}
          onKeyDown={opens(r) ? (e) => e.key === 'Enter' && open(r) : undefined}
        >
          <span role="cell" className="hc-medium-semibold">
            {r.title}
          </span>
          <span role="cell">
            <StatusPill label={r.status} tone={r.tone} />
          </span>
          <span role="cell">{r.next}</span>
        </div>
      ))}
    </div>
  ) : (
    <p className="hc-medium hc-muted">{EMPTY[filter]}</p>
  );

  if (device === 'mobile') {
    const icon = (j: TenantJob) => (j.kind === 'closed' ? 'check' : 'schedule');
    return (
      <MobileShell
        role="tenant"
        tab="home"
        header={
          <HomeHeader
            address={rental}
            emergencyTo={utilityPaths.emergency}
            notificationsTo={utilityPaths.notifications}
            // Review change: Choose an account when you have more than one account (joined by invite)
            onSwitchHome={() => navigate(hasOthers ? '/accounts' : utilityPaths.homeSwitcher)}
          />
        }
      >
        <Button size="large" fullWidth onClick={report}>
          Report an issue
        </Button>
        <div className="hc-c84-section-head">
          <h2 className="hc-large-bold">Requests and visits</h2>
          <button type="button" className="hc-c84-link" onClick={allJobs}>
            All
          </button>
        </div>
        {chips(false)}
        <div>
          {shown.length ? (
            shown.map((r) =>
              opens(r) ? (
                <button key={r.id} type="button" className="hc-c84-row" onClick={() => open(r)}>
                  <ListRow title={r.title} description={`${r.status} · ${r.next}`} icon={icon(r)} />
                </button>
              ) : (
                <ListRow key={r.id} title={r.title} description={r.next} icon={icon(r)} />
              ),
            )
          ) : (
            <p className="hc-medium hc-muted">{EMPTY[filter]}</p>
          )}
        </div>
        {historyNote}
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-c08-web">
        <header className="hc-c08-web__head hc-c84-web__head">
          <div className="hc-c84-web__title">
            {/* Review change: Managed by sits above the greeting */}
            <p className="hc-small hc-muted hc-c84-web__managed">Managed by {company}</p>
            {/* Review change: the Tenant label (HC/Status Pill) sits next to the name */}
            <div className="hc-c84-web__hello">
              <h1 className="hc-h2">Good morning, {first}</h1>
              <StatusPill label="Tenant" tone="info" />
            </div>
            {/* Review change: the address as a mailing address (street and unit, City, AZ ZIP) */}
            <address className="hc-small hc-muted hc-c84-web__address">
              {/* Review change: a house icon before the address */}
              <Icon name="home" size={16} />
              {/* Review change: one line, e.g. 1418 E Roosevelt St, Unit A, Phoenix, AZ 85006 */}
              <span>
                {rental}, {cityLine({ ...persona, zip: persona.zip ?? rentalProperty?.zip })}
              </span>
            </address>
          </div>
        </header>
        {/* Review change: one Requests and visits card (filter chips: All, Requests, Visits, History), then one Rental
            info and access card. No agent note under it (Your costs says the landlord pays) */}
        <div className="hc-c84-web__stack">
          {/* Review change: no Report an issue / Ask the agent buttons on the web Home (the side nav has Agent; Report an
              issue stays on the phone) */}
          <section className="hc-c08-card hc-c84-card--gap">
            <div className="hc-c08-section-head">
              <h2 className="hc-large-bold">Requests and visits</h2>
              <button className="hc-c08-link" onClick={allJobs}>
                All jobs
              </button>
            </div>
            {chips(true)}
            {table}
            {historyNote}
          </section>
          {/* Review change: Your rental and Access are one card: the rental on the left, when pros can come on the right */}
          <section className="hc-c08-card hc-c84-card--gap">
            <h2 className="hc-large-bold">Rental info and access</h2>
            <div className="hc-c84-web__row">
              <div>
                <DetailRow label="Landlord" value={company} />
                <DetailRow label="Move-in" value={me && /^[A-Z][a-z]{2} \d/.test(me.since) ? me.since : persona.moveIn ?? 'Not set yet'} />
                <DetailRow label="Your costs" value="None. Your landlord pays for repairs." />
              </div>
              <div>{access}</div>
            </div>
          </section>
        </div>
      </div>
    </WebShell>
  );
}
