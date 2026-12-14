import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { ProCard, ProKeyValues } from './_pro-signup';
import './V48-web-payout-setup.css';

type Setup = 'none' | 'verifying' | 'done' | 'abandoned';

/** Review change: what the new pro reads in place of a job's amounts: nothing waiting, and how payouts work */
const NEW_PRO_ROWS = [
  { key: 'Waiting for you', value: '$0.00' },
  { key: 'Fee', value: '5% of job value' },
  { key: 'Held', value: '10% for 30 days' },
];

/**
 * V48 Web payout setup — Figma B11 masters mobile 211:44874 / web 211:44875 (section 57:2718; J2 Payout 217:9567 /
 * 217:10492). P0, web (390 + 1440), no app: a pro outside the network who won a job (the web quote form, V30) opens it
 * from a texted link, so it's signed out (public top bar on web; on the phone, no tab bar). The note: payout setup
 * (payments partner onboarding + W-9) before any payout; funds held until it's done; support follows up.
 * Figures as drawn, the same math as V10 and V16: job total $373, fee 5% of job value $294 (the $79 trip fee is
 * excluded) −$14.70, 10% held for 30 days −$37.30, paid after sign-off $321.00.
 * Web: "Get paid for your HouseCue job" with the breakdown, Continue to payments partner and the partner note. Phone:
 * "Get paid" with the amounts sentence, Job / Paid after sign-off / Fee, the held note, Continue to payments partner.
 * The payments partner is outside HouseCue: Continue stands in for coming back from it, so it shows the next key state.
 * Key states (the note; not drawn, copy written to it): Not set up (shown), ?state=verifying (Verification in progress),
 * ?state=done (Done → paid on schedule), ?state=abandoned (Abandoned → support follows up; Continue resumes).
 * Review changes: the phone's back arrow is dropped (it opens from a text, there's nothing to go back to); the web top
 * bar is the shared public one (Figma draws English ▾ / Help / Log in).
 */
export default function WebPayoutSetup(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const mobile = device === 'mobile';
  const initial = screenState as string;
  const [setup, setSetup] = useState<Setup>(
    initial === 'verifying' || initial === 'done' || initial === 'abandoned' ? initial : 'none',
  );
  const proceed = () => setSetup('verifying');
  const showContinue = setup === 'none' || setup === 'abandoned';
  // Review change: the new pro has no finished job, so no money is waiting: the same page and payout setup, with no
  // amounts ("Nothing is waiting yet"); they used to see the Pro Demo's water heater repair and its $321.00 / $37.30
  const newPro = useNewUser() === 'pro';

  const status = newPro ? (
    setup === 'verifying' ? (
      <Banner tone="info" title="Verification in progress">
        Our payments partner is checking your identity, bank account and W-9. This usually takes 1–2 business days.
      </Banner>
    ) : setup === 'done' ? (
      <Banner tone="success" title="Payout set up">
        Once you finish a job, you’re paid on the standard schedule (Fridays) after sign-off.
      </Banner>
    ) : setup === 'abandoned' ? (
      <Banner tone="warning" title="Payout setup isn’t finished">
        HouseCue support will follow up by text and email to help you finish.
      </Banner>
    ) : null
  ) : setup === 'verifying' ? (
      <Banner tone="info" title="Verification in progress">
        Our payments partner is checking your identity, bank account and W-9. This usually takes 1–2 business days. Your
        $321.00 is held until it’s done.
      </Banner>
    ) : setup === 'done' ? (
      <Banner tone="success" title="Payout set up">
        $321.00 is paid on the standard schedule (Fridays) after sign-off. The $37.30 held releases after 30 days.
      </Banner>
    ) : setup === 'abandoned' ? (
      <Banner tone="warning" title="Payout setup isn’t finished">
        Your $321.00 is held. HouseCue support will follow up by text and email to help you finish.
      </Banner>
    ) : null;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <MobileShell
        header={{ title: 'Get paid', showBack: false }}
        bottom={showContinue ? <BottomActions primaryLabel="Continue to payments partner" onPrimary={proceed} /> : undefined}
      >
        <h1 className="hc-visually-hidden">Get paid</h1>
        {status}
        {newPro ? (
          <>
            {setup === 'none' && (
              <p className="hc-medium">
                Nothing is waiting yet. Verify your identity and add a bank account now, so you’re paid after your first job.
              </p>
            )}
            <ProKeyValues rows={NEW_PRO_ROWS} />
          </>
        ) : (
          <>
            {setup === 'none' && (
              <p className="hc-medium">
                To receive $321.00 now and $37.30 after 30 days, verify your identity and add a bank account.
              </p>
            )}
            <ProKeyValues
              rows={[
                { key: 'Job', value: 'Water heater repair' },
                { key: 'Paid after sign-off', value: '$321.00' },
                { key: 'Fee', value: '5% of job value' },
              ]}
            />
            {setup !== 'done' && <p className="hc-small hc-muted">Funds are held until payout setup is done.</p>}
          </>
        )}
      </MobileShell>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <WebShell layout="marketing" width="narrow">
      <header className="hc-v48-head">
        <h1 className="hc-h3">{newPro ? 'Get paid for your HouseCue jobs' : 'Get paid for your HouseCue job'}</h1>
        <p className="hc-medium hc-muted">
          {newPro ? 'No app needed · nothing is waiting yet' : 'No app needed · funds are held until setup is done'}
        </p>
      </header>
      {status}
      <ProCard>
        {newPro ? (
          <>
            {setup === 'none' && (
              <p className="hc-medium">
                You haven’t finished a HouseCue job yet, so no money is waiting. Set up payouts now, so you’re paid after
                your first job.
              </p>
            )}
            <ProKeyValues rows={NEW_PRO_ROWS} />
          </>
        ) : (
          <ProKeyValues
            rows={[
              { key: 'Job', value: 'Water heater repair · Nov 20' },
              { key: 'Job total', value: '$373' },
              { key: 'Fee (5% of job value $294)', value: '−$14.70' },
              { key: 'Held 10% for 30 days', value: '−$37.30' },
              { key: 'Paid after sign-off', value: '$321.00' },
            ]}
          />
        )}
        {showContinue && (
          <div>
            <Button onClick={proceed}>Continue to payments partner</Button>
          </div>
        )}
        <p className="hc-small hc-muted">Identity, bank account and W-9 are handled by our payments partner.</p>
      </ProCard>
    </WebShell>
  );
}
