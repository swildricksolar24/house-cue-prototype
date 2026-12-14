import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { HomeHeader } from '../../../components/HomeHeader/HomeHeader';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useAccounts } from '../../prototype/accounts';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useCompanyName } from '../../prototype/portfolio';
import { cityLine, firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { MobileShell } from '../../shells/MobileShell';
import { utilityPaths } from '../../shells/navPaths';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { RentalAccessCard, RequestsVisitsCard, useGoInJourney, useTenantAccess } from './_tenant-home-cards';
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
  const navigate = useNavigate();
  const { hasOthers } = useAccounts();
  const { persona } = useTenantInvite();
  // The tenant's rental (re-renders when the landlord side changes the tenant)
  const { rentalProperty } = useTenantAccess();
  const first = firstName(persona.name);
  const rental = rentalLabel(persona);
  /** Jump to a later step of this (tenant) journey, so C13/C18/C85 open in their tenant variants */
  const goInJourney = useGoInJourney();
  const report = () => goInJourney('C13');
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
            // Review change: Choose an account when you have more than one account (joined by invite). With only this
            // rental (a new tenant) the address shows without a switcher; it opened Your homes, which lists the demo
            // homeowner's homes
            switchable={hasOthers}
            onSwitchHome={() => navigate('/accounts')}
          />
        }
      >
        <Button size="large" fullWidth onClick={report}>
          Report an issue
        </Button>
        {/* Review change: the same list as the Jobs page (_tenant-jobs-list.tsx); shared with the homeowner Home */}
        <RequestsVisitsCard device="mobile" />
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav="home">
      <div className="hc-web">
        <header className="hc-c08-web__head hc-c84-web__head">
          <div className="hc-c08-web__title">
            {/* Review change: Managed by sits above the greeting */}
            <p className="hc-small hc-muted hc-c08-web__small">Managed by {company}</p>
            {/* Review change: the Tenant label (HC/Status Pill) sits next to the name */}
            <div className="hc-c08-web__hello">
              <h1 className="hc-h2">Good morning, {first}</h1>
              <StatusPill label="Tenant" tone="info" />
            </div>
            {/* Review change: the address as a mailing address (street and unit, City, AZ ZIP) */}
            <address className="hc-small hc-muted hc-c08-web__subline">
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
          {/* Review change: both cards are shared with the homeowner Home (_tenant-home-cards.tsx) */}
          <RequestsVisitsCard device="web" />
          <RentalAccessCard />
        </div>
      </div>
    </WebShell>
  );
}
