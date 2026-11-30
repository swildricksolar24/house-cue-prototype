import { useNavigate } from 'react-router-dom';
import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { HomeHeader } from '../../../components/HomeHeader/HomeHeader';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useAccounts } from '../../prototype/accounts';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { stepPath } from '../../prototype/journeys';
import { useCompanyName, useTenants } from '../../prototype/portfolio';
import { firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { portfolioProperties } from '../../data/sample';
import { MobileShell } from '../../shells/MobileShell';
import { utilityPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { personaTenant, tenantJobs, type TenantJob } from './_tenant-jobs';
import './C08-home-dashboard.css';
import './C84-tenant-home.css';

/** Prior maintenance the sample tenant (Clara, Unit A) can see; a tenant who just joined sees the closed jobs instead */
const SAMPLE_HISTORY = [
  { title: 'Water heater flushed', meta: 'Jun 2026 · Copperwick Pipe Co.' },
  { title: 'HVAC filter replaced', meta: 'Apr 2026 · Bluequail Air Service' },
];

/**
 * C84 Tenant home — Figma mobile 272:34071, web 272:34961 (J1 Tenant step 3).
 * Review change: built on the homeowner Home dashboard (C08, B2) in tenant mode: a greeting with the tenant's name, Ask
 * the agent, Your requests and Visits from the landlord's jobs on this unit (status only, no costs), Access and the
 * home's history. It shows the tenant who accepted the landlord's invite this visit (prototype/tenantInvite.ts), or the
 * sample tenant Clara Clayton (1418 E Roosevelt St, Unit A).
 */
export default function TenantHome(_: ScreenProps) {
  const company = useCompanyName();
  const { device } = usePrototype();
  const flow = useFlow();
  const navigate = useNavigate();
  const { hasOthers } = useAccounts();
  const { persona } = useTenantInvite();
  // Re-render when the landlord side changes the tenant (access windows, move-in)
  useTenants(portfolioProperties.find((p) => p.id === persona.propertyId) ?? portfolioProperties[0]);
  const me = personaTenant(persona);
  const first = firstName(persona.name);
  const rental = rentalLabel(persona);
  const jobs = tenantJobs(persona);
  const requests = jobs.filter((j) => j.kind !== 'visit');
  const visits = jobs.filter((j) => j.kind === 'visit');
  const isSample = persona.tenantId === 'clara';
  const history = isSample
    ? SAMPLE_HISTORY
    : jobs.filter((j) => j.kind === 'closed').map((j) => ({ title: j.title, meta: j.status === 'Done' ? j.next : j.status }));

  /** Jump to a later step of this (tenant) journey, so C13/C18/C85 open in their tenant variants */
  const goInJourney = (code: string) => {
    const i = flow.journey.steps.findIndex((s) => s.code === code);
    if (i >= 0) navigate(stepPath(flow.journey.slug, i + 1));
    else flow.go(code);
  };
  const openRequest = () => goInJourney('C18');
  const report = () => goInJourney('C13');
  const ask = () => flow.go('C09');

  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const access = (
    <>
      <DetailRow label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={() => goInJourney('C85')} />
      <DetailRow label="Entry when out" value={isSample ? 'Allowed · lockbox' : 'Ask me first'} actionLabel="Edit" onAction={() => goInJourney('C85')} />
      {visits[0] && <DetailRow label="Next visit" value={`${visits[0].title} · ${visits[0].next}`} />}
    </>
  );
  const historyList = history.length ? (
    history.map((h) => <ListRow key={h.title} title={h.title} description={h.meta} />)
  ) : (
    <p className="hc-medium hc-muted">No earlier maintenance shared yet.</p>
  );
  const historyNote = <p className="hc-small hc-muted">Prior maintenance only. Earlier tenants’ requests are never shown (#189).</p>;

  const table = (label: string, list: TenantJob[], empty: string) =>
    list.length ? (
      <div className="hc-c84-table" role="table" aria-label={label}>
        <div className="hc-c84-table__row hc-c84-table__row--head" role="row">
          <span role="columnheader">{label === 'Visits' ? 'Visit' : 'Request'}</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Next step</span>
        </div>
        {list.map((r) => (
          <div
            key={r.id}
            className="hc-c84-table__row hc-c84-table__row--link"
            role="row"
            tabIndex={0}
            onClick={openRequest}
            onKeyDown={(e) => e.key === 'Enter' && openRequest()}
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
      <p className="hc-medium hc-muted">{empty}</p>
    );

  if (device === 'mobile') {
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
          <h2 className="hc-large-bold">Your requests</h2>
          <button type="button" className="hc-c84-link" onClick={openRequest}>
            All
          </button>
        </div>
        <div>
          {requests.length ? (
            requests.map((r) => (
              <button key={r.id} type="button" className="hc-c84-row" onClick={openRequest}>
                <ListRow title={r.title} description={`${r.status} · ${r.next}`} icon={r.kind === 'closed' ? 'check' : 'schedule'} />
              </button>
            ))
          ) : (
            <p className="hc-medium hc-muted">Nothing reported yet.</p>
          )}
        </div>
        {visits.length > 0 && (
          <>
            <h2 className="hc-large-bold">Visits</h2>
            <div>
              {visits.map((v) => (
                <ListRow key={v.id} title={v.title} description={`${v.status} · ${v.next}`} icon="schedule" />
              ))}
            </div>
          </>
        )}
        <h2 className="hc-large-bold">Home history</h2>
        <div>{historyList}</div>
        {historyNote}
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-c08-web">
        <header className="hc-c08-web__head">
          <div>
            <h1 className="hc-h2">Good morning, {first}</h1>
            <p className="hc-medium hc-muted">
              Tenant · {rental}, {persona.city} · managed by {company}
            </p>
          </div>
          <Button variant="secondary" onClick={report}>
            Report an issue
          </Button>
          <Button onClick={ask}>Ask the agent</Button>
        </header>
        {/* Review change (Figma 5. Tenant, T5): requests, visits and the agent note full width, then Access, Your rental
            and Home history in a row underneath */}
        <div className="hc-c84-web__stack">
          <div className="hc-c08-web__main">
            <section className="hc-c08-card hc-c84-card--gap">
              <div className="hc-c08-section-head">
                <h2 className="hc-large-bold">Your requests</h2>
                <button className="hc-c08-link" onClick={openRequest}>
                  All requests
                </button>
              </div>
              {table('Your requests', requests, 'Nothing reported yet. Report an issue and the agent sends it to your landlord.')}
            </section>
            <section className="hc-c08-card hc-c84-card--gap">
              <div className="hc-c08-section-head">
                <h2 className="hc-large-bold">Visits</h2>
              </div>
              {table('Visits', visits, 'No visits planned. You’ll get an entry notice before anyone comes.')}
            </section>
            <AgentCard>Your landlord shows job status only, so costs aren’t listed here. Ask them directly if you need a figure.</AgentCard>
          </div>
          <div className="hc-c84-web__row">
            <section className="hc-c08-card hc-c84-card--gap">
              <h2 className="hc-large-bold">Access</h2>
              {access}
            </section>
            <section className="hc-c08-card hc-c84-card--gap">
              <h2 className="hc-large-bold">Your rental</h2>
              <DetailRow label="Landlord" value={company} />
              <DetailRow label="Move-in" value={me && /^[A-Z][a-z]{2} \d/.test(me.since) ? me.since : persona.moveIn ?? 'Not set yet'} />
              <DetailRow label="Your costs" value="None. Your landlord pays for repairs." />
            </section>
            <section className="hc-c08-card hc-c84-card--gap">
              <h2 className="hc-large-bold">Home history</h2>
              {historyList}
              {historyNote}
            </section>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
