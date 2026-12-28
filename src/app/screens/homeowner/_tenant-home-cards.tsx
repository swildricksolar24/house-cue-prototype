import { useNavigate } from 'react-router-dom';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { portfolioProperties } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { stepPath } from '../../prototype/journeys';
import { useCompanyName, useTenants } from '../../prototype/portfolio';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { messageLandlord } from '../../messages/viewer';
import { personaTenant } from './_tenant-jobs';
import { TenantJobsList, useNoJobsYet } from './_tenant-jobs-list';
import { Card } from '../../../components/Card/Card';
import './C08-home-dashboard.css';
import './C84-tenant-home.css';

/**
 * Review change: the tenant Home's two cards (C84), shared with the homeowner Home (C08) so both show the same data and
 * the same UI: Requests and visits (the Jobs page's list: Upcoming and Active, no New request or status-only note, the
 * When under each job's name, an icon for each job on the left) and
 * Rental info and access (the rental on the left, when pros can come on the right). The data is the current tenant's
 * (prototype/tenantInvite.ts), or the sample tenant Clara Clayton.
 */
export function RequestsVisitsCard({ device, owner = false }: { device: 'mobile' | 'web'; owner?: boolean }) {
  // Review change: `owner` (homeowner Home, C08) words the statuses for someone with no landlord
  // Review change: a new homeowner or tenant with nothing yet gets a line saying so, not an empty table
  const nothingYet = useNoJobsYet(owner);
  // Review change: on the tenant Home the card is called Jobs (the homeowner Home keeps Requests and visits)
  const title = owner ? 'Projects and Visits' : 'Projects';
  const list = nothingYet ? (
    <p className="hc-medium hc-muted">
      {owner ? 'No projects or visits yet. When you choose a vendor from a quote, the work shows up here.' : 'There are currently no projects. Issues you report show up here.'}
    </p>
  ) : (
    <TenantJobsList owner={owner} device={device} from="home" newRequest={false} showNote={false} groups={['upcoming', 'active']} whenInJob jobIcons />
  );
  if (device === 'mobile') {
    return (
      <>
        {/* Review change: no All jobs link (Jobs is in the tab bar) */}
        <h2 className="hc-large-bold">{title}</h2>
        {list}
      </>
    );
  }
  return (
    <Card className="hc-c84-card--gap" padding="large" gap={1}>
      {/* Review change: no All jobs link (Jobs is in the side menu) */}
      <h2 className="hc-large-bold">{title}</h2>
      {list}
    </Card>
  );
}

/** Jump to a step of the current journey when it has it (so C85 opens in the tenant journey), else open the screen */
export function useGoInJourney() {
  const flow = useFlow();
  const navigate = useNavigate();
  return (code: string) => {
    const i = flow.journey.steps.findIndex((s) => s.code === code);
    if (i >= 0) navigate(stepPath(flow.journey.slug, i + 1));
    else flow.go(code);
  };
}

/** The tenant's access details: usual times and entry when out (both open Access & entry, C85) */
export function useTenantAccess() {
  const { persona } = useTenantInvite();
  // Re-render when the landlord side changes the tenant (access windows, move-in)
  const rentalProperty = portfolioProperties.find((p) => p.id === persona.propertyId);
  useTenants(rentalProperty ?? portfolioProperties[0]);
  const me = personaTenant(persona);
  const goInJourney = useGoInJourney();
  const isSample = persona.tenantId === 'clara';
  const windows = me?.windows && me.windows !== 'Not set yet' ? me.windows : 'Not set yet';
  const access = (
    <>
      <DetailRow icon={<Icon name="clock" size={20} />} label="Usual times" value={windows} actionLabel={windows === 'Not set yet' ? 'Set' : 'Edit'} onAction={() => goInJourney('C85')} />
      {/* Review change: no Next visit row (visits are on the Requests and visits card) */}
      <DetailRow icon={<Icon name="lock" size={20} />} label="Entry when out" value={me?.entry ?? (isSample ? 'Allowed · lockbox' : 'Ask me first')} actionLabel="Edit" onAction={() => goInJourney('C85')} />
    </>
  );
  return { persona, rentalProperty, me, access };
}

export function RentalAccessCard() {
  const company = useCompanyName();
  const { persona, me, access } = useTenantAccess();
  return (
    // Review change: Your rental and Access are one card: the rental on the left, when pros can come on the right
    <Card className="hc-c84-card--gap" padding="large" gap={1}>
      <h2 className="hc-large-bold">Rental info and access</h2>
      <div className="hc-c84-web__row">
        <div>
          {/* Review change: each row has an icon */}
          <DetailRow icon={<Icon name="account" size={20} />} label="Landlord" value={company} actionLabel="Message" onAction={() => messageLandlord(persona)} />
          <DetailRow icon={<Icon name="calendar" size={20} />} label="Move-in" value={me && /^[A-Z][a-z]{2} \d/.test(me.since) ? me.since : persona.moveIn ?? 'Not set yet'} />
          <DetailRow icon={<Icon name="dollar-sign" size={20} />} label="Your costs" value="None. Your landlord pays for repairs." />
        </div>
        <div>{access}</div>
      </div>
    </Card>
  );
}
