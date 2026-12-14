import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ListRow } from '../../../components/ListRow/ListRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, useProFrom } from './_pro-signup';
import './V50-chargeback-notice.css';

const EVIDENCE = [
  { title: 'Completion photos', description: '2 attached automatically' },
  { title: 'Signed-off completion', description: 'Nov 20' },
  { title: 'Messages', description: 'Attached' },
];

/** Review change: what Add more / Add evidence adds (Figma draws no picker or added state) */
const ADDED = { title: 'Your file', description: 'Added just now' };

/**
 * V50 Chargeback notice — Figma J2 mobile 217:9474, web 217:10340 (masters 211:44878 / 211:44879).
 * A page of the pro app under Earnings, opened from the chargeback banner on V16 Earnings (review change: Figma draws
 * no way in). Breadcrumb "Earnings / Chargeback"; the phone's back arrow goes to V16.
 * Add more (web) and Add evidence (phone) stand in for a file picker: the first click adds a "Your file" row to the
 * evidence and turns the button off.
 */
// Review change: the new pro (not live, no jobs) sees "No chargebacks" with Finish setting up, under Earnings /
// Chargeback; they used to see the Pro Demo's $373 chargeback for job J-20931
export default function ChargebackNoticeScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage
      active="earnings"
      title="Chargeback"
      subtitle="Not live yet"
      emptyTitle="No chargebacks"
      body="If a homeowner’s bank ever reverses a payment for one of your jobs, it shows up here with what to send."
      subPage
    />
  ) : (
    <ChargebackNotice {...props} />
  );
}

function ChargebackNotice(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const earnings = `${screenPath('V16', 'pro')}${keep}`;

  const [added, setAdded] = useState(false);
  const add = () => setAdded(true);

  if (device === 'mobile') {
    return (
      <ProAppMobilePage active="earnings" appTitle="Chargeback" onBack={() => navigate(earnings)}>
        <h1 className="hc-visually-hidden">Chargeback · J-20931</h1>
        <Banner tone="error" title="Send evidence by Dec 2">
          A homeowner’s bank reversed $373 for job J-20931.
        </Banner>
        <ProKeyValues
          rows={[
            { key: 'Reason code', value: 'Services not provided' },
            { key: 'Amount', value: '$373' },
          ]}
        />
        {added && <ListRow title={ADDED.title} description={ADDED.description} />}
        <div className="hc-pro-buttons">
          <Button disabled={added} onClick={add}>
            Add evidence
          </Button>
        </div>
        <p className="hc-small hc-muted">The bank’s decision overrides any HouseCue ruling.</p>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="earnings"
      title="Chargeback · J-20931"
      subtitle="Evidence due Dec 2 · finance submits it to the bank"
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" parentTo={earnings} current="Chargeback" />}
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="What happened">
            <ProKeyValues
              rows={[
                { key: 'Amount', value: '$373' },
                { key: 'Reason code', value: 'Services not provided' },
                { key: 'Deadline', value: 'Dec 2' },
              ]}
            />
          </ProCard>
        </div>
        <div className="hc-web__col hc-v50-web__side">
          <ProCard title="Your evidence">
            {[...EVIDENCE, ...(added ? [ADDED] : [])].map((r) => (
              <ListRow key={r.title} title={r.title} description={r.description} />
            ))}
            <div className="hc-pro-buttons">
              <Button variant="secondary" disabled={added} onClick={add}>
                Add more
              </Button>
            </div>
            <p className="hc-small hc-muted">
              Won: funds stay with you. Lost: recovered from held funds or as an amount owed.
            </p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
