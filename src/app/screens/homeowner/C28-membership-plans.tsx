import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useFlow } from '../../prototype/flow';
import { stepPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { getNewHome, NEW_HOME_ADDRESS, useNewUser } from '../../prototype/newUser';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { PublicCard, PublicPage } from './_public-page';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import './C28-membership-plans.css';

type Billing = 'monthly' | 'annual';
type PortfolioChoice = 'free' | 'member' | 'portfolio';

const BILLING: { id: Billing; label: string }[] = [
  { id: 'monthly', label: 'Monthly · $4.99' },
  { id: 'annual', label: 'Annual · $49 · save 18%' },
];

const MOBILE_FEATURES = [
  '✓ 240 AI credits a year, roll over up to 300',
  '✓ Credit packs from $2.99 · emergencies free',
  '✓ Warranty claims filed for you',
  '✓ Household and caregiver access',
  '✓ Annual: save $49 a year or get it back',
];

const WEB_FEATURES = [
  '✓ 240 AI credits a year (20 a month); unused credits roll over up to 300',
  '✓ Buy credit packs: 10, 40 or 120 for $2.99, $9.99 or $24.99 · emergencies always free',
  '○ Coming soon: fair-price, permit and rebate checks on quotes',
  '✓ Warranty claims filed for you',
  '✓ Household and caregiver access',
  '✓ Annual: savings guarantee, save $49 a year or get it back',
];

const FREE_FEATURES = [
  '✓ Home record, maintenance plan and agent chat',
  '✓ 10 items per home',
  '✓ 20 credits a month',
  '✓ Emergency help in Phoenix and Tucson',
];

const BANNER_BODY =
  'Join to keep getting quotes for 5530 E Saguaro Dr. Members get 240 credits a year and can buy credit packs. Emergencies are always free.';

/**
 * C28 Membership plans — Figma mobile 218:19286, web 218:20393 (J1 Membership & credits step 1).
 * Branch "Second rental → Portfolio plan" (mobile 269:24003, web 269:24267) renders with ?state=portfolio.
 *
 * Review change: the signed-out top bar's "Membership" opens this page with ?visitor=1, on the shared layout of the four
 * top-bar pages (Back, title, lede, stacked cards, footer): no account details (no home address, no credits banner),
 * and the plan buttons start sign-up (C02).
 */
export default function MembershipPlans(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [billing, setBilling] = useState<Billing>('monthly');
  const [choice, setChoice] = useState<PortfolioChoice>('portfolio');
  // Review change: the new homeowner sees their own home (the address from Your home, C04) and a banner about the free
  // plan; was the demo homeowner's 5530 E Saguaro Dr and "You’ve used this month’s free credits" (they've used none)
  const fresh = useNewUser() === 'homeowner';
  const newHome = getNewHome();
  const freshStreet = newHome?.address ?? NEW_HOME_ADDRESS.split(',')[0];
  const freshPlace = newHome ? `${newHome.address}, ${newHome.city}` : NEW_HOME_ADDRESS.split(',').slice(0, 2).join(',');

  if (params.get('state') === 'portfolio') {
    return <PortfolioPlan device={device} choice={choice} setChoice={setChoice} onSwitch={flow.goNext} />;
  }

  const ctaLabel = `Continue with ${billing === 'monthly' ? 'Monthly · $4.99' : 'Annual · $49'}`;

  const chips = (stack = false) => (
    <ChipGroup className={stack ? 'hc-c28-chips--stack' : undefined} role="radiogroup" aria-label="Billing period">
      {BILLING.map((b) => (
        <Chip key={b.id} role="radio" aria-checked={billing === b.id} selected={billing === b.id} onClick={() => setBilling(b.id)}>
          {b.label}
        </Chip>
      ))}
    </ChipGroup>
  );

  const memberHead = (
    <>
      <div className="hc-c28-card__head">
        <h2 className="hc-large-bold">Member</h2>
        <StatusPill label="Best value" tone="success" />
      </div>
      <p className="hc-h3">$4.99 a month</p>
      <p className="hc-small hc-muted">per home · or $49 a year and save 18%</p>
    </>
  );

  const banner = fresh ? (
    <Banner title="You’re on the free plan">
      Join to get more quotes for {freshStreet}. Members get 240 credits a year and can buy credit packs. Emergencies are always free.
    </Banner>
  ) : (
    <Banner title="You’ve used this month’s free credits">{BANNER_BODY}</Banner>
  );

  if (params.get('visitor') === '1') {
    // Review change: Get started opens Splash and welcome (C01) first, like the top bar's Get started (was Sign up, C02)
    const signUp = () => flow.go('C01');
    return (
      <PublicPage title="Membership" lede="Membership is per home. Start free and upgrade any time.">
        {/* Review change: Free and Member side by side in one row (equal heights, buttons lined up at the bottom);
            they stack again at phone width */}
        <div className="hc-c28-plans">
        <PublicCard>
          <h2 className="hc-large-bold">Free</h2>
          <p className="hc-h3">$0</p>
          <p className="hc-small hc-muted">Always free</p>
          {FREE_FEATURES.map((f) => (
            <p key={f} className="hc-small">
              {f}
            </p>
          ))}
          <Button variant="secondary" fullWidth onClick={signUp}>
            Get started free
          </Button>
        </PublicCard>
        <PublicCard featured>
          {memberHead}
          {WEB_FEATURES.map((f) => (
            <p key={f} className="hc-small">
              {f}
            </p>
          ))}
          {chips()}
          <Button fullWidth onClick={signUp}>
            Get started with {billing === 'monthly' ? 'Monthly · $4.99' : 'Annual · $49'}
          </Button>
        </PublicCard>
        </div>
        {/* Review change: landlords' way in from the signed-out Membership page (starts the landlord sign-up) */}
        {/* Review change: the landlord card is laid out as a band instead of a plain text card: house icon, title and
            pitch on the left, the Portfolio plan price in its own panel with the button on the right. Stacks at phone
            width. */}
        <Card className="hc-public-card hc-c28-rentals" padding="large" gap={3} aria-labelledby="hc-c28-rentals-title">
          <span className="hc-c28-rentals__icon" aria-hidden>
            <Icon name="home" size={24} />
          </span>
          {/* Typography: link-coloured eyebrow, H4 title, 16px pitch; the panel reads label, H3 price with a muted
              unit, then the per-door terms in small type */}
          <div className="hc-c28-rentals__text">
            <p className="hc-medium-semibold hc-c28-rentals__eyebrow">For landlords</p>
            <h2 id="hc-c28-rentals-title" className="hc-h4">
              Own rental properties?
            </h2>
            <p className="hc-large hc-muted">Add one or several; tenants report issues to you.</p>
          </div>
          <div className="hc-c28-rentals__plan">
            <p className="hc-medium-semibold">Portfolio plan</p>
            <p className="hc-c28-rentals__price">
              <span className="hc-h3">$9.99</span>
              <span className="hc-medium hc-muted">a month</span>
            </p>
            <p className="hc-small hc-muted">+ $2 per door · for 2 or more rentals</p>
            <Button variant="secondary" fullWidth onClick={() => navigate(stepPath('landlord-portfolio', 2))}>
              Start as a landlord
            </Button>
          </div>
        </Card>
        <PublicCard>
          <h2 className="hc-large-bold">How you pay</h2>
          <p className="hc-small hc-muted">
            On the web you pay by card. In the app you can use Apple or Google, or open web checkout. Membership starts right away.
          </p>
          <p className="hc-small hc-muted">Cancel anytime in a few taps. You keep member features until the end of the period.</p>
        </PublicCard>
      </PublicPage>
    );
  }

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Membership' }}
        bottom={<BottomActions primaryLabel={ctaLabel} onPrimary={flow.goNext} secondaryLabel="Pay on the web instead" onSecondary={flow.goNext} />}
      >
        <div className="hc-c28-options">
          {banner}
          {chips()}
          <Card className="hc-c28-card hc-c28-card--featured">
            {memberHead}
            {MOBILE_FEATURES.map((f) => (
              <p key={f} className="hc-small">
                {f}
              </p>
            ))}
          </Card>
          <Card className="hc-c28-card">
            <h2 className="hc-large-bold">Free</h2>
            <p className="hc-h3">$0</p>
            <p className="hc-small hc-muted">20 credits a month · 10 items per home</p>
          </Card>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-web">
        <WebHead place={fresh ? freshPlace : undefined} />
        {banner}
        <div className="hc-c28-web__cols hc-web__cols">
          <Card className="hc-c28-card">
            <h2 className="hc-large-bold">Free</h2>
            <p className="hc-h3">$0</p>
            <p className="hc-small hc-muted">Always free</p>
            {FREE_FEATURES.map((f) => (
              <p key={f} className="hc-small">
                {f}
              </p>
            ))}
          </Card>
          <Card className="hc-c28-card hc-c28-card--featured">
            {memberHead}
            {WEB_FEATURES.map((f) => (
              <p key={f} className="hc-small">
                {f}
              </p>
            ))}
            {chips(true)}
            <Button fullWidth onClick={flow.goNext}>
              {ctaLabel}
            </Button>
          </Card>
          <Card className="hc-c28-card hc-c28-card--pad-lg hc-c28-web__aside">
            <h2 className="hc-large-bold">How you pay</h2>
            <p className="hc-small hc-muted">
              On the web you pay by card. In the app you can use Apple or Google, or open web checkout. Membership starts right away.
            </p>
            <p className="hc-small hc-muted">Cancel anytime in a few taps. You keep member features until the end of the period.</p>
          </Card>
        </div>
      </div>
    </WebShell>
  );
}

/** place: the new homeowner's one home (no other homes, so no "Your other homes…" line) */
function WebHead({ place }: { place?: string }) {
  return (
    <header className="hc-c28-web__head">
      <h1 className="hc-h2">Membership for {place ?? '5530 E Saguaro Dr, Tucson'}</h1>
      <p className="hc-medium hc-muted">{place ? 'Membership is per home.' : 'Membership is per home. Your other homes keep their own plans.'}</p>
    </header>
  );
}

function PortfolioPlan({
  device,
  choice,
  setChoice,
  onSwitch,
}: {
  device: 'mobile' | 'web';
  choice: PortfolioChoice;
  setChoice: (c: PortfolioChoice) => void;
  onSwitch: () => void;
}) {
  const option = (id: PortfolioChoice, title: string, description: string) => (
    <OptionCard key={id} icon="home" title={title} description={description} selected={choice === id} onClick={() => setChoice(id)} />
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Portfolio plan' }}
        bottom={
          <BottomActions
            primaryLabel="Switch to Portfolio"
            onPrimary={onSwitch}
            secondaryLabel="Keep one rental on membership"
            onSecondary={() => setChoice('member')}
          />
        }
      >
        <div className="hc-c28-options">
          <Banner title="You added a second rental">Two or more rental properties need the Portfolio plan (#185).</Banner>
          <div className="hc-c28-options" role="radiogroup" aria-label="Plan">
            {option('member', 'Member · $4.99 / mo', 'Per home · includes one tenant')}
            {option('portfolio', 'Portfolio · $9.99 / mo + $2 per door', '2 properties, 3 doors = $15.99 / mo')}
          </div>
          <MetricRow label="Covers" value="Repairs and maintenance" />
          <MetricRow label="Agent credits" value="One 240 / yr pool · 300 cap" />
          <MetricRow label="Tenants" value="Never metered" />
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-web">
        <WebHead />
        <div className="hc-c28-web__portfolio">
          <Banner title="You added a second rental">
            Two or more rental properties need the Portfolio plan. One rental can stay on membership with one tenant (#185).
          </Banner>
          <div className="hc-c28-web__portfolio-cols">
            <div className="hc-c28-options" role="radiogroup" aria-label="Plan">
              {option('free', 'Free', 'Up to 10 items per home')}
              {option('member', 'Member · $4.99 / mo', 'Per home · includes one tenant on that home')}
              {option('portfolio', 'Portfolio · $9.99 / mo + $2 per door', 'Required for 2+ rental properties')}
            </div>
            <Card className="hc-c28-card">
              <h2 className="hc-large-bold">Portfolio plan</h2>
              <MetricRow label="Base" value="$9.99 / mo" />
              <MetricRow label="Doors" value="3 × $2.00" />
              <MetricRow label="Monthly total" value="$15.99" />
              <MetricRow label="Covers" value="Repairs and maintenance only" />
              <MetricRow label="Agent credits" value="One 240 / yr pool · 300 cap" />
              <MetricRow label="Tenants" value="Never metered" />
              <Button fullWidth onClick={onSwitch}>
                Switch to Portfolio
              </Button>
            </Card>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
