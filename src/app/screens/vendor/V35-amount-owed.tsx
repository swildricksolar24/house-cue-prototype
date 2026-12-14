import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V35-amount-owed.css';

type Recovery = 'deduct' | 'card';

const JOB = 'Drain clearing · J-19004';
const REASON = 'Dispute ruling for the homeowner';

/**
 * V35 Amount owed — Figma J2 mobile 217:9376, web 217:10194 (masters 211:44860 / 211:44861).
 * A page of the pro app under Earnings, opened from the "Nov 8–14 · clawback" row on V17 Payout history (review
 * change: Figma draws no way in). Breadcrumb "Earnings / Payout history and instant payout / Amount owed"; the phone's
 * back arrow goes to V17.
 * Paying (web Pay now, Confirm with "Pay now by card", phone Pay now by card) marks the $120 recovered and turns the
 * pay buttons off. Confirm with "Deduct from my next payouts" (the default) saves the choice and turns Confirm off.
 * The phone's "Branch: Clawback freeze" hotspot: "your account freezes" in the banner opens V38 Account status in its
 * frozen state (?state=frozen).
 */
// Review change: the new pro (not live, no jobs) sees "Nothing owed" with Finish setting up, under Earnings / Amount
// owed; they used to see the Pro Demo's $120 clawback for job J-19004
export default function AmountOwedScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage
      active="earnings"
      title="Amount owed"
      subtitle="Not live yet"
      emptyTitle="Nothing owed"
      body="You don’t owe HouseCue anything. If a dispute or chargeback ever leaves an amount owed, it shows up here."
      subPage
    />
  ) : (
    <AmountOwed {...props} />
  );
}

function AmountOwed(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const earnings = `${screenPath('V16', 'pro')}${keep}`;
  const payouts = `${screenPath('V17', 'pro')}${keep}`;
  const frozen = `${screenPath('V38', 'pro')}?state=frozen${from ? `&from=${from}` : ''}`;

  const [recovery, setRecovery] = useState<Recovery>('deduct');
  const [confirmed, setConfirmed] = useState<Recovery | null>(null);
  const [paid, setPaid] = useState(false);

  const recovered = paid ? '$120' : '$0';
  const pay = () => setPaid(true);
  const confirm = () => {
    setConfirmed(recovery);
    if (recovery === 'card') pay();
  };

  if (device === 'mobile') {
    return (
      <ProAppMobilePage active="earnings" appTitle="Amount owed" onBack={() => navigate(payouts)}>
        <h1 className="hc-visually-hidden">Amount owed</h1>
        <Banner tone="error" title="Pay by Wed, Nov 19">
          If unpaid after 3 business days,{' '}
          <Link className="hc-v35-link hc-focus-ring" to={frozen}>
            your account freezes
          </Link>
          : no new requests, payouts held.
        </Banner>
        <ProKeyValues
          rows={[
            { key: 'Job', value: JOB },
            { key: 'Reason', value: REASON },
            { key: 'Owed', value: '$120' },
            { key: 'Recovered', value: recovered },
          ]}
        />
        <div className="hc-pro-buttons">
          <Button disabled={paid} onClick={pay}>
            Pay now by card
          </Button>
        </div>
        <p className="hc-small hc-muted">Otherwise we deduct it from your next payouts. Recovery pauses while an appeal is open.</p>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="earnings"
      title="Amount owed"
      subtitle="$120 · due Wed, Nov 19"
      breadcrumb={
        <ConsoleBreadcrumb
          parent="Earnings"
          parentTo={earnings}
          trail={[{ label: 'Payout history and instant payout', to: payouts }]}
          current="Amount owed"
        />
      }
      actions={
        <Button disabled={paid} onClick={pay}>
          Pay now
        </Button>
      }
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="Clawback">
            <ProKeyValues
              rows={[
                { key: 'Job', value: JOB },
                { key: 'Reason', value: REASON },
                { key: 'Owed', value: '$120' },
                { key: 'Recovered so far', value: recovered },
                { key: 'Due', value: 'Wed, Nov 19 (3 business days)' },
              ]}
            />
          </ProCard>
          <ProCard title="Conversion fee (if any)">
            <p className="hc-small hc-muted">
              Taking a HouseCue job off the app adds a fee equal to that job’s booking fee at your plan rate.
            </p>
          </ProCard>
        </div>
        <div className="hc-web__col hc-v35-web__side">
          <ProCard title="How it’s recovered">
            <div className="hc-v35-options" role="radiogroup" aria-label="How it’s recovered">
              <OptionCard
                title="Deduct from my next payouts"
                description="Default"
                selected={recovery === 'deduct'}
                disabled={paid}
                onClick={() => setRecovery('deduct')}
              />
              <OptionCard
                title="Pay now by card"
                description="•••• 4242"
                selected={recovery === 'card'}
                disabled={paid}
                onClick={() => setRecovery('card')}
              />
            </div>
            <div className="hc-pro-buttons">
              <Button disabled={paid || confirmed === recovery} onClick={confirm}>
                Confirm
              </Button>
            </div>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
