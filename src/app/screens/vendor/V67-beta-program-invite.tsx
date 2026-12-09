import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V67-beta-program-invite.css';

/**
 * V67 Beta program invite — Figma B17 (Cross-role · Agent decisions) section 466:178: mobile 469:894 (invite), 469:945
 * (Provisional, thin trade), web 469:1002; on J2's Nov 17 "Proof photos, rating and credits" section (486:59989 /
 * 486:59232). Under Today as drawn (Today active): breadcrumb "Today / Phoenix beta" (Today → V08); the phone's back arrow
 * goes to Today. Reached from Today (V08): Pro Demo is already in the beta, so its row opens ?state=joined.
 * Two routes (the QA Nov 17 note): A, an Approved or Preferred pro, gets the invite (Join the beta / Not now); B, a
 * Provisional pro in a thin trade, sees "Before you can join" (ROC license verified, insurance certificate checking) and
 * "Join when checks pass"; they stay Provisional during the beta. Beta runs Oct 6, 2026 – Jan 6, 2027 (review change: Figma says Feb 8 – May 8,
 * 2027, after the prototype's today, Nov 18, 2026, and after the fee credits V66 shows from October; same 3 months, and
 * the joined and declined copy no longer wait for a start date). "Terms: [Attorney copy
 * pending]" is Figma's placeholder, kept verbatim.
 * States: ?state=provisional, ?state=joined (Join the beta; titled "Phoenix beta"; links to Rate verification cases V64,
 * Review a proof spec V65 and Fee credits V66), ?state=declined (Not now). Joined, declined and "Join when checks pass" copy is invented (no Figma frame). Figma
 * draws Provisional on the phone only; web shows "Before you can join" in its side column (review change).
 */
export default function BetaProgramInvite(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const [choice, setChoice] = useState<'joined' | 'declined' | null>(null);
  const state = choice ?? (screenState as string);
  const provisional = state === 'provisional';
  const [queued, setQueued] = useState(false);

  const today = `${screenPath('V08', 'pro')}${keep}`;
  const rate = `${screenPath('V64', 'pro')}${keep}`;
  const review = `${screenPath('V65', 'pro')}${keep}`;
  const feeCredits = `${screenPath('V66', 'pro')}${keep}`;
  // Review change: a member (joined, as Pro Demo is from Today) sees "Phoenix beta", not the invite's "Join the Phoenix beta"
  const heading = state === 'joined' ? 'Phoenix beta' : 'Join the Phoenix beta';
  const backToToday = () => navigate(today);
  const join = () => setChoice('joined');
  const decline = () => setChoice('declined');

  const asks = (
    <ul className="hc-v67-asks">
      {['Proof photos from the job’s spec on every job', 'Optional: rate other pros’ photos for fee credits', 'Optional: review proof specs for fee credits'].map((t) => (
        <li key={t} className="hc-medium">
          <Icon name="check" size={20} className="hc-v67-asks__icon" />
          {t}
        </li>
      ))}
    </ul>
  );
  const terms = <p className="hc-small hc-muted">Credits are not cash. Terms: [Attorney copy pending]</p>;
  const credits = (
    <ProKeyValues
      rows={[
        { key: 'Spec review', value: 'Flat fee credit per accepted review' },
        { key: 'Rating photos', value: 'Per case, daily cap' },
        { key: 'Vesting', value: 'When your ratings agree with check cases' },
        { key: 'Expiry', value: '12 months after you earn them' },
      ]}
    />
  );
  const checks = (
    <div className="hc-v67-checks">
      <p className="hc-medium-semibold">Before you can join</p>
      <p className="hc-medium hc-v67-check">
        <Icon name="success" size={20} className="hc-v67-check__icon--done" />
        ROC license verified
      </p>
      <p className="hc-medium hc-v67-check">
        <Icon name="in-process" size={20} className="hc-v67-check__icon--wait" />
        Insurance certificate: checking
      </p>
      <p className="hc-small hc-muted">You stay Provisional in the app during the beta.</p>
    </div>
  );
  const queuedBanner = queued && (
    <Banner tone="info" title="You’re on the list">
      We’ll add you to the Phoenix beta as soon as your insurance certificate is checked. You don’t need to do anything else.
    </Banner>
  );

  const joined = (
    <>
      <Banner tone="success" title="You’re in the Phoenix beta">
        From your next job, we ask for proof photos from the job’s spec. Rating photos and reviewing specs are optional and earn
        fee credits.
      </Banner>
      <div className="hc-v67-links">
        <Button variant="secondary" onClick={() => navigate(rate)}>
          Rate verification cases
        </Button>
        <Button variant="secondary" onClick={() => navigate(review)}>
          Review a proof spec
        </Button>
        <Button variant="secondary" onClick={() => navigate(feeCredits)}>
          See your fee credits
        </Button>
      </div>
    </>
  );
  const declined = (
    <Banner tone="info" title="No problem">
      You can still join from Today while the beta runs, until Jan 6. Your jobs work the same as before.
    </Banner>
  );
  const done = state === 'joined' ? joined : state === 'declined' ? declined : null;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const bottom = done ? (
      state === 'declined' ? (
        <BottomActions primaryLabel="Back to Today" onPrimary={backToToday} secondaryLabel="Join the beta" onSecondary={join} />
      ) : (
        <BottomActions primaryLabel="Back to Today" onPrimary={backToToday} />
      )
    ) : provisional ? (
      queued ? (
        <BottomActions primaryLabel="Back to Today" onPrimary={backToToday} />
      ) : (
        <BottomActions primaryLabel="Join when checks pass" onPrimary={() => setQueued(true)} secondaryLabel="Not now" onSecondary={decline} />
      )
    ) : (
      <BottomActions primaryLabel="Join the beta" onPrimary={join} secondaryLabel="Not now" onSecondary={decline} />
    );
    return (
      <ProAppMobilePage active="today" appTitle="Phoenix beta" onBack={backToToday} bottom={bottom}>
        <div className="hc-v67-head">
          <StatusPill label="Beta · Phoenix" tone="info" />
          <h1 className="hc-h3">{heading}</h1>
          <p className="hc-medium hc-muted">Oct 6, 2026 – Jan 6, 2027 · 50 pros, about 200 homes</p>
        </div>
        {done ?? (
          <>
            {queuedBanner}
            {provisional && checks}
            <div className="hc-v67-section">
              <p className="hc-medium-semibold">What we ask</p>
              {asks}
            </div>
            {terms}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="today"
      title={heading}
      subtitle="Oct 6, 2026 – Jan 6, 2027 · 50 pros, about 200 homes"
      breadcrumb={
        <>
          <ConsoleBreadcrumb parent="Today" parentTo={today} current="Phoenix beta" />
          <div>
            <StatusPill label="Beta · Phoenix" tone="info" />
          </div>
        </>
      }
    >
      {done ? (
        <ProCard>
          {done}
          <div className="hc-pro-buttons">
            <Button onClick={backToToday}>Back to Today</Button>
            {state === 'declined' && (
              <Button variant="secondary" onClick={join}>
                Join the beta
              </Button>
            )}
          </div>
        </ProCard>
      ) : (
        <div className="hc-v67-web__cols hc-web__cols">
          <div className="hc-v67-web__main">
            {queuedBanner}
            <ProCard title="What we ask">
              {asks}
              {terms}
            </ProCard>
          </div>
          <div className="hc-v67-web__side">
            {provisional && <ProCard>{checks}</ProCard>}
            <ProCard>{credits}</ProCard>
          </div>
        </div>
      )}
      {!done && (
        <div className="hc-pro-buttons">
          {provisional ? (
            queued ? (
              <Button onClick={backToToday}>Back to Today</Button>
            ) : (
              <Button onClick={() => setQueued(true)}>Join when checks pass</Button>
            )
          ) : (
            <Button onClick={join}>Join the beta</Button>
          )}
          {!queued && (
            <Button variant="secondary" onClick={decline}>
              Not now
            </Button>
          )}
        </div>
      )}
    </ProAppWebPage>
  );
}
