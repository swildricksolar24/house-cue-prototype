import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { QuoteRow } from '../../../components/QuoteRow/QuoteRow';
import { useFlow } from '../../prototype/flow';
import { useAgentPausedState } from '../../prototype/agentPaused';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { isNewUser } from '../../prototype/newUser';
import { getActiveUser } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { TenantEmergencyScreen } from './_tenant-emergency';
import { Card } from '../../../components/Card/Card';
import './C22-emergency-request.css';

const KINDS = [
  { id: 'water', title: 'Water leak', description: 'Water where it shouldn’t be' },
  { id: 'hvac', title: 'No heat or cooling', description: 'System down in extreme weather' },
  { id: 'electrical', title: 'Electrical', description: 'Sparks, burning smell, no power' },
  { id: 'other', title: 'Something else', description: 'Sewage, roof, broken lock' },
];

const STEPS = [
  // Review change: the places match the Shutoff Map (C65: water main in the garage, breaker panel in the laundry)
  '1. Shut off the water at the main: garage, north wall (from your Shutoff Map).',
  '2. Turn off power to wet areas at the breaker panel in the laundry.',
  '3. Move valuables away from the water and take photos.',
];

/** Invented sample 24/7 pros from the Figma frames */
const PROS = [
  {
    vendor: 'Monsoon Plumbing',
    price: '+$95',
    trust: 88,
    rating: '★ 4.7 (210) · 24/7 · Licensed · Insured',
    details: 'Can arrive in about 35 min · $95 emergency surcharge plus the project price',
  },
  {
    vendor: 'Quillfeather Drain Co.',
    price: '+$0',
    trust: 79,
    rating: '★ 4.5 (84) · 24/7 · Licensed · Insured',
    details: 'Can arrive in about 50 min · no surcharge set, normal rates apply',
  },
];

/** Kill-switch fallback list (Figma 230:40090) */
const DIRECT_PROS = [
  { name: 'Valley 24/7 Plumbing', meta: '602-555-0142 · surcharge $95' },
  { name: 'Copper State Rooter', meta: '602-555-0188 · surcharge $120' },
  { name: 'Dry Wash Water Damage', meta: '520-555-0117 · surcharge $150' },
];

/** C22 Emergency request — Figma mobile 218:15991, web 218:16363 (J1 Emergency step 1).
 *  State ?state=paused = "Agent paused (kill switch)" (mobile 230:40090; web is a matching layout, no Figma frame). */
export default function EmergencyRequest(props: ScreenProps) {
  // Review change: a tenant alerts their landlord instead of picking and booking a pro (_tenant-emergency.tsx)
  if (getActiveUser() === 'tenant') return <TenantEmergencyScreen />;
  return <HomeownerEmergency {...props} />;
}

function HomeownerEmergency(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: ?state=paused and the shortcuts panel's Agent paused switch stay in step (agentPaused.ts)
  const paused = useAgentPausedState();
  const [kind, setKind] = useState('water');
  const [showSteps, setShowSteps] = useState(false);
  // Review change: which property it's at (picked in the Help menu's Report Emergency, or the one you're on)
  const { home } = useCurrentHome();
  const where = (
    <p className="hc-small hc-muted hc-c22-where">
      At {propertyName(isNewUser('homeowner'), home)}, {home.city} {home.zip}
    </p>
  );

  const gasBanner = (
    <Banner tone="error" title="Smell gas? Leave the house now.">
      Then call your gas company or 911 from outside. Don’t use switches or flames.
    </Banner>
  );
  const pausedBanner = (
    <Banner tone="warning" title="Your agent is paused right now">
      HouseCue has paused agent outreach. Call one of these 24/7 pros directly. Their emergency surcharge is shown before you agree.
    </Banner>
  );
  const directPros = (
    <div>
      {DIRECT_PROS.map((p) => (
        <ListRow key={p.name} title={p.name} description={p.meta} />
      ))}
    </div>
  );
  const shutoffButton = (
    <div>
      <Button variant="secondary" size="small" leadingIcon="location" onClick={() => flow.go('C65')}>
        Open Shutoff Map
      </Button>
    </div>
  );
  const stepsCard = (
    <Card className="hc-c22-card" padding="large">
      <h2 className="hc-large-bold">Do this now</h2>
      {STEPS.map((s) => (
        <p key={s} className="hc-medium">
          {s}
        </p>
      ))}
      {/* Review change: the Shutoff Map from here (it left the property page's title) */}
      {shutoffButton}
    </Card>
  );

  if (device === 'mobile') {
    if (paused) {
      return (
        <MobileShell
          header={{ title: 'Emergency' }}
          bottom={
            <BottomActions
              primaryLabel={`Call ${DIRECT_PROS[0].name}`}
              onPrimary={flow.goNext}
              secondaryLabel="Safety steps"
              onSecondary={() => setShowSteps((v) => !v)}
            />
          }
        >
          {where}
          {gasBanner}
          {pausedBanner}
          {showSteps && stepsCard}
          {directPros}
        </MobileShell>
      );
    }

    return (
      <MobileShell
        header={{ title: 'Emergency' }}
        bottom={<BottomActions primaryLabel="Find a pro now" onPrimary={flow.goNext} secondaryLabel="Add a photo or voice note" />}
      >
        {where}
        {gasBanner}
        <h2 className="hc-large-bold">What’s happening?</h2>
        <div className="hc-c22-options" role="radiogroup" aria-label="What’s happening?">
          {KINDS.map((k) => (
            <OptionCard
              key={k.id}
              role="radio"
              aria-checked={kind === k.id}
              title={k.title}
              description={k.description}
              selected={kind === k.id}
              onClick={() => setKind(k.id)}
            />
          ))}
        </div>
        {shutoffButton}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-web">
        <header className="hc-c22-web__head">
          <div>
            <h1 className="hc-h2">Water leak · started 2:14 AM</h1>
            {where}
          </div>
          <Button variant="secondary" onClick={() => flow.go('C32')}>
            Get help from a person
          </Button>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c22-web__left">
            {paused && gasBanner}
            {stepsCard}
            {!paused && (
              <Banner tone="info" title="Free to cancel">
                You can cancel at no charge until a pro is dispatched.
              </Banner>
            )}
          </div>
          <Card className="hc-c22-card hc-c22-web__right" padding="large">
            {paused ? (
              <>
                {pausedBanner}
                {directPros}
                <div>
                  <Button onClick={flow.goNext}>{`Call ${DIRECT_PROS[0].name}`}</Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="hc-large-bold">Pros who can come now</h2>
                <p className="hc-small hc-muted">Each pro sets its own emergency surcharge. Nothing is booked until you accept.</p>
                {PROS.map((p) => (
                  <QuoteRow
                    key={p.vendor}
                    vendor={p.vendor}
                    price={p.price}
                    trustScore={p.trust}
                    rating={p.rating}
                    reviews="HouseCue job reviews ★ 4.8 · 126 jobs"
                    nearby="3 recent jobs within 2 miles"
                    details={p.details}
                    chooseLabel="Accept"
                    onChoose={flow.goNext}
                    onProfile={() => flow.go('C15')}
                  />
                ))}
              </>
            )}
          </Card>
        </div>
      </div>
    </WebShell>
  );
}
