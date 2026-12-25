import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { CodeEntry } from '../../../components/CodeEntry/CodeEntry';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { setSignedInAs } from '../../prototype/accounts';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { getProPlan, ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V56-delete-account-vendor.css';

/** Legal-reviewed copy: web and phone word it differently; each as drawn */
const COPY = {
  web: {
    erase: 'Profile, portfolio, staff seats, bank and card details held by HouseCue, calendar links.',
    keep: 'Jobs, payouts, 1099s, disputes, compliance and background-check results, for the retention period counsel sets.',
  },
  mobile: {
    erase: 'Profile, portfolio, staff seats, bank and card details we hold, calendar links.',
    keep: 'Jobs, payouts, 1099s, disputes, compliance and background results, for legal, fraud and tax reasons.',
  },
};

/**
 * V56 Delete account (vendor) — Figma B11 mobile / web masters 211:44888 / 211:44889 (section 57:4375; not on the J2
 * journey page). P0, under Account: Settings' (V24) Delete account row opens it; breadcrumb "Account / Delete account"
 * and back go to V24. Legal-reviewed copy, as drawn per device.
 * Web: "Delete your business account", We erase / We keep, and why, the On Pro note, the emailed code, Deactivate instead
 * / Delete my account. Phone: the open-jobs note, We erase / We keep, and why, the code, Delete my account / Deactivate
 * instead.
 * The note's key states, on both: open obligations → the request is accepted and runs once they settle (the Pro Demo has
 * 2 booked jobs, as V24 says, so this shows by default; Figma draws it on the phone); On Pro → cancelled (shown when the
 * pro picked Pro at sign-up, or ?state=on-pro; Figma draws it on web). Delete my account needs the 6 digits. Then:
 * with open jobs, "Deletion request accepted" (copy written to the note) with a link to Jobs; with nothing open
 * (?state=nothing-open), done: signed out (?deleted=1), and the confirmation lists the kept records (the note). Deactivate instead
 * opens Settings with Deactivate account open (?deactivate=1).
 */
export default function DeleteAccountVendor(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;
  // Review change: the new pro has no open jobs, so no "2 jobs still open" banner and deleting runs at once (signed out,
  // the kept records listed); they used to see the Pro Demo's 2 open jobs and "Deletion request accepted"
  const newPro = useNewUser() === 'pro';
  const openJobs = state !== 'nothing-open' && !newPro;
  const onPro = state === 'on-pro' || getProPlan() === 'pro';
  const copy = mobile ? COPY.mobile : COPY.web;

  const [code, setCode] = useState('');
  const [params] = useSearchParams();
  const [result, setResult] = useState<'accepted' | 'deleted' | null>(params.get('deleted') === '1' ? 'deleted' : null);

  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const deactivate = () => navigate(`${screenPath('V24', 'pro')}?${from ? `from=${from}&` : ''}deactivate=1`);
  const remove = () => {
    if (openJobs) {
      setResult('accepted');
    } else {
      // Signed out: the confirmation has its own URL (no ?from=signin), which the shortcuts card counts as signed out
      setSignedInAs(null);
      setResult('deleted');
      navigate(`${screenPath('V56', 'pro')}?deleted=1`, { replace: true });
    }
  };
  const canDelete = code.length === 6;

  /* ---------------- Done: signed out, the kept records listed ---------------- */
  if (result === 'deleted') {
    const home = () => navigate(screenPath('C39', 'homeowner'));
    const body = (
      <div className="hc-v56-done">
        <Banner tone="success" title="Your account is deleted">
          You’re signed out. We erased {copy.erase.charAt(0).toLowerCase() + copy.erase.slice(1)}
        </Banner>
        <ProCard title="What we kept">
          <p className="hc-medium">{copy.keep}</p>
        </ProCard>
        {!mobile && (
          <div>
            <Button onClick={home}>Go to HouseCue</Button>
          </div>
        )}
      </div>
    );
    return mobile ? (
      <MobileShell header={{ title: 'Account deleted' }} bottom={<BottomActions primaryLabel="Go to HouseCue" onPrimary={home} />}>
        {body}
      </MobileShell>
    ) : (
      <WebShell layout="marketing" width="narrow">
        <h1 className="hc-h3">Account deleted</h1>
        {body}
      </WebShell>
    );
  }

  const accepted = result === 'accepted' && (
    <Banner tone="success" title="Deletion request accepted">
      It runs once your 2 open jobs settle, and we email you when it’s done. You can still sign in to finish them.{' '}
      <Link className="hc-v56-link hc-focus-ring" to={`${screenPath('V11', 'pro')}${keep}`}>
        See them in Jobs
      </Link>
    </Banner>
  );

  const jobsNote = openJobs && result === null && (
    <Banner tone="warning" title="2 jobs still open">
      Your request is accepted and runs after they settle.
    </Banner>
  );
  const proNote = onPro && result === null && (
    <Banner tone="warning" title="On Pro">
      Pro is cancelled with the account; remaining minimum months are not charged.
    </Banner>
  );

  const codeEntry = (
    <CodeEntry
      label="Enter the code we emailed you" required
      helper="6 digits · expires in 10 minutes"
      value={code}
      onValueChange={setCode}
      disabled={result !== null}
    />
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="account"
        appTitle="Delete account"
        onBack={() => navigate(settings)}
        bottom={
          result === null ? (
            <BottomActions
              primaryLabel="Delete my account"
              primaryDisabled={!canDelete}
              onPrimary={remove}
              secondaryLabel="Deactivate instead"
              onSecondary={deactivate}
            />
          ) : undefined
        }
      >
        <h1 className="hc-visually-hidden">Delete account</h1>
        {accepted}
        {jobsNote}
        {proNote}
        <section className="hc-v56-section">
          <h2 className="hc-large-bold">We erase</h2>
          <p className="hc-small hc-muted">{copy.erase}</p>
        </section>
        <section className="hc-v56-section">
          <h2 className="hc-large-bold">We keep, and why</h2>
          <p className="hc-small hc-muted">{copy.keep}</p>
        </section>
        {result === null && codeEntry}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="Delete your business account"
      subtitle="Personal data is erased; some records are kept by law"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={settings} current="Delete account" />}
    >
      {accepted}
      <div className="hc-v56-web__cols hc-web__cols">
        <div className="hc-web__col">
          <ProCard title="We erase">
            <p className="hc-medium">{copy.erase}</p>
          </ProCard>
          <ProCard title="We keep, and why">
            <p className="hc-medium">{copy.keep}</p>
          </ProCard>
        </div>
        {result === null && (
          <div className="hc-web__col">
            {jobsNote}
            {proNote}
            {codeEntry}
            <div className="hc-pro-buttons">
              <Button variant="secondary" onClick={deactivate}>
                Deactivate instead
              </Button>
              <Button disabled={!canDelete} onClick={remove}>
                Delete my account
              </Button>
            </div>
          </div>
        )}
      </div>
    </ProAppWebPage>
  );
}
