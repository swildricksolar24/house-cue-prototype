import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { ProCard } from './_pro-signup';
import './V51-vendor-account-recovery-request.css';

/**
 * V51 Vendor account recovery request — Figma B11 masters mobile 211:44880 / web 211:44881 (section 57:3235; J2 "Account
 * & subscription" step 11, 217:14768 / 217:16812). P0, signed out: for a pro who has lost both their email and phone
 * (the SMS code is recovery-only on V01). Web: signed-out top bar (Help, Log in), "Recover your business account · For
 * when you can't get an email code or a text-message code", Business name, EIN, License number, Last payout amount, New
 * email to use, Send request and the verification note. Phone: "Recover your account" app bar (back to sign in), the
 * "Lost your email and phone?" note, the four fields and Send request.
 * Fields start empty with placeholders (Pro Demo on the shortcuts panel fills the four with the Figma values); Send
 * request needs every field (and an email on web).
 * The note's key states: Form; Submitted (after Send: "Request sent", copy written to the note); ?state=verified
 * ("Verified → sign in": Log in opens sign in, C02 ?state=signin); ?state=not-verified (the details didn't match:
 * try again or contact Help); ?state=rate-limited (too many requests, Send disabled).
 * Review change: "(assumption)" dropped from the web note (a design note, as on V24).
 */
export default function VendorAccountRecoveryRequest(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const rateLimited = state === 'rate-limited';

  // Review change: the four fields start blank for everyone, with placeholders; the Figma values are the helper menu's
  // Pro Demo fill-in
  const [business, setBusiness] = useState('');
  const [ein, setEin] = useState('');
  const [license, setLicense] = useState('');
  const [payout, setPayout] = useState('');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  useDemoActions(
    state === 'verified' || sent
      ? []
      : [
          {
            label: 'Pro Demo',
            onClick: () => {
              setBusiness('Copperwick Pipe Co.');
              setEin('XX-XXX4821');
              setLicense('ROC 312845');
              setPayout('$361.80');
            },
          },
        ],
  );

  const signIn = `${screenPath('C02', 'homeowner')}?state=signin`;
  const help = `${screenPath('C32', 'homeowner')}?visitor=1`;
  const filled = [business, ein, license, payout].every((v) => v.trim() !== '');
  const emailOk = mobile || /\S+@\S+\.\S+/.test(email.trim());
  const canSend = filled && emailOk && !rateLimited && !sent;

  const result =
    state === 'verified' ? (
      <Banner tone="success" title="Your account is verified">
        Log in with {email.trim() || 'your new email'}. Other sessions were signed out and payouts are paused for 24 hours.
      </Banner>
    ) : state === 'not-verified' ? (
      <Banner tone="error" title="We couldn’t verify these details">
        They don’t match our records. Check them against your last payout and license, then send again, or contact Help.
      </Banner>
    ) : rateLimited ? (
      <Banner tone="warning" title="Too many requests">
        You can send another request in 1 hour. Requests already sent are still being checked.
      </Banner>
    ) : sent ? (
      <Banner tone="success" title="Request sent">
        A person checks your business details, usually within 1 business day.
        {email.trim() ? ` We’ll write to ${email.trim()}.` : ' We’ll contact you at the number on your license.'}
      </Banner>
    ) : null;

  const verified = state === 'verified';
  const fields = !verified && (
    <>
      <Input
        label="Business name" required
        placeholder="Your business"
        value={business}
        onValueChange={setBusiness}
        disabled={sent}
      />
      <Input label="EIN" required placeholder="XX-XXXXXXX" value={ein} onValueChange={setEin} disabled={sent} />
      <Input
        label="License number" required
        placeholder="e.g. ROC 312845"
        value={license}
        onValueChange={setLicense}
        disabled={sent}
      />
      <Input
        label="Last payout amount"
        type="number"
        placeholder="e.g. $361.80"
        value={payout}
        onValueChange={setPayout}
        disabled={sent}
      />
    </>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <MobileShell
        header={{ title: 'Recover your account', backTo: signIn }}
        bottom={
          verified ? (
            <BottomActions primaryLabel="Log in" onPrimary={() => navigate(signIn)} />
          ) : (
            <BottomActions primaryLabel="Send request" primaryDisabled={!canSend} onPrimary={() => setSent(true)} />
          )
        }
      >
        {result}
        {!result && (
          <Banner tone="info" title="Lost your email and phone?">
            A person checks your business details, usually within 1 business day.
          </Banner>
        )}
        {fields}
      </MobileShell>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <WebShell layout="onboarding" width="narrow">
      <div className="hc-v51-head">
        <h1 className="hc-h3">Recover your business account</h1>
        <p className="hc-medium hc-muted">For when you can’t get an email code or a text-message code</p>
      </div>
      {result}
      <ProCard>
        {fields}
        {!verified && (
          <Input
            label="New email to use" required
            type="email"
            placeholder="you@yourbusiness.com"
            value={email}
            onValueChange={setEmail}
            disabled={sent}
          />
        )}
        <div>
          {verified ? (
            <Button onClick={() => navigate(signIn)}>Log in</Button>
          ) : (
            <Button disabled={!canSend} onClick={() => setSent(true)}>
              Send request
            </Button>
          )}
        </div>
        <p className="hc-small hc-muted">
          Once verified, other sessions are signed out and payouts pause for 24 hours.
          {state === 'not-verified' && (
            <>
              {' '}
              <Link className="hc-v51-link hc-focus-ring" to={help}>
                Contact Help
              </Link>
            </>
          )}
        </p>
      </ProCard>
    </WebShell>
  );
}
