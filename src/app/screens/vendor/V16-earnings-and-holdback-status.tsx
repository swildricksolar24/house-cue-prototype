import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import {
  inProSetup,
  ProAppMobilePage,
  ProAppWebPage,
  ProCard,
  ProKeyValues,
  ProNotLivePage,
  ProTable,
  useProFrom,
} from './_pro-signup';
import './V16-earnings-and-holdback-status.css';

const PAUSED_TITLE = '1 payment paused · $240';
const PAUSED_BODY =
  'A person is reviewing proof photos for the AC tune-up at 915 E Example Rd, so its 72-hour clock is paused. $11.25 of fee credits were applied before your fee.';

type Row = { job: string; signed: string; total: string; fee: string; released: string; held: string };

/** Web table rows as drawn: job, signed off, total, fee (rate at booking), released, held until */
const JOBS: Row[] = [
  { job: 'Water heater repair', signed: 'Nov 20 · approved', total: '$421', fee: '5% · Free · −$5.85 ($17.10 − $11.25 credits)', released: '$361.80', held: 'Dec 20 · $42.10' },
  { job: 'Faucet replacement', signed: 'Nov 17 · auto (72 h, photos consistent)', total: '$189', fee: '5% · Free · −$5.50', released: '$164.60', held: 'Dec 17 · $18.90' },
  { job: 'Drain clearing', signed: 'Nov 10 · approved', total: '$240', fee: '2.5% · Pro (promo) · −$4.03', released: '$211.97', held: 'Dec 10 · $24.00' },
];

/** Preferred (85+): nothing held, so the whole job less the fee releases at sign-off */
const PREFERRED_RELEASED = ['$415.15', '$183.50', '$235.97'];

const STATES = ['preferred', 'problem-reported', 'dispute', 'failed-charge', 'frozen'] as const;
type State = (typeof STATES)[number] | 'default';

/**
 * V16 Earnings and holdback status — Figma J2 mobile 217:9038, web 217:9797 (masters 211:24537 / 211:24538; the same
 * master is reused on the Nov 17 "Proof photos, rating and credits" section, 486:58130 / 486:58634; Empty / Loading /
 * Error 110:17681… / 110:17891…).
 * The Earnings section's main page in the pro app: the Earnings tab / side nav item opens it. A one-level breadcrumb
 * ("Earnings") and, on the phone, no back arrow, as drawn. Instant payout (web button, phone link) opens V17. Payout
 * settings opens V06 Payout and tax setup. Review change: Tax documents (web button, phone link) opens V18, which Figma
 * gives no way in. Review change: an error banner (V50’s own copy) sits above the paused-payment banner; its job
 * number J-20931 opens V50 Chargeback notice, which Figma also gives no way in. Figures and rows as drawn.
 * Review change: no DIY tag on the phone's Faucet replacement row (a pro's job, as on V08 / V11).
 * States: empty ("No earnings yet", Set up payouts opens V06; review change: the tiles read $0, Figma keeps the
 * figures), loading, error (review change: no tiles, nothing loaded). The note's key states, not drawn (copy written to
 * the note): ?state=preferred (85+: nothing held, the job less the fee releases at sign-off), problem-reported (holdback
 * frozen on the water heater repair), dispute (nothing from that job released until the ruling), failed-charge (the
 * $25 Pro charge failed and comes out of the next payout; links V55 Subscription billing; dispute links V21 Dispute
 * response; the paused-payment banner links Fee credits, V66), frozen (account frozen, V08's copy linking
 * V35; payouts and instant payout held). "Plan changed after booking → locked rate" is the Drain clearing row.
 */
/** Review change: a new pro who isn't live yet sees the tab empty (ProNotLivePage) instead of the sample data */
export default function EarningsAndHoldbackStatusScreen(props: ScreenProps) {
  return inProSetup() ? <ProNotLivePage active="earnings" title="Earnings" subtitle="Not live yet" emptyTitle="No earnings yet" body="Once you go live, your payouts, what’s held and when it releases show up here." /> : <EarningsAndHoldbackStatus {...props} />;
}

function EarningsAndHoldbackStatus(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const payouts = `${screenPath('V17', 'pro')}${keep}`;
  const settings = `${screenPath('V06', 'pro')}${keep}`;
  const tax = `${screenPath('V18', 'pro')}${keep}`;
  const chargeback = `${screenPath('V50', 'pro')}${keep}`;
  const owed = `${screenPath('V35', 'pro')}${keep}`;
  const credits = `${screenPath('V66', 'pro')}${keep}`;
  const billing = `${screenPath('V55', 'pro')}${keep}`;
  const disputeResponse = `${screenPath('V21', 'pro')}${keep}`;
  const mobile = device === 'mobile';

  const raw = screenState as string;
  const empty = raw === 'empty';
  const loading = raw === 'loading';
  const error = raw === 'error';
  const state: State = (STATES as readonly string[]).includes(raw) ? (raw as State) : 'default';
  const preferred = state === 'preferred';
  const frozen = state === 'frozen';

  // Rows per state: the water heater repair carries the problem report / dispute
  const rows: Row[] = JOBS.map((r, i) => {
    if (preferred) return { ...r, released: PREFERRED_RELEASED[i], held: 'Nothing held' };
    if (i === 0 && state === 'problem-reported') return { ...r, held: 'Frozen · $42.10 (problem reported)' };
    if (i === 0 && state === 'dispute') return { ...r, signed: 'Nov 20 · disputed', released: 'On hold · $361.80', held: 'After the ruling · $42.10' };
    return r;
  });

  // Review change: the open chargeback, as V50 words it; the job number opens V50
  const evidence = (
    <Banner tone="error" title="Send evidence by Dec 2">
      A homeowner’s bank reversed $373 for job{' '}
      <Link className="hc-v16-link hc-focus-ring" to={chargeback}>
        J-20931
      </Link>
      .
    </Banner>
  );

  const stateBanner: ReactNode =
    state === 'preferred' ? (
      <Banner tone="success" title="Preferred · nothing held">
        At 85+ there’s no holdback: each job, less the fee, is released when it’s signed off.
      </Banner>
    ) : state === 'problem-reported' ? (
      <Banner tone="warning" title="Holdback frozen · $42.10">
        The homeowner reported a problem with the water heater repair within 30 days. Its $42.10 holdback stays held until
        the problem is resolved.
      </Banner>
    ) : state === 'dispute' ? (
      <Banner tone="warning" title="Dispute open: water heater repair">
        Nothing from this job is released until the ruling: $361.80 on hold and $42.10 held.{' '}
        <Link className="hc-v16-link hc-focus-ring" to={disputeResponse}>
          Respond to the dispute
        </Link>
      </Banner>
    ) : state === 'failed-charge' ? (
      <Banner tone="warning" title="Pro plan charge failed · $25">
        Your card was declined for this month’s Pro plan, so $25 comes out of your next payout (Fri, Nov 21).{' '}
        <Link className="hc-v16-link hc-focus-ring" to={billing}>
          See subscription billing
        </Link>
      </Banner>
    ) : state === 'frozen' ? (
      <Banner tone="error" title="Account frozen: $120 owed">
        A clawback wasn’t paid within 3 business days. No new requests, and payouts are held until it’s{' '}
        <Link className="hc-v16-link hc-focus-ring" to={owed}>
          paid in full
        </Link>
        .
      </Banner>
    ) : null;

  const banners = (
    <>
      {stateBanner}
      {evidence}
      <Banner tone="info" title={PAUSED_TITLE}>
        {PAUSED_BODY}{' '}
        <Link className="hc-v16-link hc-focus-ring" to={credits}>
          Fee credits
        </Link>
      </Banner>
    </>
  );

  const emptyBlock = (
    <StateBlock
      title="No earnings yet"
      body="Payouts and holdbacks show up after your first completed job."
      actionLabel="Set up payouts"
      onAction={() => navigate(settings)}
    />
  );
  const errorBlock = (
    <StateBlock
      kind="error"
      title="Couldn’t load earnings"
      body="Check your connection and try again. Nothing was lost."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  );
  const loadingBlock = (
    <>
      <SkeletonCard label="Loading earnings" />
      <SkeletonCard label="Loading earnings" />
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const first = rows[0];
    const pill: { label: string; tone: StatusTone } =
      state === 'problem-reported'
        ? { label: 'Problem reported', tone: 'warning' }
        : state === 'dispute'
          ? { label: 'In dispute', tone: 'warning' }
          : { label: 'Approved', tone: 'success' };
    return (
      <ProAppMobilePage active="earnings" appTitle="Earnings">
        <h1 className="hc-visually-hidden">Earnings</h1>
        {loading ? (
          loadingBlock
        ) : error ? (
          errorBlock
        ) : (
          <>
            <div className="hc-v16-stats">
              <StatTile label="Released this month" value={empty ? '$0' : preferred ? '$3,600' : '$3,180'} />
              <StatTile label={preferred ? 'Held · none' : 'Held · 10%'} value={empty || preferred ? '$0' : '$420'} />
            </div>
            {empty ? (
              emptyBlock
            ) : (
              <>
                {banners}
                <ProCard title="Water heater repair" aside={<StatusPill label={pill.label} tone={pill.tone} />}>
                  <ProKeyValues
                    rows={[
                      { key: 'Job total', value: '$421' },
                      { key: 'Fee · 5% · Free at booking', value: '−$5.85 (fee $17.10 − $11.25 credits)' },
                      { key: 'Released now', value: first.released },
                      preferred
                        ? { key: 'Held', value: 'Nothing held' }
                        : state === 'problem-reported'
                          ? { key: 'Held · frozen', value: '$42.10' }
                          : state === 'dispute'
                            ? { key: 'Held until the ruling', value: '$42.10' }
                            : { key: 'Held until Dec 20', value: '$42.10' },
                    ]}
                  />
                </ProCard>
                <TaskRow title="Faucet replacement" meta="Auto-approved after 72 h · photos consistent · $189" />
                {!frozen && (
                  <Link className="hc-v16-link hc-focus-ring hc-medium-semibold" to={payouts}>
                    Instant payout (2.5%) · released funds only
                  </Link>
                )}
                <Link className="hc-v16-link hc-focus-ring hc-medium-semibold" to={tax}>
                  Tax documents
                </Link>
              </>
            )}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  const tiles = (
    <div className="hc-v16-stats hc-v16-stats--web">
      <StatTile label="Released this month" value={empty ? '$0' : preferred ? '$3,600' : '$3,180'} />
      {preferred ? (
        <StatTile label="Held" value="$0" meta="Preferred (85+): nothing held" />
      ) : (
        <StatTile label="Held (10%, 30 days)" value={empty ? '$0' : '$420'} meta={empty ? undefined : 'Next release Dec 4'} />
      )}
      <StatTile
        label="Next payout"
        value={empty ? '—' : frozen ? 'Held' : 'Fri, Nov 21'}
        meta={frozen ? 'Until the amount owed is paid' : state === 'failed-charge' ? 'Less the $25 Pro charge' : 'Standard schedule'}
      />
      <StatTile label="Instant available" value={empty || frozen ? '$0' : '$1,240'} meta={frozen ? 'Held while frozen' : '2.5% fee'} />
    </div>
  );

  return (
    <ProAppWebPage
      active="earnings"
      title="Earnings"
      subtitle="What’s released, what’s held and when it releases"
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" current={null} />}
      actions={
        <>
          <Button
            variant="secondary"
            disabled={frozen}
            title={frozen ? 'Payouts are held while your account is frozen' : undefined}
            onClick={() => navigate(payouts)}
          >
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
      {loading ? (
        loadingBlock
      ) : error ? (
        errorBlock
      ) : (
        <>
          {tiles}
          {empty ? (
            emptyBlock
          ) : (
            <>
              {banners}
              <ProTable
                head={['Job', 'Signed off', 'Total', 'Fee (rate at booking)', 'Released', 'Held until']}
                rows={rows.map((r) => [r.job, r.signed, r.total, r.fee, r.released, r.held])}
              />
            </>
          )}
        </>
      )}
      <p className="hc-small hc-muted">
        Example: a $1,000 job at Approved tier booked on Pro: fee $25, $875 released now, $100 held until day 30. Preferred
        (85+) vendors have nothing held. The fee applies to job value only and uses the rate locked at booking.
      </p>
    </ProAppWebPage>
  );
}
