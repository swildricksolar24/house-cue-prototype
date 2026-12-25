import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { getProPlan, ProBack, ProCard, ProKeyValues, ProMobilePage, type ProPlan, ProStack, ProWebPage, setProPlan, useProNav } from './_pro-signup';
import './V53-choose-your-plan.css';

/** Pro Demo values for the Pro card (the card number is the one Figma draws, masked; expiry and CVC are invented) */
const DEMO = { card: '•••• •••• •••• 4242', expiry: '12/29', cvc: '123' };

/**
 * V53 Choose your plan — Figma J2 mobile 215:7844, web 215:8501 (B6 masters 211:17591 / 211:17592).
 * Review change: an account setup step, opened from the go-live checklist's Plan row (was step 8 of 9); was step 2 in the J2 order (Figma draws "6 of 8"). Required; Free starts selected, as the subtitle says (the web frame
 * draws Pro selected to show its card and terms). Picking a card switches the plan; the choice is kept for the go-live
 * checklist (V07).
 * - Free: Continue with Free (web: in the header, as V04) goes on to V46.
 * - Pro (web): the "Pro: card and terms" card on the right. Fields start empty; Pro Demo fills them and ticks the
 *   minimum. Continue with Pro needs the card, expiry, CVC and the tick.
 * - Pro (phone): Figma's branch "Pro chosen (launch promo)" opens V54 Manage subscription, which isn't built, so
 *   Continue with Pro goes on to V46 too.
 */
export default function ChooseYourPlan(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [plan, setPlan] = useState<ProPlan>(getProPlan);
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [accepted, setAccepted] = useState(false);

  useDemoActions(
    device === 'web' && plan === 'pro'
      ? [
          {
            label: 'Pro Demo',
            onClick: () => {
              setCard(DEMO.card);
              setExpiry(DEMO.expiry);
              setCvc(DEMO.cvc);
              setAccepted(true);
            },
          },
        ]
      : [],
  );

  const pick = (p: ProPlan) => {
    setPlan(p);
    setProPlan(p);
  };
  const go = () => {
    setProPlan(plan);
    nav.next();
  };

  const options = (
    <div className="hc-pro-options hc-v53-options" role="radiogroup" aria-label="Plan">
      <OptionCard
        title="Free · $0 a month"
        description="5% of job value on completed jobs. No card needed."
        selected={plan === 'free'}
        onClick={() => pick('free')}
      />
      <OptionCard
        title="Pro · $25 a month"
        description="2.5% of job value. Billed monthly, 3-month minimum."
        selected={plan === 'pro'}
        onClick={() => pick('pro')}
      />
    </div>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Choose your plan"
       
        bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel={plan === 'pro' ? 'Continue with Pro' : 'Continue with Free'} onPrimary={go} />}
      >
        <h1 className="hc-visually-hidden">Choose your plan</h1>
        {options}
        <ProCard title="On a typical $400 plumbing job">
          <ProKeyValues
            rows={[
              { key: 'Free: 5% fee', value: '$20' },
              { key: 'Pro: 2.5% fee', value: '$10 + $25/month' },
            ]}
          />
          <p className="hc-small hc-muted">Fees apply to job value only. Trip fees, estimate fees and emergency surcharges are yours in full.</p>
        </ProCard>
        <Banner tone="success" title="You are in the first 500">
          Pro free for 3 months, applied automatically. Switch to Free anytime.
        </Banner>
      </ProMobilePage>
    );
  }

  const proReady = card.trim() && expiry.trim() && cvc.trim() && accepted;

  return (
    <ProWebPage
      title="Choose your plan"
      subtitle="Required. Free is selected; you can switch later."
    >
      {/* Review change: "Continue with Free" / "Continue with Pro" sit under the cards with Back (was the header row / the Pro card) */}
      <ProStack
        actions={
          <>
            <ProBack />
            {plan === 'free' ? (
              <Button onClick={go}>Continue with Free</Button>
            ) : (
              <Button onClick={go} disabled={!proReady}>
                Continue with Pro
              </Button>
            )}
          </>
        }
      >
        {options}
        <ProCard title="On a typical $400 plumbing job">
          <ProKeyValues
            rows={[
              { key: 'Free: 5% fee', value: '$20 per job' },
              { key: 'Pro: 2.5% fee', value: '$10 per job + $25 a month' },
              { key: 'Pro pays off at', value: 'over $1,000 of jobs a month' },
            ]}
          />
        </ProCard>
        {plan === 'pro' && (
          <ProCard title="Pro: card and terms">
            <Input label="Card number" required value={card} onValueChange={setCard} autoComplete="off" />
            <div className="hc-pro-pair">
              <Input label="Expiry" required placeholder="MM/YY" value={expiry} onValueChange={setExpiry} autoComplete="off" />
              <Input label="CVC" required type="password" placeholder="•••" value={cvc} onValueChange={setCvc} autoComplete="off" />
            </div>
            <Checkbox
              required
              label="I accept the 3-month minimum. It ends Mar 4, 2027."
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <p className="hc-small hc-muted">
              The first $25 is charged the day you go live. Cancel inside the 3 months and Pro and billing continue through
              month 3, with no lump sum. Billed to your card, never your payouts or app stores.
            </p>
            <Banner tone="success" title="You are in the first 500">
              Pro free for 3 months, applied automatically; the promo covers the minimum.
            </Banner>
          </ProCard>
        )}
      </ProStack>
    </ProWebPage>
  );
}
