import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { getProPlan, inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V54-manage-subscription.css';

/**
 * V54 Manage subscription — Figma B11 masters mobile 211:44884 / web 211:44885 (section 57:3902; J2 "Account &
 * subscription" step 1, 217:13298 / 217:15032). P0, under Account: Settings (V24) opens it; breadcrumb "Account / Manage
 * subscription" and the phone's back go to V24. Billing opens V55 Subscription billing.
 * Figma draws "On Pro": Pro · $25/month · 2.5% · minimum ends Feb 4, 2027; Rate, Price (card •••• 4242), Next bill Dec 4,
 * Minimum ends; Cancel Pro / Billing; Last 90 days (fees $96 + $75 subscription on Pro, $192 on Free; booked jobs keep
 * their locked rate); "Cancelling inside the minimum" (web banner). Phone: "Your plan" key values, Cancel Pro and the
 * cancel note.
 * The plan follows the pro's pick at sign-up (V53): Pro shows the drawn page; Free (the Pro Demo's plan, and the default)
 * shows the note's "On Free → Upgrade (card + minimum tick)" — not drawn, copy from V53 (card, expiry, CVC, "I accept the
 * 3-month minimum…"); Upgrade now answers in place ("You're on Pro"). ?state=on-pro forces the drawn Pro page.
 * Cancel Pro asks first (the cancel-inside-minimum copy, as drawn) and then shows the note's "Downgrade scheduled → date
 * Free starts"; Keep Pro undoes it. ?state=downgrade-scheduled opens there; ?state=promo is the first-500 promo ("free
 * until …", Price $0 until Feb 4, 2027, V07 / V53's 3 free months).
 * Review changes: the phone gets a Billing button (Figma's phone has no way to V55); figures on the Free page mirror
 * the drawn ones ($192 on Free, $96 + $75 on Pro).
 */
export default function ManageSubscription(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  const promo = state === 'promo';

  const [onPro, setOnPro] = useState(state === 'on-pro' || state === 'downgrade-scheduled' || promo || getProPlan() === 'pro');
  const [upgraded, setUpgraded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [scheduled, setScheduled] = useState(state === 'downgrade-scheduled');
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [accepted, setAccepted] = useState(false);

  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const billing = `${screenPath('V55', 'pro')}${keep}`;

  // A fresh upgrade today (Nov 18) bills today and monthly from Dec 18; the minimum runs 3 months
  const nextBill = upgraded ? 'Dec 18' : 'Dec 4';
  const minimumEnds = upgraded ? 'Feb 18, 2027' : 'Feb 4, 2027';
  const minimumShort = upgraded ? 'Feb 18' : 'Feb 4';

  const cancelNote = (
    <Banner tone="warning" title="Cancelling inside the minimum">
      Pro and billing continue through {minimumShort}, then end. New bookings after that lock at 5%.
    </Banner>
  );

  const scheduledBanner = scheduled && (
    <Banner tone="info" title={`Free starts ${minimumEnds}`}>
      Pro and billing continue until then. Jobs already booked keep the rate locked at booking.{' '}
      <button type="button" className="hc-v54-link hc-focus-ring" onClick={() => setScheduled(false)}>
        Keep Pro
      </button>
    </Banner>
  );

  const confirmCard = confirming && (
    <ProCard title="Cancel Pro?">
      <p className="hc-medium">
        {mobile
          ? 'Cancel inside the minimum: Pro and billing continue through month 3, then end. No lump sum.'
          : `Pro and billing continue through ${minimumShort}, then end. New bookings after that lock at 5%.`}
      </p>
      <div className="hc-pro-buttons">
        <Button
          onClick={() => {
            setScheduled(true);
            setConfirming(false);
          }}
        >
          Cancel Pro
        </Button>
        <Button variant="secondary" onClick={() => setConfirming(false)}>
          Keep Pro
        </Button>
      </div>
    </ProCard>
  );

  // Review change: a new pro (prototype/newUser.ts) has paid no fees yet
  const fresh = inProSetup();

  /* ---------------- On Free → Upgrade (card + minimum tick) ---------------- */
  if (!onPro) {
    const ready = card.trim() && expiry.trim() && cvc.trim() && accepted;
    const upgrade = () => {
      setOnPro(true);
      setUpgraded(true);
    };
    const freeCard = (
      <ProCard title="Free">
        <ProKeyValues
          rows={[
            { key: 'Rate', value: '5% of job value' },
            { key: 'Price', value: '$0' },
          ]}
        />
      </ProCard>
    );
    const last90 = (
      <ProCard title="Last 90 days">
        <ProKeyValues
          rows={
            fresh
              ? [{ key: 'Fees on Free', value: 'None yet · you pay only on completed jobs' }]
              : [
                  { key: 'Fees on Free', value: '$192' },
                  { key: 'On Pro it would be', value: '$96 + $75 subscription' },
                ]
          }
        />
        <p className="hc-small hc-muted">Jobs already booked keep the rate locked at booking.</p>
      </ProCard>
    );
    const upgradeCard = (
      <ProCard title="Upgrade to Pro">
        <p className="hc-medium">2.5% of job value. $25 a month to your card, 3-month minimum.</p>
        <Input label="Card number" required value={card} onValueChange={setCard} autoComplete="off" />
        <div className="hc-v54-pair">
          <Input label="Expiry" required placeholder="MM/YY" value={expiry} onValueChange={setExpiry} autoComplete="off" />
          <Input label="CVC" required type="password" placeholder="•••" value={cvc} onValueChange={setCvc} autoComplete="off" />
        </div>
        <Checkbox
          required
          label="I accept the 3-month minimum. It ends Feb 18, 2027."
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
        />
        <p className="hc-small hc-muted">
          The first $25 is charged today. New bookings lock at 2.5%; jobs already booked keep 5%. Billed to your card,
          never your payouts or app stores.
        </p>
        {!mobile && (
          <div>
            <Button disabled={!ready} onClick={upgrade}>
              Upgrade now
            </Button>
          </div>
        )}
      </ProCard>
    );
    if (mobile) {
      return (
        <ProAppMobilePage
          active="account"
          appTitle="Your plan"
          onBack={() => navigate(settings)}
          bottom={<BottomActions primaryLabel="Upgrade now" primaryDisabled={!ready} onPrimary={upgrade} />}
        >
          <h1 className="hc-visually-hidden">Manage subscription</h1>
          <ProKeyValues
            rows={[
              { key: 'Plan', value: 'Free · 5%' },
              ...(fresh
                ? [{ key: 'Fees last 90 days', value: 'None yet' }]
                : [
                    { key: 'Fees last 90 days', value: '$192 on Free' },
                    { key: 'On Pro it would be', value: '$96 + $75' },
                  ]),
            ]}
          />
          {upgradeCard}
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        active="account"
        title="Manage subscription"
        subtitle="Free · 5% · no monthly price"
        breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="Manage subscription" />}
      >
        <div className="hc-v54-web__cols hc-web__cols">
          <div className="hc-web__col">
            {freeCard}
            {upgradeCard}
          </div>
          <div className="hc-web__col">{last90}</div>
        </div>
      </ProAppWebPage>
    );
  }

  /* ---------------- On Pro (as drawn) ---------------- */
  const last4 = upgraded ? card.replace(/\D/g, '').slice(-4) || '4242' : '4242';
  const price = promo ? `$0 until ${minimumEnds} · first-500 promo` : `$25/month to card •••• ${last4}`;
  const upgradedBanner = upgraded && (
    <Banner tone="success" title="You’re on Pro">
      $25 charged today. New bookings lock at 2.5%; jobs already booked keep 5%. Next bill Dec 18.
    </Banner>
  );
  const promoBanner = promo && (
    <Banner tone="success" title={`Pro is free until ${minimumEnds}`}>
      You’re in the first 500: the promo covers the 3-month minimum. $25 a month after that.
    </Banner>
  );
  const fees = upgraded || fresh ? '$0 so far' : promo ? '$96 + $0 subscription' : '$96 + $75 subscription';

  if (mobile) {
    return (
      <ProAppMobilePage
        active="account"
        appTitle="Your plan"
        onBack={() => navigate(settings)}
        bottom={
          <BottomActions
            primaryLabel="Billing"
            onPrimary={() => navigate(billing)}
            secondaryLabel={scheduled || confirming ? undefined : 'Cancel Pro'}
            onSecondary={() => setConfirming(true)}
          />
        }
      >
        <h1 className="hc-visually-hidden">Manage subscription</h1>
        {upgradedBanner}
        {promoBanner}
        {scheduledBanner}
        <ProKeyValues
          rows={[
            { key: 'Plan', value: 'Pro · 2.5%' },
            { key: 'Next bill', value: promo ? `${nextBill} · $0` : `${nextBill} · $25` },
            { key: 'Minimum ends', value: minimumEnds },
            { key: 'Fees last 90 days', value: upgraded || fresh ? '$0 so far' : '$96 on Pro' },
            { key: 'On Free it would be', value: upgraded || fresh ? '$0' : '$192' },
          ]}
        />
        {confirmCard}
        {!scheduled && !confirming && (
          <p className="hc-small hc-muted">
            Cancel inside the minimum: Pro and billing continue through month 3, then end. No lump sum.
          </p>
        )}
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="account"
      title="Manage subscription"
      subtitle={promo ? `Pro · free until ${minimumEnds} · 2.5%` : `Pro · $25/month · 2.5% · minimum ends ${minimumEnds}`}
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="Manage subscription" />}
    >
      {upgradedBanner}
      {promoBanner}
      {scheduledBanner}
      <div className="hc-v54-web__cols hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="Pro">
            <ProKeyValues
              rows={[
                { key: 'Rate', value: '2.5% of job value' },
                { key: 'Price', value: price },
                { key: 'Next bill', value: nextBill },
                { key: 'Minimum ends', value: minimumEnds },
              ]}
            />
            <div className="hc-pro-buttons">
              {!scheduled && (
                <Button variant="secondary" disabled={confirming} onClick={() => setConfirming(true)}>
                  Cancel Pro
                </Button>
              )}
              <Button variant="secondary" onClick={() => navigate(billing)}>
                Billing
              </Button>
            </div>
          </ProCard>
          {confirmCard}
        </div>
        <div className="hc-web__col">
          <ProCard title="Last 90 days">
            <ProKeyValues
              rows={[
                { key: 'Fees on Pro', value: fees },
                { key: 'On Free it would be', value: upgraded || fresh ? '$0' : '$192' },
              ]}
            />
            <p className="hc-small hc-muted">Jobs already booked keep the rate locked at booking.</p>
          </ProCard>
          {!scheduled && cancelNote}
        </div>
      </div>
    </ProAppWebPage>
  );
}
