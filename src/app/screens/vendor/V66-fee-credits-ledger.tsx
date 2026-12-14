import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import type { IconName } from '../../../components/Icon/Icon';
import { ListRow } from '../../../components/ListRow/ListRow';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { screenPath } from '../../prototype/journeys';
import { useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V66-fee-credits-ledger.css';

/**
 * Ledger as drawn (Figma QA Nov 17: vested 40 + 25 + 9 − 11.25 = 62.75; pending 24; balance 86.75). Review change: the
 * dates move from Feb–Mar 2027 (the beta) to before the prototype's today, Nov 18, 2026, keeping the order and gaps; the
 * fee was applied when the water heater job (V16, Thu Nov 20) was booked.
 */
const ACTIVITY: { title: string; meta: string; icon: IconName }[] = [
  { title: 'Spec review · AC tune-up', meta: '+$40.00 · vested Oct 20, 2026 · expires Oct 20, 2027', icon: 'success' },
  { title: 'Ratings · 16 cases', meta: '+$24.00 · pending agreement check', icon: 'clock' },
  { title: 'Applied to booking fee · water heater job', meta: '−$11.25 · Nov 14, 2026', icon: 'dollar-sign' },
  { title: 'Ratings · 6 cases', meta: '+$9.00 · vested Oct 28, 2026 · expires Oct 28, 2027', icon: 'success' },
  { title: 'Spec review · Water heater', meta: '+$25.00 · vested Oct 14, 2026 · expires Oct 14, 2027', icon: 'success' },
];

/**
 * V66 Fee credits ledger — Figma B17 masters mobile 468:911 / web 468:1062 (section 466:177; Empty 468:1005 /
 * 505:7213, Loading 505:6863 / 505:7436, Error 505:7033 / 505:7667; J2 "Proof photos, rating and credits (Nov 17)"
 * 486:59076 / 486:59737). Launch (beta), under Earnings as drawn (Earnings active): breadcrumb "Earnings / Fee credits"
 * (Figma draws a "‹ Earnings" back link) and the phone's back arrow go to V16, whose paused-payment note says fee
 * credits were applied ($11.25, the ledger's "Applied to booking fee · water heater job").
 * Balance $86.75 (cap $250) with Vested / Pending / Paused; Earn more (Review a proof spec → V65, Rate verification
 * cases → V64); Activity: credits earned per spec review and rating batch, and applied to fees. Credits, not cash;
 * expire 12 months after they're earned (Figma's dates sit inside its Feb 8 – May 8, 2027 beta; review change: moved into the Oct 6, 2026 – Jan 6, 2027 beta, V67,
 * Oct–Nov 2026, before the prototype's today).
 * Review changes: the expiry notice (drawn on the phone only) shows on web too; Earn more (drawn on web only) shows on
 * the phone too, so the phone can reach V64 / V65; Empty shows a $0.00 balance (Figma keeps $86.75 beside "No fee
 * credits yet").
 * States: empty ("No fee credits yet"), loading, error ("Couldn't load your credits · Your balance is safe…", in the
 * Activity area, as drawn).
 */
export default function FeeCreditsLedger(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  // Review change: the new pro sees the empty ledger ($0.00 balance, vested, pending and paused, "No fee credits yet"
  // with how credits are earned, Earn more kept); they used to see the Pro Demo's $86.75 and its activity
  const state = useNewUserState(screenState, ['pro']) as string;
  const empty = state === 'empty';
  const loading = state === 'loading';
  const error = state === 'error';
  const earnings = `${screenPath('V16', 'pro')}${keep}`;

  const amount = (v: string) => (empty ? '$0.00' : v);
  const balance = (
    <ProCard className="hc-v66-balance">
      <p className="hc-small">Fee credits</p>
      <p className="hc-v66-total">{amount('$86.75')}</p>
      <p className="hc-small hc-muted">Cap $250 · used on fees before any charge</p>
      <dl className="hc-v66-split">
        {[
          ['Vested', '$62.75'],
          ['Pending', '$24.00'],
          ['Paused', '$0.00'],
        ].map(([k, v]) => (
          <div key={k} className="hc-v66-split__item">
            <dt className="hc-small hc-muted">{k}</dt>
            <dd className="hc-medium-semibold">{amount(v)}</dd>
          </div>
        ))}
      </dl>
    </ProCard>
  );

  const expiry = !empty && !error && (
    <Banner tone="info" title="$25.00 expires Oct 14, 2027">
      Credits expire 12 months after you earn them.
    </Banner>
  );

  const earnMore = (
    <ProCard title="Earn more">
      <Button variant="secondary" fullWidth onClick={() => navigate(`${screenPath('V65', 'pro')}${keep}`)}>
        Review a proof spec
      </Button>
      <Button variant="secondary" fullWidth onClick={() => navigate(`${screenPath('V64', 'pro')}${keep}`)}>
        Rate verification cases
      </Button>
    </ProCard>
  );

  const activity = empty ? (
    <StateBlock
      title="No fee credits yet"
      body="Review a proof spec or rate verification photos during the Phoenix beta to earn credits toward your HouseCue fees."
    />
  ) : error ? (
    <StateBlock
      kind="error"
      title="Couldn’t load your credits"
      body="Your balance is safe. Try again in a moment."
      actionLabel="Try again"
      onAction={() => setScreenState('default')}
    />
  ) : (
    <div className="hc-v66-rows">
      {ACTIVITY.map((a) => (
        <ListRow key={a.title} icon={a.icon} title={a.title} description={a.meta} />
      ))}
    </div>
  );

  const skeleton = (
    <>
      <SkeletonCard label="Loading fee credits" />
      <SkeletonCard label="Loading fee credits" />
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="earnings" appTitle="Fee credits" onBack={() => navigate(earnings)}>
        <h1 className="hc-visually-hidden">Fee credits</h1>
        {loading ? (
          skeleton
        ) : (
          <>
            {balance}
            {expiry}
            {activity}
            {earnMore}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="earnings"
      title="Fee credits"
      subtitle="Credits, not cash. Used on HouseCue fees before any charge. Expire 12 months after you earn them."
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" parentTo={earnings} current="Fee credits" />}
    >
      {loading ? (
        skeleton
      ) : (
        <div className="hc-v66-web__cols">
          <div className="hc-web__col hc-v66-web__side">
            {balance}
            {earnMore}
          </div>
          <div className="hc-web__col">
            {expiry}
            <ProCard title="Activity">{activity}</ProCard>
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
