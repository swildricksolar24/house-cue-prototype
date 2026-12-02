import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { HomeHeader } from '../../../components/HomeHeader/HomeHeader';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useAccounts } from '../../prototype/accounts';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { stepPath } from '../../prototype/journeys';
import { useCompanyName, useTenants } from '../../prototype/portfolio';
import { cityLine, firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { portfolioProperties } from '../../data/sample';
import { MobileShell } from '../../shells/MobileShell';
import { utilityPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { personaTenant } from './_tenant-jobs';
import { TenantJobsList } from './_tenant-jobs-list';
import './C08-home-dashboard.css';
import './C84-tenant-home.css';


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
  // Re-render when the landlord side changes the tenant (access windows, move-in)
  const rentalProperty = portfolioProperties.find((p) => p.id === persona.propertyId);
  useTenants(rentalProperty ?? portfolioProperties[0]);
  const me = personaTenant(persona);
  const first = firstName(persona.name);
  const rental = rentalLabel(persona);
  const isSample = persona.tenantId === 'clara';
  /** Jump to a later step of this (tenant) journey, so C13/C18/C85 open in their tenant variants */
  const goInJourney = (code: string) => {
    const i = flow.journey.steps.findIndex((s) => s.code === code);
    if (i >= 0) navigate(stepPath(flow.journey.slug, i + 1));
    else flow.go(code);
  };
  const report = () => goInJourney('C13');
  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const access = (
    <>
      <DetailRow label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={() => goInJourney('C85')} />
      {/* Review change: no Next visit row (visits are on the Requests and visits card) */}
      <DetailRow label="Entry when out" value={me?.entry ?? (isSample ? 'Allowed · lockbox' : 'Ask me first')} actionLabel="Edit" onAction={() => goInJourney('C85')} />
    </>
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
        {/* Review change: no All jobs link (Jobs is in the tab bar) */}
        <h2 className="hc-large-bold">Requests and visits</h2>
        {/* Review change: the same list as the Jobs page (_tenant-jobs-list.tsx) */}
        <TenantJobsList device="mobile" from="home" showNote={false} groups={['upcoming', 'active']} />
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
        {/* Review change: the Requests and visits card (the Jobs page's list), then one Rental info and access card */}
        <div className="hc-c84-web__stack">
          {/* Review change: no Report an issue / Ask the agent buttons on the web Home (the side nav has Agent; Report an
              issue stays on the phone) */}
          <section className="hc-c08-card hc-c84-card--gap">
            {/* Review change: no All jobs link (Jobs is in the side menu) */}
            <h2 className="hc-large-bold">Requests and visits</h2>
            {/* Review change: the same list as the Jobs page (_tenant-jobs-list.tsx): All / Upcoming / Active / Past,
                one job per status, Job · Vendor · When · Status, New request */}
            {/* Review change: no New request or status-only note in the Home card; current jobs only (past jobs are on the
                Jobs page) */}
            <TenantJobsList device="web" from="home" newRequest={false} showNote={false} groups={['upcoming', 'active']} />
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
