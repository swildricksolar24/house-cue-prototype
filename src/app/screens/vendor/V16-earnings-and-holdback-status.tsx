import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProTable, useProFrom } from './_pro-signup';
import './V16-earnings-and-holdback-status.css';

const PAUSED_TITLE = '1 payment paused · $240';
const PAUSED_BODY =
  'A person is reviewing proof photos for the AC tune-up at 915 E Example Rd, so its 72-hour clock is paused. $11.25 of fee credits were applied before your fee.';

/** Web table: job, signed off, total, fee (rate at booking), released, held until */
const JOBS: string[][] = [
  ['Water heater repair', 'Nov 20 · approved', '$421', '5% · Free · −$5.85 ($17.10 − $11.25 credits)', '$361.80', 'Dec 20 · $42.10'],
  ['Faucet replacement', 'Nov 17 · auto (72 h, photos consistent)', '$189', '5% · Free · −$5.50', '$164.60', 'Dec 17 · $18.90'],
  ['Drain clearing', 'Nov 10 · approved', '$240', '2.5% · Pro (promo) · −$4.03', '$211.97', 'Dec 10 · $24.00'],
];

/**
 * V16 Earnings and holdback status — Figma J2 mobile 217:9038, web 217:9797 (masters 211:24537 / 211:24538; the same
 * master is reused on the Nov 17 "Proof photos, rating and credits" section, 486:58130 / 486:58634).
 * The Earnings section's main page in the pro app: the Earnings tab / side nav item opens it. A one-level breadcrumb
 * ("Earnings") and, on the phone, no back arrow, as drawn. Instant payout (web button, phone link) opens V17. Payout
 * settings opens V06 Payout and tax setup. Review change: Tax documents (web button, phone link) opens V18, which Figma
 * gives no way in. Review change: an error banner (V50’s own copy) sits above the paused-payment banner; its job
 * number J-20931 opens V50 Chargeback notice, which Figma also gives no way in. Figures and rows as drawn.
 */
export default function EarningsAndHoldbackStatus(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const payouts = `${screenPath('V17', 'pro')}${keep}`;
  const settings = `${screenPath('V06', 'pro')}${keep}`;
  const tax = `${screenPath('V18', 'pro')}${keep}`;
  const chargeback = `${screenPath('V50', 'pro')}${keep}`;

  // Review change: the open chargeback, as V50 words it; the job number opens V50
  const evidence = (
    <Banner tone="error" title="Send evidence by Dec 2">
      A homeowner’s bank reversed $373 for job{' '}
      <Link className="hc-v16-link" to={chargeback}>
        J-20931
      </Link>
      .
    </Banner>
  );

  const paused = (
    <Banner tone="info" title={PAUSED_TITLE}>
      {PAUSED_BODY}
    </Banner>
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage active="earnings" appTitle="Earnings">
        <h1 className="hc-v16-sr">Earnings</h1>
        <div className="hc-v16-stats">
          <StatTile label="Released this month" value="$3,180" />
          <StatTile label="Held · 10%" value="$420" />
        </div>
        {evidence}
        {paused}
        <ProCard title="Water heater repair" aside={<StatusPill label="Approved" tone="success" />}>
          <ProKeyValues
            rows={[
              { key: 'Job total', value: '$421' },
              { key: 'Fee · 5% · Free at booking', value: '−$5.85 (fee $17.10 − $11.25 credits)' },
              { key: 'Released now', value: '$361.80' },
              { key: 'Held until Dec 20', value: '$42.10' },
            ]}
          />
        </ProCard>
        <TaskRow title="Faucet replacement" meta="Auto-approved after 72 h · photos consistent · $189" tag="DIY" />
        <Link className="hc-v16-link hc-medium-semibold" to={payouts}>
          Instant payout (2.5%) · released funds only
        </Link>
        <Link className="hc-v16-link hc-medium-semibold" to={tax}>
          Tax documents
        </Link>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="earnings"
      title="Earnings"
      subtitle="What’s released, what’s held and when it releases"
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" current={null} />}
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate(payouts)}>
            Instant payout
          </Button>
          <Button variant="secondary" onClick={() => navigate(settings)}>
            Payout settings
          </Button>
          <Button variant="secondary" onClick={() => navigate(tax)}>
            Tax documents
          </Button>
        </>
      }
    >
      <div className="hc-v16-stats hc-v16-stats--web">
        <StatTile label="Released this month" value="$3,180" />
        <StatTile label="Held (10%, 30 days)" value="$420" meta="Next release Dec 4" />
        <StatTile label="Next payout" value="Fri, Nov 21" meta="Standard schedule" />
        <StatTile label="Instant available" value="$1,240" meta="2.5% fee" />
      </div>
      {evidence}
      {paused}
      <ProTable head={['Job', 'Signed off', 'Total', 'Fee (rate at booking)', 'Released', 'Held until']} rows={JOBS} />
      <p className="hc-small hc-muted">
        Example: a $1,000 job at Approved tier booked on Pro: fee $25, $875 released now, $100 held until day 30. Preferred
        (85+) vendors have nothing held. The fee applies to job value only and uses the rate locked at booking.
      </p>
    </ProAppWebPage>
  );
}
