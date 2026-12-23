import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMyProsMenu } from './_pro-network-views';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { getNewHome, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C90-recommend-vendor.css';

type Source = 'jobs' | 'outside';

/** Pros from the homeowner's jobs (Figma C90). `mobileOnly` / `webOnly` follow which frame lists them. */
const pros = [
  { id: 'zephyrline', name: 'Zephyrline HVAC', meta: 'HVAC · 2 projects · last Oct 2026' },
  { id: 'bluequail', name: 'Bluequail Air Service', meta: 'HVAC · 1 project · Aug 2' },
  { id: 'fernhollow', name: 'Fernhollow Pool Care', meta: 'Pool care · 1 project · May 30', webOnly: true },
  {
    id: 'copperwick',
    name: 'Copperwick Pipe Co.',
    meta: 'Plumbing · recommended Nov 9',
    mobileMeta: 'Plumbing · you recommended them Nov 9',
    disabled: true,
  },
];

const trades = ['Electrical', 'HVAC', 'Plumbing', 'Pool care', 'Roofing', 'Appliances', 'Pest control'].map((t) => ({ value: t, label: t }));

/**
 * C90 Recommend a vendor — Figma mobile 300:32033, web 300:32750 (J1 Community contributions step 2);
 * "Business not on HouseCue" state 290:231 (mobile) / 290:535 (web) via the segmented control.
 */
export default function RecommendVendor(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const fromContributions = useSearchParams()[0].get('from') === 'contributions';
  // Review change: opened from My Pros' side menu (?from=pros) it stays under My Pros, with that menu
  const fromPros = useSearchParams()[0].get('from') === 'pros';
  const prosMenu = useMyProsMenu('recommend');
  // Review change: the new homeowner (prototype/newUser.ts) has hired no one yet, so "From my jobs" lists no pros (a
  // muted "Pros you hire show up here" note instead, and its Recommend button is off), the page opens on "Not on
  // HouseCue", and every field starts blank. The helper menu's fill-in (New homeowner) fills that not-on-HouseCue form.
  // They used to see the demo's pros from jobs (Zephyrline HVAC · 2 jobs · last Oct 2026, Bluequail, Fernhollow,
  // Copperwick) with Zephyrline picked and the demo's answers already typed in.
  const fresh = useNewUser() === 'homeowner';
  const [source, setSource] = useState<Source>(fresh ? 'outside' : 'jobs');
  // Review change: the form starts blank for every user (no pro picked, nothing typed; the demo homeowner used to see
  // Zephyrline picked and their answers typed in). The helper menu fills it: Current homeowner picks Zephyrline and
  // fills both tabs; New homeowner (no pros from jobs) fills the not-on-HouseCue form.
  const [proId, setProId] = useState('');
  const [why, setWhy] = useState('');
  const [business, setBusiness] = useState('');
  const [trade, setTrade] = useState('');
  const [contact, setContact] = useState('');
  const [outsideWhy, setOutsideWhy] = useState('');
  useDemoActions([
    {
      label: 'Homeowner Demo',
      onClick: () => {
        if (fresh) setSource('outside');
        else {
          setProId('zephyrline');
          setWhy('On time, explained the repair, fair price.');
        }
        setBusiness('Saguaro Spark Electric');
        setTrade('Electrical');
        setContact('480-555-0147');
        setOutsideWhy('Rewired our panel, clean work');
      },
    },
  ]);
  // Review change: the new homeowner's own ZIP in "A homeowner in …" (was the demo's 85254)
  const zip = (fresh && getNewHome()?.zip) || '85254';

  const isWeb = device === 'web';
  const pro = pros.find((p) => p.id === proId) ?? pros[0];
  // Review change: with no pros from jobs (the new homeowner) there is no one to recommend on that tab
  // and with no pro picked yet, the button is off and says "Recommend a pro"
  const noJobPros = source === 'jobs' && (fresh || !proId);
  const primaryLabel = source === 'jobs' ? (fresh || !proId ? 'Recommend a pro' : `Recommend ${pro.name}`) : 'Send recommendation';

  const segmented = (
    <div className="hc-c90-segmented" role="tablist" aria-label="Who do you recommend?">
      {(
        [
          ['jobs', isWeb ? 'A Pro from My Projects' : 'From My Projects'],
          ['outside', isWeb ? 'A Business Not on HouseCue' : 'Not on HouseCue'],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={source === key}
          className={['hc-c90-segment', source === key && 'hc-c90-segment--selected'].filter(Boolean).join(' ')}
          onClick={() => setSource(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  const proOptions = (
    <div className={isWeb ? 'hc-c90-options hc-c90-options--web' : 'hc-c90-options'} role="radiogroup" aria-label="Pros from your projects">
      {pros
        .filter((p) => isWeb || !p.webOnly)
        .map((p) => (
          <OptionCard
            key={p.id}
            role="radio"
            aria-checked={proId === p.id}
            selected={proId === p.id}
            disabled={p.disabled}
            className={p.disabled ? 'hc-c90-option--disabled' : undefined}
            title={p.name}
            description={!isWeb && p.mobileMeta ? p.mobileMeta : p.meta}
            onClick={() => setProId(p.id)}
          />
        ))}
    </div>
  );

  const fromJobs = fresh ? (
    <p className="hc-medium hc-muted">
      Pros you hire show up here. To recommend a business you found yourself, choose {isWeb ? 'A Business Not on HouseCue' : 'Not on HouseCue'}.
    </p>
  ) : (
    <>
      {proOptions}
      <Input
        label="Why? (one line)"
        value={why}
        onValueChange={setWhy}
        helper={isWeb ? 'Shown on their profile without your name' : undefined}
      />
    </>
  );

  const outside = (
    <>
      <Input label="Business name" required value={business} onValueChange={setBusiness} />
      <Select label="Trade" required options={trades} value={trade} onValueChange={setTrade} />
      <Input label="Phone or email" required type="phone" value={contact} onValueChange={setContact} />
      <Input label="Why? (one line)" value={outsideWhy} onValueChange={setOutsideWhy} />
    </>
  );

  if (!isWeb) {
    return (
      <MobileShell
        header={{ title: 'Recommend a pro' }}
        bottom={
          <BottomActions
            primaryLabel={primaryLabel}
            onPrimary={flow.goNext}
            primaryDisabled={noJobPros}
            secondaryLabel="Cancel"
            onSecondary={flow.goBack}
          />
        }
      >
        <h1 className="hc-h3">Who do you recommend?</h1>
        {segmented}
        {source === 'jobs' ? fromJobs : outside}
        <Banner tone="info">
          {source === 'jobs'
            ? `Pros see “A homeowner in ${zip}”, never your name. If you delete your account, it keeps counting, de-identified.`
            : 'We’ll invite them: “A HouseCue homeowner recommended you.” Your recommendation is held and counts when they join, and you get a reward. Your name is never shared.'}
        </Banner>
      </MobileShell>
    );
  }

  return (
    // Review change: Recommend a Pro is a button on Find a Pro, so it sits under Find a Pro; opened from My
    // contributions (C91, ?from=contributions) it stays under Account with its way back
    <WebShell nav={fromContributions ? 'account' : fromPros ? 'pros' : 'findPro'} section={fromPros ? prosMenu : undefined} crumb={!fromPros}>
      <div className="hc-web">
        {fromContributions && (
          <button type="button" className="hc-c90-back" onClick={() => flow.go('C91')}>
            ‹ Account · My contributions
          </button>
        )}
        <header className="hc-c90-web__head">
          <h1 className="hc-h2">Recommend a pro</h1>
          <p className="hc-medium hc-muted">
            Your recommendation shows as “Recommended by N HouseCue homeowners” on their profile and quotes, and feeds their reputation. One per pro.
          </p>
        </header>
        <div className="hc-web__cols">
          <Card className="hc-c90-card--main" padding="large" gap={0}>
            <h2 className="hc-large-bold">Who do you recommend?</h2>
            {segmented}
            {source === 'jobs' ? fromJobs : outside}
            {source === 'outside' && (
              <Banner tone="info">
                We’ll invite them: “A HouseCue homeowner recommended you.” Your recommendation is held and counts when they join, and you get a
                reward. Your name is never shared.
              </Banner>
            )}
            <div className="hc-c90-actions">
              <Button onClick={flow.goNext} disabled={noJobPros}>
                {primaryLabel}
              </Button>
              <Button variant="tertiary" onClick={flow.goBack}>
                Cancel
              </Button>
            </div>
          </Card>
          <aside className="hc-c90-web__side">
            <Card className="hc-c90-card--side" padding="large" gap={0}>
              <h2 className="hc-large-bold">How recommendations work</h2>
              <p className="hc-medium">• Shown as a count on the pro’s profile and quote cards.</p>
              <p className="hc-medium">
                • Counts toward their Reputation score. Homeowners with a verified home and completed HouseCue jobs count fully; others count partly.
              </p>
              <p className="hc-medium">• One per pro. Remove it any time in My contributions.</p>
              {/* Review change: recommending a pro who joins will earn a reward (the incentives are still being set) */}
              <p className="hc-medium">• When a business you recommend joins HouseCue, you get a reward. Rewards are coming soon.</p>
            </Card>
            <Banner tone="info" title="Your name stays private">
              Pros see “A homeowner in {zip}, Nov 2026”. If you later delete your account, the recommendation keeps counting, de-identified.
            </Banner>
          </aside>
        </div>
      </div>
    </WebShell>
  );
}
