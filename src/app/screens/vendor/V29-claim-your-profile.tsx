import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { CodeEntry } from '../../../components/CodeEntry/CodeEntry';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath, stepPath } from '../../prototype/journeys';
import { getNewProBusiness, NEW_PEOPLE, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import { ProCard, ProCol, ProCols, ProWebPage, useProFrom } from './_pro-signup';
import './V29-claim-your-profile.css';

type MatchId = 'copperwick' | 'sonoran';
type Method = 'sms' | 'email' | 'license';

/** Matches in the Vendor Network. Copperwick is the sample pro (data/sample.ts `pro`) */
const MATCHES: Record<
  MatchId,
  { name: string; description: string; trades: string; areas: string; proof: string; phone: string; email: string; license: string }
> = {
  copperwick: {
    name: 'Copperwick Pipe Co.',
    description: 'Plumbing, Water heaters · Tucson, Oro Valley, Marana · ★ 4.7 (212)',
    trades: 'Plumbing · Water heaters',
    areas: 'Tucson, Oro Valley, Marana',
    proof: '★ 4.7 · 212 Google reviews · License ROC 312845',
    phone: '520-•••-••42',
    email: 'office@sonoranpipe.example',
    license: 'ROC 312845',
  },
  sonoran: {
    name: 'Sonoran Plumbing & Drain',
    description: 'Plumbing · Phoenix · ★ 4.2 (48)',
    trades: 'Plumbing',
    areas: 'Phoenix',
    proof: '★ 4.2 · 48 Google reviews · License ROC 298114',
    phone: '602-•••-••34',
    email: 'office@sonoranplumbingdrain.example',
    license: 'ROC 298114',
  },
};

/**
 * Review change: the new pro's own listing, in Copperwick's place: the business they typed at sign-up (or Hill Valley
 * Plumbing), their own business phone (masked the same way) and email, no reviews yet, an invented license
 */
function newProMatch(): (typeof MATCHES)[MatchId] {
  const name = getNewProBusiness() ?? NEW_PEOPLE.pro.business ?? 'Hill Valley Plumbing';
  const [area = '520', , line = '0172'] = NEW_PEOPLE.pro.phone.split('-');
  return {
    name,
    description: 'Plumbing · Tucson · no reviews yet',
    trades: 'Plumbing',
    areas: 'Tucson',
    proof: 'No reviews yet · License ROC 327716',
    phone: `${area}-•••-••${line.slice(-2)}`,
    email: NEW_PEOPLE.pro.email,
    license: 'ROC 327716',
  };
}

/** The note's outcomes (?state=), each a banner with what happens next */
type Outcome = 'no-match' | 'cant-verify' | 'already-claimed' | 'removed' | 'unqualified';
const OUTCOMES: Outcome[] = ['no-match', 'cant-verify', 'already-claimed', 'removed', 'unqualified'];

/**
 * V29 Claim your profile — Figma W2 mobile / web masters 296:3310 / 296:3510 (instances 211:17589 / 211:17590, section
 * 48:1522). Signed out, before sign-up: opened from V27's Claim your profile (web) / Claim your business profile (phone).
 * Web: onboarding top bar, "Is this your business?", the Tucson note, Matches in the Vendor Network (Copperwick Pipe Co.,
 * Sonoran Plumbing & Drain, None of these), Verify you own it (text a code, email a code, upload your license), Send code
 * and "Can't verify? …". Phone: one match card ("Match"), the same three ways to verify, Send code and "None of these is
 * my business". Breadcrumb "For pros / Join as a pro / Is this your business?"; the phone's back goes to V27.
 * Flow: Send code shows a 6-digit code entry (sent to the business phone or email: an ownership check, not sign-in);
 * Verify, Upload your license (uploaded in the License step) or None of these continue to V01 Sign up, keeping ?from=.
 * The note's key states (?state=): no-match → start a new application; cant-verify (also "Can't verify?") → claim sent to
 * admin review, setup continues; already-claimed → support dispute (V28 Help), setup blocked; removed → not accepted,
 * appeal (V39); unqualified → what to fix (license expired).
 * Review changes: no "1 of 8" (claiming is not one of the 10 sign-up steps; the counter starts at V01); Copperwick's
 * business phone reads 520-•••-••42, the sample pro's business phone (Figma: 602-•••-••34, now Sonoran's, with an
 * invented email and license for Sonoran); the verify ways follow the picked match; the phone's "None of these is my
 * business" is a link under the card.
 */
export default function ClaimYourProfile(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const signUp = () => navigate(`${screenPath('V01', 'pro')}${keep}`);
  // Review change: the new pro's match is their own business (name, masked phone, email, license; no reviews yet), on
  // the phone's Match card and as the first web match; they used to see the Pro Demo's Copperwick Pipe Co. with
  // office@sonoranpipe.example. Sonoran Plumbing & Drain stays as the second web match
  const matches = useNewUser() === 'pro' ? { ...MATCHES, copperwick: newProMatch() } : MATCHES;

  const [match, setMatch] = useState<MatchId | 'none'>('copperwick');
  const [method, setMethod] = useState<Method>('sms');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [toReview, setToReview] = useState(false);

  const outcome: Outcome | null = toReview ? 'cant-verify' : OUTCOMES.includes(screenState as Outcome) ? (screenState as Outcome) : null;
  const picked = matches[match === 'none' ? 'copperwick' : match];

  const pickMatch = (m: MatchId | 'none') => {
    setMatch(m);
    setSent(false);
    setCode('');
  };
  const pickMethod = (m: Method) => {
    setMethod(m);
    setSent(false);
    setCode('');
  };

  /* Main button: Send code → Verify (6 digits); Continue for the license; Start a new application for None of these */
  const main =
    match === 'none'
      ? { label: 'Start a new application', onClick: signUp, disabled: false }
      : method === 'license'
        ? { label: 'Continue', onClick: signUp, disabled: false }
        : sent
          ? { label: 'Verify', onClick: signUp, disabled: code.length < 6 }
          : { label: 'Send code', onClick: () => setSent(true), disabled: false };

  const tucsonNote = (
    <Banner tone="info">
      Tucson leads start when Tucson booking opens after our Phoenix beta. Until then you can rate Phoenix proof photos for fee
      credits.
    </Banner>
  );

  /* ---------- The note's outcomes ---------- */
  const outcomes: Record<Outcome, { tone: 'info' | 'warning' | 'error'; title: string; body: string; action: string; go: () => void }> = {
    'no-match': {
      tone: 'info',
      title: 'No match in the Vendor Network',
      body: 'We didn’t find your business. Start a new application; it takes about 10 minutes.',
      action: 'Start a new application',
      go: signUp,
    },
    'cant-verify': {
      tone: 'info',
      title: 'Claim sent to review',
      body: `We couldn’t verify that you own ${picked.name}, so our team reviews your claim within 1 business day. Keep setting up meanwhile.`,
      action: 'Continue',
      go: signUp,
    },
    'already-claimed': {
      tone: 'error',
      title: 'Already claimed',
      body: `${picked.name} is already claimed by another account. Contact support to dispute it; setup stays paused until it’s resolved.`,
      action: 'Contact support',
      go: () => navigate(`${screenPath('V28', 'pro')}?${[from ? `from=${from}` : '', 'via=claim'].filter(Boolean).join('&')}`),
    },
    removed: {
      tone: 'error',
      title: 'Not accepted',
      body: `${picked.name} was removed from the Vendor Network and can’t be claimed. If you think that’s wrong, you can appeal.`,
      action: 'Appeal',
      go: () => navigate(`${screenPath('V39', 'pro')}${keep}`),
    },
    unqualified: {
      tone: 'warning',
      title: 'License expired',
      body: `License ${picked.license} expired on Oct 31, 2026. Renew it with the Arizona ROC, then start your application.`,
      action: 'Start a new application',
      go: signUp,
    },
  };
  const result = outcome && outcomes[outcome];
  const resultBanner = result && (
    <Banner tone={result.tone} title={result.title}>
      {result.body}
    </Banner>
  );

  const methods = (
    <div className="hc-pro-options" role="radiogroup" aria-label="Verify you own it">
      <OptionCard title={`Text a code to ${picked.phone}`} description="Business phone on file" selected={method === 'sms'} onClick={() => pickMethod('sms')} />
      <OptionCard title="Code to the business email" description={`${picked.email}, on file`} selected={method === 'email'} onClick={() => pickMethod('email')} />
      <OptionCard title="Upload your license" description={`Must match license ${picked.license}`} selected={method === 'license'} onClick={() => pickMethod('license')} />
    </div>
  );
  const codeEntry = sent && method !== 'license' && (
    <CodeEntry
      label="Enter the 6-digit code" required
      helper={`Sent to ${method === 'sms' ? picked.phone : picked.email}`}
      value={code}
      onValueChange={setCode}
      autoFocus
    />
  );
  const licenseNote = method === 'license' && <p className="hc-small hc-muted">You upload it in the License step.</p>;
  const cantVerify = (
    <p className="hc-small hc-muted">
      <button type="button" className="hc-v29-link hc-focus-ring" onClick={() => setToReview(true)}>
        Can’t verify?
      </button>{' '}
      We send your claim to review and you keep setting up meanwhile.
    </p>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    let body: ReactNode;
    let bottom: ReactNode;
    if (result) {
      body = (
        <>
          {tucsonNote}
          {resultBanner}
        </>
      );
      bottom = <BottomActions primaryLabel={result.action} onPrimary={result.go} />;
    } else {
      body = (
        <>
          <p className="hc-medium">We found a match in the HouseCue Vendor Network.</p>
          {tucsonNote}
          <ProCard title={matches.copperwick.name} aside={<StatusPill label="Match" tone="success" />}>
            <p className="hc-medium">{matches.copperwick.trades}</p>
            <p className="hc-medium">{matches.copperwick.areas}</p>
            <p className="hc-small hc-muted">{matches.copperwick.proof}</p>
          </ProCard>
          <h2 className="hc-large-bold">Verify you own it</h2>
          {methods}
          {codeEntry}
          {licenseNote}
          {cantVerify}
          <p className="hc-medium">
            <button type="button" className="hc-v29-link hc-focus-ring" onClick={signUp}>
              None of these is my business
            </button>
          </p>
        </>
      );
      bottom = <BottomActions primaryLabel={main.label} onPrimary={main.onClick} primaryDisabled={main.disabled} />;
    }
    return (
      <MobileShell
        className="hc-pro-mobile hc-v29"
        header={{ title: 'Is this your business?', onBack: () => navigate(`${stepPath('pro-sign-up', 1, 'pro')}${keep}`) }}
        bottom={bottom}
      >
        <h1 className="hc-visually-hidden">Is this your business?</h1>
        {body}
      </MobileShell>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProWebPage title="Is this your business?" subtitle="Claiming fills in your trades, areas and license for you." className="hc-v29">
      {tucsonNote}
      {result ? (
        <div className="hc-v29-result">
          {resultBanner}
          <div className="hc-pro-buttons">
            <Button onClick={result.go}>{result.action}</Button>
          </div>
        </div>
      ) : (
        <ProCols>
          <ProCol>
            <ProCard title="Matches in the Vendor Network">
              <div className="hc-pro-options" role="radiogroup" aria-label="Matches in the Vendor Network">
                {(Object.keys(matches) as MatchId[]).map((id) => (
                  <OptionCard key={id} title={matches[id].name} description={matches[id].description} selected={match === id} onClick={() => pickMatch(id)} />
                ))}
                <OptionCard title="None of these" description="Start a new application" selected={match === 'none'} onClick={() => pickMatch('none')} />
              </div>
            </ProCard>
          </ProCol>
          <ProCol>
            {match !== 'none' && (
              <ProCard title="Verify you own it">
                {methods}
                {codeEntry}
                {licenseNote}
              </ProCard>
            )}
            <div className="hc-pro-buttons">
              <Button disabled={main.disabled} onClick={main.onClick}>
                {main.label}
              </Button>
            </div>
            {match !== 'none' && cantVerify}
          </ProCol>
        </ProCols>
      )}
    </ProWebPage>
  );
}
