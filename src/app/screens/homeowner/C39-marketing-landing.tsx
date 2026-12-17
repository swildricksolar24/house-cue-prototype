import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { Logo } from '../../../components/Logo/Logo';
import { useFlow } from '../../prototype/flow';
import { stepPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { GetAppDialog } from './_get-app';
import { MenuButton, SiteMenu } from '../../shells/SiteMenu';
import { WhoUsesDialog } from '../../shells/WhoUsesDialog';
import { HeroImage } from './_hero';
import { HowItWorksCards } from './_how-it-works';
import { NumberedCards, PublicCta, PublicPage, SiteFooter } from './_public-page';
import { Card } from '../../../components/Card/Card';
import './C39-marketing-landing.css';

const LEDE = 'HouseCue keeps your home’s record, plans its upkeep and gets trusted pros booked, always with your OK.';

/** C01 Welcome's three panels, merged into this page's hero (review change: onboarding steps 1 and 2 are one page) */
const welcomePoints: { icon: IconName; title: string; body: string }[] = [
  { icon: 'home', title: 'Know your home', body: 'Systems, documents, invoices and history in one place.' },
  { icon: 'calendar', title: 'Never miss upkeep', body: 'A maintenance plan for your climate and your systems.' },
  { icon: 'service', title: 'Pros, booked for you', body: 'Quotes compared and projects booked, with your approval.' },
];

function WelcomePoints() {
  return (
    <ul className="hc-c39-points">
      {welcomePoints.map((p) => (
        <li key={p.title}>
          <span className="hc-c39-points__icon">
            <Icon name={p.icon} size={24} />
          </span>
          <span>
            <span className="hc-large-bold">{p.title}</span>
            <span className="hc-medium hc-muted">{p.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

type Row = { title: string; description?: string; icon: IconName };

const freeRows: Row[] = [
  { title: 'Home record and maintenance plan', description: 'Works everywhere', icon: 'home' },
  { title: 'Up to 10 items per home', description: 'Appliances and systems', icon: 'devices' },
  { title: 'Quotes and booking', description: 'Phoenix and Tucson', icon: 'search' },
];

const memberRows: Row[] = [
  { title: 'Everything in Free', icon: 'check' },
  { title: 'Unlimited items', description: 'Per home', icon: 'devices' },
  { title: 'Household and caregiver access', description: 'Invite family or a caregiver', icon: 'users' },
];

// Review change: How it works is now photo cards with more detail (_how-it-works.tsx), shared with the How it works page

/** For Pros page steps (placeholder copy, see the For Pros view) */
const proSteps = [
  { title: 'Get matched to jobs', body: 'Homeowners’ agents send you requests that fit your trade and service area.' },
  { title: 'Quote and schedule', body: 'Send a quote and pick a time, all in HouseCue.' },
  { title: 'Get paid after sign-off', body: 'Payment is held when the job is booked and released when the homeowner signs off.' },
];

const rows = (items: Row[]) => (
  <div>
    {items.map((r) => (
      <ListRow key={r.title} title={r.title} description={r.description} icon={r.icon} />
    ))}
  </div>
);

/** C39 Marketing landing page (web) — Figma mobile 215:11454, web 215:13872 (J1 Onboarding step 1) */
export default function MarketingLanding(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: "I have an account" opens C02 in sign-in mode (returning user), not the sign-up step
  const signIn = () => flow.go('C02', '?state=signin');
  const [params] = useSearchParams();
  const view = params.get('view');
  // Review change: "Download the app" opens the Get the app pop-up (web) or the app-store note (mobile), see _get-app.tsx
  const [appOpen, setAppOpen] = useState(false);
  // Review change: mobile has no top bar, so a ☰ menu next to the logo opens the same signed-out pages
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  // Review change: you sign up as a homeowner or a pro. Rentals are part of the home account (a property's type), so
  // "Managing rentals?" opens Who uses HouseCue like Get started (was the landlord sign-up, /landlord/portfolio/2, which
  // stays only as a reference in the journey map). Hidden on the old landlord journey's own first step.
  const landlordJourney = flow.journey.slug === 'landlord-portfolio';
  const landlordLink = !landlordJourney && (
    <p className="hc-small hc-muted">
      Own rentals? They’re part of your home account.{' '}
      <button type="button" className="hc-medium-semibold hc-link hc-c39-text-btn" onClick={() => openWho()}>
        Get started
      </button>
    </p>
  );
  const getApp = appOpen && <GetAppDialog mobile={device === 'mobile'} onClose={() => setAppOpen(false)} />;

  const footer = <SiteFooter />;

  // Review change: Get started free (the hero's, and the Free plan card's on web) and the phone menu's Get started open
  // the Who uses HouseCue pop-up (shells/WhoUsesDialog.tsx, shared with the top bar's Get started); it was a section
  // of this page
  const [whoOpen, setWhoOpen] = useState(false);
  const openWho = () => setWhoOpen(true);
  const whoDialog = whoOpen && <WhoUsesDialog mobile={device === 'mobile'} onClose={() => setWhoOpen(false)} />;

  // Review change: "Are you a pro?" section near the bottom of the landing page, linking to the For Pros page
  // (the same page as the top bar's "For Pros")
  const proSection = (
    <Card className="hc-c39-pro" padding="large" gap={3}>
      <div className="hc-c39-pro__text">
        <h2 className="hc-h4">Are you a pro?</h2>
        <p className="hc-medium hc-muted">Get jobs from homeowners in Phoenix and Tucson, sent to you by their HouseCue agent.</p>
      </div>
      {/* Review change: active, like the Pros card in Who uses HouseCue: opens the For Pros page */}
      <Button variant="secondary" fullWidth={device === 'mobile'} onClick={() => flow.go('C39', '?view=for-pros')}>
        See HouseCue for Pros
      </Button>
    </Card>
  );

  const freeCard = (cta: boolean) => (
    <Card padding="large" gap={3}>
      <h3 className="hc-large-bold">Free</h3>
      {rows(freeRows)}
      {cta && (
        <Button variant="secondary" fullWidth onClick={openWho}>
          Get started free
        </Button>
      )}
    </Card>
  );

  const memberCard = (cta: boolean) => (
    <Card padding="large" gap={3}>
      <h3 className="hc-large-bold">Member · $4.99/mo or $49/yr per home</h3>
      {rows(memberRows)}
      {cta && (
        // Review change: See membership opens the Membership page (as the top bar's Membership does), not sign-up
        <Button fullWidth onClick={() => flow.go('C28', '?visitor=1')}>
          See membership
        </Button>
      )}
    </Card>
  );

  // Review change: the top bar's "How it works" and "For Pros" open their own signed-out pages (?view=…), on the
  // shared layout the four top-bar pages use (Back to this page, title, lede, content, footer).
  if (view === 'how-it-works') {
    return (
      <PublicPage title="How it works" lede={LEDE}>
        <HowItWorksCards mobile={device === 'mobile'} />
        <PublicCta note="Free to start. Members $4.99/mo or $49/yr per home.">
          <Button fullWidth={device === 'mobile'} onClick={flow.goNext}>
            Get started free
          </Button>
        </PublicCta>
      </PublicPage>
    );
  }
  if (view === 'for-pros') {
    // Placeholder copy (no For Pros page in Figma). Join as a pro starts the pro sign-up (V01, /pro/sign-up/2); ?from
    // keeps "For pros" in the sign-up's breadcrumb pointing back here
    return (
      <PublicPage title="For Pros" lede="Get jobs from homeowners in Phoenix and Tucson, sent to you by their HouseCue agent.">
        <NumberedCards items={proSteps} />
        <PublicCta>
          <Button fullWidth={device === 'mobile'} onClick={() => navigate(`${stepPath('pro-sign-up', 2, 'pro')}?from=for-pros`)}>
            Join as a pro
          </Button>
        </PublicCta>
      </PublicPage>
    );
  }

  if (device === 'mobile') {
    return (
      <MobileShell className="hc-c39-mobile">
        <div className="hc-c39-mhead">
          <Logo />
          <MenuButton open={menuOpen} onClick={() => setMenuOpen((o) => !o)} controls="hc-c39-menu" />
        </div>
        {menuOpen && (
          // Review change: the shared full-screen menu (SiteMenu), the same one the signed-in pages use at phone width
          <SiteMenu
            id="hc-c39-menu"
            statusBar
            onClose={() => setMenuOpen(false)}
            links={[
              { label: 'How it works', onClick: () => flow.go('C39', '?view=how-it-works') },
              { label: 'Membership', onClick: () => flow.go('C28', '?visitor=1') },
              { label: 'For Pros', onClick: () => flow.go('C39', '?view=for-pros') },
              { label: 'Help', onClick: () => flow.go('C32', '?visitor=1') },
            ]}
            actions={
              <>
                <Button variant="secondary" size="large" fullWidth onClick={signIn}>
                  Log in
                </Button>
                <Button
                  size="large"
                  fullWidth
                  onClick={() => {
                    setMenuOpen(false);
                    openWho();
                  }}
                >
                  Get started
                </Button>
              </>
            }
          />
        )}
        <HeroImage height={260} className="hc-hero-photo--compact" />
        <p className="hc-medium-semibold hc-c39-eyebrow">Now booking in Phoenix and Tucson</p>
        <h1 className="hc-h2">Your home, handled.</h1>
        <p className="hc-large hc-muted">{LEDE}</p>
        <WelcomePoints />
        <Button fullWidth onClick={openWho}>
          Get started free
        </Button>
        <Button variant="secondary" fullWidth onClick={() => setAppOpen(true)}>
          Download the app
        </Button>
        <button type="button" className="hc-medium-semibold hc-link hc-c39-text-btn" onClick={signIn}>
          I have an account
        </button>
        {landlordLink}
        <h2 className="hc-h4">How it works</h2>
        <HowItWorksCards mobile />
        <h2 className="hc-h4">Plans</h2>
        {freeCard(false)}
        {memberCard(false)}
        <Banner title="Booking metros">
          Quotes and booking are live in Phoenix and Tucson. Everywhere else, your home record and reminders work now.
        </Banner>
        {proSection}
        {footer}
        {getApp}
        {whoDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="marketing" className="hc-c39-web">
      <div className="hc-c39-hero">
        <div className="hc-c39-hero__text">
          <p className="hc-medium-semibold hc-c39-eyebrow">Now booking in Phoenix and Tucson</p>
          <h1 className="hc-h1">Your home, handled.</h1>
          <p className="hc-large hc-muted">{LEDE}</p>
          <WelcomePoints />
          <div className="hc-c39-cols hc-c39-cols--tight">
            <Button fullWidth onClick={openWho}>
              Get started free
            </Button>
            <Button variant="secondary" fullWidth onClick={() => setAppOpen(true)}>
              Download the app
            </Button>
          </div>
          <p className="hc-small hc-muted">
            Free to start. Members $4.99/mo or $49/yr per home. Already a member?{' '}
            <button type="button" className="hc-medium-semibold hc-link hc-c39-text-btn" onClick={signIn}>
              I have an account
            </button>
          </p>
          {landlordLink}
        </div>
        <HeroImage height={560} className="hc-c39-hero__image" />
      </div>
      <h2 className="hc-h2">How it works</h2>
      <HowItWorksCards mobile={false} />
      <h2 className="hc-h2">Plans</h2>
      <div className="hc-c39-cols">
        {freeCard(true)}
        {memberCard(true)}
      </div>
      <Banner title="Booking metros">
        Quotes and booking are live in Phoenix and Tucson. Everywhere else, your home record and reminders work now and we’ll
        tell you when booking arrives.
      </Banner>
      {proSection}
      {footer}
      {getApp}
      {whoDialog}
    </WebShell>
  );
}
