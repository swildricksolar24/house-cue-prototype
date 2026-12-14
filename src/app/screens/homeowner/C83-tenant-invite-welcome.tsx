import { AgentCard } from '../../../components/AgentCard/AgentCard';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import './C83-tenant-invite-welcome.css';
import { useCompanyName } from '../../prototype/portfolio';
import { firstName, rentalLabel, useTenantInvite } from '../../prototype/tenantInvite';
import { Card } from '../../../components/Card/Card';

/** C83 Tenant invite accept and welcome — Figma mobile 272:33818, web 272:34637 (J1 Tenant step 1). The web frame has no side nav or top bar. */
export default function TenantInviteWelcome(_: ScreenProps) {
  const company = useCompanyName();
  // Review change: the tenant who accepted the landlord's invite (Clara Clayton, Unit A, until someone has)
  const { persona } = useTenantInvite();
  const first = firstName(persona.name);
  const rental = rentalLabel(persona);
  const { device } = usePrototype();
  const flow = useFlow();
  // Leaving the invite: back to the public landing page (C39, which now includes the C01 welcome)
  const notMine = () => flow.go('C39');

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Welcome', showBack: false }}
        bottom={<BottomActions primaryLabel="Accept and continue" onPrimary={flow.goNext} secondaryLabel="This isn’t my home" onSecondary={notMine} />}
      >
        <AgentCard>Hi {first}. {company} invited you to HouseCue for {rental}, {persona.city}.</AgentCard>
        <h2 className="hc-large-bold">What you can do here</h2>
        <div>
          <ListRow title="Report an issue" description="Photos, video or voice. I send it to your landlord." />
          <ListRow title="Set access times" description="When a pro can visit, and if they may enter when you’re out" />
          <ListRow title="Track repairs" description="Status and visit times, in one place" />
        </div>
        <p className="hc-medium hc-muted">Your landlord approves and pays for repairs. You never pay in HouseCue.</p>
      </MobileShell>
    );
  }

  return (
    <div className="hc-c83-web">
      <header className="hc-c83-web__head">
        <div className="hc-c83-web__title">
          <h1 className="hc-h2">Welcome to HouseCue</h1>
          <p className="hc-medium hc-muted">
            Invited by {company} · {rental}, {persona.city} · works in your browser, no app needed
          </p>
        </div>
      </header>
      <div className="hc-c83-web__cols hc-web__cols">
        <div className="hc-c83-web__col hc-c83-web__col--left">
          <AgentCard>Hi {first}. {company} invited you to HouseCue for {rental}. It takes about a minute.</AgentCard>
          {/* Review change: What you can do as three boxes across, each with an icon (was one card with a list) */}
          <section className="hc-c83-can" aria-labelledby="hc-c83-can-title">
            <h2 id="hc-c83-can-title" className="hc-large-bold">What you can do</h2>
            <ul className="hc-c83-can__grid">
              <li>
                <Card className="hc-c83-can__box">
                  <span className="hc-c83-can__icon" aria-hidden>
                    <Icon name="caution" size={24} />
                  </span>
                  <h3 className="hc-medium-semibold">Report an issue</h3>
                  <p className="hc-small hc-muted">Photos, video or voice. The agent triages it and sends it to your landlord.</p>
                </Card>
              </li>
              <li>
                <Card className="hc-c83-can__box">
                  <span className="hc-c83-can__icon" aria-hidden>
                    <Icon name="clock" size={24} />
                  </span>
                  <h3 className="hc-medium-semibold">Set access times</h3>
                  <p className="hc-small hc-muted">When a pro can visit, and whether they may enter when you’re out</p>
                </Card>
              </li>
              <li>
                <Card className="hc-c83-can__box">
                  <span className="hc-c83-can__icon" aria-hidden>
                    <Icon name="service" size={24} />
                  </span>
                  <h3 className="hc-medium-semibold">Track repairs</h3>
                  <p className="hc-small hc-muted">Status, vendor and visit times</p>
                </Card>
              </li>
            </ul>
          </section>
        </div>
        <div className="hc-c83-web__col hc-c83-web__col--right">
          <Card>
            <h2 className="hc-large-bold">Your tenancy</h2>
            <DetailRow label="Property" value={rental} />
            <DetailRow label="Landlord" value={company} />
            <DetailRow label="Move-in" value={persona.moveIn ?? 'Not set yet'} />
            <DetailRow label="Your costs" value="None. Your landlord pays for repairs." />
          </Card>
          <Card>
            <h2 className="hc-large-bold">Three quick steps</h2>
            <p className="hc-medium hc-muted">You’re signed in. Next: agree to the tenant terms, then set when pros can visit.</p>
            <ol className="hc-c83-steps">
              {/* Review change: step names match the tenant stepper (TENANT_STEPS): were Sign in and Tenant consents */}
              <TimelineStep state="done" title="Account" meta="Passwordless, full account (#183)" />
              <TimelineStep state="current" title="Agreements" meta="Terms, vendor contact for access, entry notices" />
              <TimelineStep state="upcoming" title="Access times" meta="Optional, asked again at first visit" />
            </ol>
          </Card>
        </div>
      </div>
      {/* Review change: the two buttons sit at the bottom of the page, under Three quick steps (were beside the title) */}
      <footer className="hc-c83-web__actions">
        <Button variant="secondary" onClick={notMine}>
          This isn’t my home
        </Button>
        <Button onClick={flow.goNext}>Accept and continue</Button>
      </footer>
    </div>
  );
}
