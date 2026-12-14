import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatTile } from '../../../components/StatTile/StatTile';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, ProNotLivePage, ProTable, useProFrom } from './_pro-signup';
import './V17-payout-history-and-instant-payout.css';

/** Released funds that can be cashed out, and the 10% holdback (Figma figures) */
const AVAILABLE = 1240;
const HELD = 310;
const INSTANT_FEE = 0.025;

/** Statements by period (web table): period, gross, fees, net */
const HISTORY: [string, string, string, string][] = [
  ['Nov 22–28', '$2,310.00', '$129.60', '$2,180.40'],
  ['Nov 15–21', '$1,980.00', '$98.00', '$1,882.00'],
  ['Nov 21 · instant', '$620.00', '$15.50', '$604.50'],
  ['Nov 8–14 · clawback', '—', '—', '−$120.00'],
];

/** Recent payouts (phone) */
const RECENT = [
  { key: 'Nov 28 · standard', value: '$2,180.40' },
  { key: 'Nov 21 · instant', value: '$604.50' },
];

const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * V17 Payout history and instant payout — Figma J2 mobile 217:9144, web 217:9927 (masters 211:54182 / 211:54183).
 * A page of the pro app with Earnings active, opened from V16 Earnings (Instant payout). Web: statements table + Instant payout card; phone: Available / Held tiles, Instant payout,
 * Recent payouts. "Cash out now" pays out the released amount: it drops to $0.00, the button turns off and the payout
 * is added on top of the history as "Today · instant". Export CSV has no screen: disabled. Review change: the web
 * table's "Nov 8–14 · clawback" row opens V35 Amount owed.
 * Breadcrumb "Earnings / Payout history and instant payout"; the phone's back arrow goes to Earnings too.
 */
// Review change: the new pro (not live, nothing earned) sees "No payouts yet" with Finish setting up, under Earnings /
// Payout history; they used to see the Pro Demo's $1,240 available, $310 held and its recent payouts
export default function PayoutHistoryAndInstantPayoutScreen(props: ScreenProps) {
  return inProSetup() ? (
    <ProNotLivePage
      active="earnings"
      title="Payout history and instant payout"
      subtitle="Not live yet"
      emptyTitle="No payouts yet"
      body="Once you go live and finish jobs, your payouts, statements and instant payouts show up here."
      subPage
    />
  ) : (
    <PayoutHistoryAndInstantPayout {...props} />
  );
}

function PayoutHistoryAndInstantPayout(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const [cashedOut, setCashedOut] = useState(false);

  const earnings = `${screenPath('V16', 'pro')}${from ? `?from=${from}` : ''}`;
  const available = cashedOut ? 0 : AVAILABLE;
  const fee = Math.round(available * INSTANT_FEE * 100) / 100;
  const instant = { amount: money(AVAILABLE), fee: money(AVAILABLE * INSTANT_FEE), net: money(AVAILABLE * (1 - INSTANT_FEE)) };

  const cashOut = (fullWidth: boolean) => (
    <Button fullWidth={fullWidth} disabled={available === 0} onClick={() => setCashedOut(true)}>
      Cash out now
    </Button>
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage active="earnings" appTitle="Payouts" onBack={() => navigate(earnings)}>
        <h1 className="hc-visually-hidden">Payout history and instant payout</h1>
        <div className="hc-v17-stats">
          <StatTile label="Available now" value={`$${available.toLocaleString('en-US')}`} />
          <StatTile label="Held (10%)" value={`$${HELD}`} />
        </div>
        <ProCard title="Instant payout">
          <ProKeyValues
            rows={[
              { key: 'Amount', value: money(available) },
              { key: 'Fee (2.5%)', value: fee ? `−${money(fee)}` : money(0) },
              { key: 'You get', value: money(available - fee) },
            ]}
          />
          {cashOut(true)}
        </ProCard>
        <p className="hc-small hc-muted">Held funds are never paid out early.</p>
        <ProCard title="Recent payouts">
          <ProKeyValues rows={[...(cashedOut ? [{ key: 'Today · instant', value: instant.net }] : []), ...RECENT]} />
        </ProCard>
      </ProAppMobilePage>
    );
  }

  const owed = `${screenPath('V35', 'pro')}${from ? `?from=${from}` : ''}`;
  // The clawback period opens V35 Amount owed
  const history = HISTORY.map(([period, ...rest]) => [
    period.includes('clawback') ? (
      <Link key="p" className="hc-v17-link hc-focus-ring" to={owed}>
        {period}
      </Link>
    ) : (
      period
    ),
    ...rest,
  ]);
  const rows = [...(cashedOut ? [['Today · instant', instant.amount, instant.fee, instant.net]] : []), ...history];

  return (
    <ProAppWebPage
      active="earnings"
      title="Payout history and instant payout"
      subtitle="Statements by period · instant payout of released funds for 2.5%"
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" parentTo={earnings} current="Payout history and instant payout" />}
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          <ProTable head={['Period', 'Gross', 'Fees', 'Net']} rows={rows} />
          <button type="button" className="hc-pro-link hc-focus-ring" disabled title={NOT_BUILT}>
            Export CSV
          </button>
        </div>
        <div className="hc-web__col hc-v17-web__side">
          <ProCard title="Instant payout">
            <ProKeyValues
              rows={[
                { key: 'Available (released)', value: money(available) },
                { key: 'Fee (2.5%)', value: fee ? `−${money(fee)}` : money(0) },
                { key: 'You get', value: money(available - fee) },
              ]}
            />
            <div className="hc-pro-buttons">{cashOut(false)}</div>
            <p className="hc-small hc-muted">To debit card ••4242. The 10% holdback is never cashed out early.</p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
