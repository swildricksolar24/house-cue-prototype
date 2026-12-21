import { useEffect, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { legalPdf } from '../../data/legal';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { demoAccount, landlordDemoAccount, proDemoAccount, sampleInvites, tenantDemoAccount } from '../../data/sample';
import { clearPendingInvite, completePendingInvite, setSignedInAs, useAccounts } from '../../prototype/accounts';
import { getActiveUser, screenPath, stepPath } from '../../prototype/journeys';
import { acceptTenantInvite, getTenantInvite, signInTenantDemo, tenantInviteDetails } from '../../prototype/tenantInvite';
import { useDemoActions, VERIFY_CODE } from '../../prototype/DemoTools';
import { openDemoUser } from '../../prototype/demoUser';
import { isNewUser, NEW_PEOPLE, NEW_USER_LABEL, resetNewUser, saveNewOwnerProfile, startNewUser } from '../../prototype/newUser';
import { useFlow } from '../../prototype/flow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { LANDLORD_STEPS, OnboardingStepper, TENANT_STEPS, TextLink, WebCard, WebStepHeader } from './_onboarding';
import appleLogo from './assets/c02-apple.png';
import googleLogo from './assets/c02-google.png';
import './C02-sign-up.css';

type Stage = 'email' | 'code';
type Mode = 'signup' | 'signin';

/**
 * C02 Sign up / sign in — Figma mobile 215:11597 (email step), web 215:14016 (code step with a wrong-code error).
 * Both steps exist on both layouts and both start on the email step: Send code → code step; Verify → next journey step.
 *
 * Review change (prototype Figma flow, file 1uysjkCuc5ZiNIocKmdKFg "C02 Sign in"): returning users get a sign-in mode
 * (?state=signin, or "I have an account"): "Welcome back", email only, no step counter; Verify goes to Home (C08).
 * Continue with Apple / Google skips the email code on sign in (→ Home); on the homeowner and landlord sign-up it fills in the email.
 *
 * Review change (shorter onboarding, Option A): the homeowner sign-up is step 1 of 3 (review change: of 4, with Profile, C94) and carries the agreements as one
 * line under the form (Terms, how disputes work, Privacy Policy → X08); the separate Agreements step (C41) is gone.
 * The landlord sign-up keeps 6 steps and its C41 step.
 *
 * Review change (signed-out gaps): email mistakes are caught on Send code. Signing in with an email that has no account
 * shows "No account with that email" (+ Create an account); signing up with an email that already has one shows "You
 * already have an account" (+ Sign in instead). In the prototype the one existing account is the demo account
 * (marty@example.com); the sign-up demo fills a new email. Branch states: ?state=no-account, ?state=email-taken.
 * "Can't sign in?" opens Account recovery (C52); the agreement line opens the legal PDFs.
 *
 * Review change (invites): after Accept invite (prototype shortcuts) sign in shows a note about the invite on top, and
 * signing in goes to Choose an account (/accounts) with the new account added, instead of Home.
 */
/**
 * The existing account per journey (sign in works only with it) and the email the sign-up demo fills in. Review change:
 * the landlord sign-up / sign in uses its own demo person, Biff Tannen (biff@example.com), not Marty.
 */
const ACCOUNTS = {
  // Review change: the new users' emails are their own people's (prototype/newUser.ts), e.g. Lorraine Baines
  homeowner: { demo: demoAccount, newEmail: NEW_PEOPLE.homeowner.email, label: 'Homeowner Demo' },
  landlord: { demo: landlordDemoAccount, newEmail: NEW_PEOPLE.landlord.email, label: 'Landlord Demo' },
  // Review change: Tenant Demo (Marvin Berry) signs in on the tenant's sign in (/tenant/…)
  tenant: { demo: tenantDemoAccount, newEmail: NEW_PEOPLE.tenant.email, label: 'Tenant Demo' },
  // Pro Demo (Jordan Diaz, Copperwick Pipe Co.) signs in on the pro's sign in (/pro/onboarding/2)
  pro: { demo: proDemoAccount, newEmail: NEW_PEOPLE.pro.email, label: 'Pro Demo' },
};
type AccountKey = keyof typeof ACCOUNTS;
const ACCOUNT_KEYS = Object.keys(ACCOUNTS) as AccountKey[];
/** Review change: which demo account an email belongs to (Landlord, Homeowner or Tenant Demo), if any */
const demoFor = (email: string) => ACCOUNT_KEYS.find((k) => ACCOUNTS[k].demo.email.toLowerCase() === email.trim().toLowerCase());

export default function SignUp(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  // Both layouts start on the email step (review decision). The Figma web frame's
  // "That code didn't match" state is the Error state (?state=error): code step, wrong code entered.
  const wrongCode = screenState === 'error';
  const [mode, setMode] = useState<Mode>(['signin', 'no-account'].includes(screenState as string) ? 'signin' : 'signup');
  const signIn = mode === 'signin';
  // Homeowner onboarding is 3 steps with the agreement line here; the landlord sign-up keeps its 6 steps and C41
  const shortFlow = flow.journey.slug === 'onboarding';
  // Review change: the landlord sign-up counts 4 steps (sign up, language, agreements, your home); it said "of 6" but
  // has no step 5 or 6 (the address step goes on to Add property)
  const total = shortFlow ? 4 : flow.journey.slug === 'landlord-portfolio' ? 4 : 6;
  const landlordSignUp = flow.journey.slug === 'landlord-portfolio';
  const tenantSignIn = getActiveUser() === 'tenant';
  const routeKey: AccountKey =
    flow.journey.slug === 'landlord-portfolio' ? 'landlord' : tenantSignIn ? 'tenant' : getActiveUser() === 'pro' ? 'pro' : 'homeowner';
  const account = ACCOUNTS[routeKey];
  const EXISTING_EMAIL = account.demo.email;
  const NEW_EMAIL = account.newEmail;
  const [stage, setStage] = useState<Stage>(wrongCode ? 'code' : 'email');
  const branch = screenState as string;
  // Email mistakes caught on Send code: 'unknown' (sign in, no account) or 'taken' (sign up, account exists)
  const [emailError, setEmailError] = useState<null | 'unknown' | 'taken'>(
    branch === 'no-account' ? 'unknown' : branch === 'email-taken' ? 'taken' : null,
  );
  // Review change: every user starts with the email blank, also the tenant the landlord invited (was the invite's email
  // filled in); the helper menu's fill-ins fill it (New tenant: the invite's email and their mobile)
  const [email, setEmail] = useState(
    branch === 'no-account' ? 'marty@exmaple.com' : branch === 'email-taken' ? EXISTING_EMAIL : '',
  );
  // Review change: the Current <role> buttons (Who uses HouseCue) open this sign in with ?demo=1 and the New <role>
  // buttons the sign-up with ?demo=new. Review change: neither fills anything in any more: the form starts blank and you
  // choose the fill-in from the helper menu (was the account's email, or the new person's email and phone, filled in)
  const [params] = useSearchParams();
  const demo = params.get('demo');
  const [phone, setPhone] = useState('');
  useEffect(() => {
    if (demo !== '1' && demo !== 'new') return;
    setMode(demo === 'new' ? 'signup' : 'signin');
    setStage('email');
    setEmail('');
    setPhone('');
    setEmailError(null);
    setCode('');
    setCodeError(false);
  }, [demo]);
  const [code, setCode] = useState(wrongCode ? '482913' : '');
  const [codeError, setCodeError] = useState(wrongCode);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  // Review change: an invite accepted from the prototype shortcuts waits for this sign-in (prototype/accounts.ts)
  const { pending, invitee } = useAccounts();
  const invite = pending && signIn ? (invitee ? tenantInviteDetails() : sampleInvites[pending]) : null;
  // Review change: the tenant joining from the landlord's invite is new here, so they give a mobile number too (for
  // account recovery), like the homeowner and landlord sign-up
  const askPhone = !signIn || !!(invite && invitee);
  // Review decision: Send code stays disabled until the required fields are filled in (sign in only asks for email)
  const phoneOk = phone.replace(/\D/g, '').length >= 10;
  const canSend = emailOk && (!askPhone || phoneOk);
  // Review change: email and phone are marked required (* after the label, native required) and say what's missing
  // once you leave the field empty or incomplete
  const [touched, setTouched] = useState({ email: false, phone: false });
  const emailFieldError =
    touched.email && !emailOk ? (email.trim() ? 'Enter a valid email, like name@example.com' : 'Enter your email') : undefined;
  const phoneFieldError =
    touched.phone && !phoneOk ? (phone.trim() ? 'Enter a 10-digit phone number' : 'Enter your phone number') : undefined;
  const { addHome } = useCurrentHome();
  const navigate = useNavigate();

  /**
   * Signed in or verified: sign up carries on with onboarding, sign in goes Home (Portfolio for landlords). With an
   * invite waiting, sign in adds its account and goes to Choose an account instead.
   */
  const done = () => {
    // Review change: the tenant the landlord invited signed in: they're a tenant now (Active on the landlord's pages) and
    // go on to the tenant welcome (C83), consents and their Home
    if (invite && invitee) {
      acceptTenantInvite();
      clearPendingInvite();
      return navigate(stepPath('tenant', 1));
    }
    // Review change: signing in goes to the home of the account whose email you used: the demo account picked on the
    // prototype panel (Landlord → Portfolio, Homeowner → Home, Tenant → the tenant's Home), whichever sign in you're on
    const who: AccountKey = (signIn && !invite && demoFor(email)) || routeKey;
    if (signIn && !invite && who === 'tenant') {
      signInTenantDemo();
      return navigate(stepPath('tenant', 3));
    }
    // Pro Demo (Jordan Diaz): signs in to the pro's home, V08 Today (review change: was the Go-live checklist, V07)
    if (signIn && !invite && who === 'pro') {
      setSignedInAs('pro');
      return navigate(`${screenPath('V08', 'pro')}?from=signin`);
    }
    if (signIn && !invite) {
      setSignedInAs(who === 'landlord' ? 'landlord' : 'homeowner');
      return navigate(screenPath(who === 'landlord' ? 'C79' : 'C08', who));
    }
    // A new pro signs up on V01 (Join HouseCue as a pro), not on this page
    if (routeKey === 'pro') return navigate(stepPath('pro-sign-up', 2));
    // Review change: remember who signed in (Choose an account shows it at the top): Biff on the landlord journey,
    // Marty otherwise
    setSignedInAs(flow.journey.slug === 'landlord-portfolio' ? 'landlord' : 'homeowner');
    // Review change: signing up makes this tab the new homeowner or landlord (prototype/newUser.ts): their pages start
    // empty instead of showing Marty's or Biff's
    if (!signIn && !invite) {
      const role = flow.journey.slug === 'landlord-portfolio' ? 'landlord' : 'homeowner';
      // Review change: a new sign-up starts fresh (nothing kept from an earlier new homeowner or landlord)
      resetNewUser(role);
      startNewUser(role);
      // Review change: the new homeowner's email and phone, for Your profile (C94) and Account's Profile card
      if (role === 'homeowner') saveNewOwnerProfile({ email: email.trim(), phone: phone.trim() });
    }
    if (invite) {
      const joined = completePendingInvite();
      if (joined?.home) addHome(joined.home);
      return navigate('/accounts');
    }
    return signIn ? flow.go(flow.journey.slug === 'landlord-portfolio' ? 'C79' : 'C08') : flow.goNext();
  };
  const switchMode = (m: Mode) => {
    setMode(m);
    setStage('email');
    setCode('');
    setCodeError(false);
    setEmailError(null);
  };
  const changeEmail = (v: string) => {
    setEmail(v);
    setEmailError(null);
  };
  /** Send code: catch "no account" (sign in) and "already have an account" (sign up) before the code step */
  const sendCode = () => {
    // Review change: every demo account's email is a known account (the panel can pick any of them)
    const known = email.trim().toLowerCase() === EXISTING_EMAIL || !!demoFor(email);
    // An invite creates the account, so any email works while one waits
    if (signIn && !known && !invite) return setEmailError('unknown');
    if (!signIn && known) return setEmailError('taken');
    setStage('code');
  };
  // Review change: a pro's "Can't sign in?" opens the pro account recovery request (V51); everyone else's C52
  const recover = () => (routeKey === 'pro' ? navigate(screenPath('V51', 'pro')) : flow.go('C52'));

  // Prototype shortcuts (not in Figma), like hub360: fill in the demo account / demo code.
  // Review change (prototype): any 6 digits verify (was only the demo code 123456, which nobody could know). The
  // "That code didn't match" state is still shown by ?state=error (the prototype bar's state menu).
  const verify = () => (code.length === 6 ? done() : setCodeError(true));
  // Review change: on the email step every demo account on the panel works, following the panel's New user / Current
  // user choice. Current user: sign in with that account's email (switching to sign in if needed). New user: this
  // page's own role switches to sign up with a new email and the demo phone; another role (and always Pro and Tenant,
  // who don't sign up here) goes to that role's sign-up. On the code step the panel has one button, Fill in 6-digit code: it
  // fills in the code; the page's Verify then signs in as the account whose email you used.
  // Review change: all eight users of the panel are listed here. A new user of this page's role fills in the sign-up
  // (their own email and phone); a new user of another role (and always the new pro and tenant) goes to that role's
  // sign-up. A demo account fills in its sign in.
  useDemoActions(
    stage === 'email'
      ? // Review change: no landlord sign-up any more (rentals are on the home account): the landlord's fill-ins show only
        // on the old landlord journey's own sign-in, kept as a reference
        ACCOUNT_KEYS.filter((k) => k !== 'landlord' || routeKey === 'landlord').flatMap((k) => {
          const a = ACCOUNTS[k];
          return [
            {
              label: NEW_USER_LABEL[k],
              onClick: () => {
                // Review change: on the new tenant's invite sign-in, New tenant fills in the invite's email and their
                // mobile number (the email starts blank)
                if (k === 'tenant' && invitee && isNewUser('tenant')) {
                  changeEmail(getTenantInvite().email);
                  return setPhone(NEW_PEOPLE.tenant.phone);
                }
                if (k !== routeKey || k === 'pro' || k === 'tenant') return navigate(openDemoUser(k, 'new'));
                setMode('signup');
                changeEmail(NEW_PEOPLE[k].email);
                setPhone(NEW_PEOPLE[k].phone);
              },
            },
            {
              label: a.label,
              onClick: () => {
                setMode('signin');
                changeEmail(a.demo.email);
                setPhone(a.demo.phone);
              },
            },
          ];
        })
      : [
          {
            label: VERIFY_CODE,
            onClick: () => {
              // Review change: only fills in the code; the page's Verify signs in
              setCode(account.demo.code);
              setCodeError(false);
            },
          },
        ],
  );

  // Review change: the tenant joining from the landlord's invite is new here, so not "Welcome back"
  const tenantJoin = !!(invite && invitee);
  const title = tenantJoin ? 'Create your account' : signIn ? 'Welcome back' : 'Create your account';
  const intro = tenantJoin
    ? `${invite.from} invited you with this email. Add your phone number and we’ll email you a code. No password needed.`
    : signIn
      ? 'Sign in with the account you used before. No password needed.'
      : 'Use an account you already have, or sign in with your email. No password needed.';

  // Review change: on the homeowner and landlord Create your account, Continue with Apple / Google fills in the email
  // (the new person's, as the account would share it) and stays on the page for the mobile number and Send code; they
  // went straight on to the next step. Sign in (and the tenant's invite sign-in) still skip the email code.
  const onSocial = !signIn && (shortFlow || landlordSignUp) ? () => changeEmail(NEW_EMAIL) : done;
  const social = (
    <>
      <Button variant="secondary" fullWidth onClick={onSocial}>
        <span className="hc-c02-social">
          <img src={appleLogo} alt="" width={23} height={19} className="hc-c02-social__apple" />
          Continue with Apple
        </span>
      </Button>
      <Button variant="secondary" fullWidth onClick={onSocial}>
        <span className="hc-c02-social">
          <img src={googleLogo} alt="" width={19} height={19} />
          Continue with Google
        </span>
      </Button>
    </>
  );

  const emailFields = (
    <>
      <Input
        label="Email"
        type="email"
        placeholder="name@example.com"
        value={email}
        onValueChange={changeEmail}
        required
        error={emailFieldError}
        onBlur={() => setTouched((t) => ({ ...t, email: true }))}
      />
      {emailError === 'unknown' && (
        <div className="hc-c02-email-error">
          <Banner tone="error" title="No account with that email">
            Check the spelling, or create a new account with this email.
          </Banner>
          <Button variant="secondary" fullWidth onClick={() => switchMode('signup')}>
            Create an account
          </Button>
        </div>
      )}
      {emailError === 'taken' && (
        <div className="hc-c02-email-error">
          <Banner tone="warning" title="You already have an account">
            {email} is already registered. Sign in instead, or use a different email.
          </Banner>
          <Button variant="secondary" fullWidth onClick={() => switchMode('signin')}>
            Sign in instead
          </Button>
        </div>
      )}
      {/* Review change: "Phone number" (was "Mobile number") */}
      {askPhone && (
        <Input
          label="Phone number (for account recovery)"
          type="phone"
          value={phone}
          onValueChange={setPhone}
          required
          error={phoneFieldError}
          onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
        />
      )}
      <p className="hc-small hc-muted">
        {!askPhone
          ? 'We’ll email you a 6-digit code.'
          : 'We’ll email you a 6-digit code. Your phone number is only used to text a backup code if you lose access to your email.'}
      </p>
    </>
  );

  const codeBlock = (
    <>
      <Input
        label="6-digit code"
        hideLabel
        type="code"
        size="large"
        value={code.split('').join(' ')}
        onValueChange={(v) => {
          setCode(v.replace(/\D/g, '').slice(0, 6));
          setCodeError(false);
        }}
      />
      {codeError && (
        <Banner tone="error" title="That code didn’t match">
          Check the newest message and try again. 2 tries left before a 15-minute pause.
        </Banner>
      )}
      <TextLink align="left">Resend code (0:42)</TextLink>
      <TextLink align="left" onClick={() => setStage('email')}>
        Use a different email
      </TextLink>
    </>
  );

  /** Link to the other mode: "I have an account" on sign up, "New to HouseCue? Create an account" on sign in */
  // On the pro's sign in, creating an account opens the pro sign-up (V01)
  const otherMode = signIn
    ? {
        label: 'New to HouseCue? Create an account',
        onClick: () => (routeKey === 'pro' ? navigate(stepPath('pro-sign-up', 2)) : switchMode('signup')),
      }
    : { label: 'I have an account', onClick: () => switchMode('signin') };

  const agreementLine = shortFlow && !signIn && (
    <p className="hc-small hc-muted hc-c02-agree">
      By continuing, you agree to the{' '}
      <a href={legalPdf.terms} target="_blank" rel="noopener noreferrer">Terms of Service</a>,{' '}
      <a href={legalPdf.terms} target="_blank" rel="noopener noreferrer">how disputes work</a> and the{' '}
      <a href={legalPdf.privacy} target="_blank" rel="noopener noreferrer">Privacy Policy</a>.
    </p>
  );

  const inviteNote = invite && (
    <Banner tone="info" title={invite.signInTitle}>
      {/* Review change: the invited tenant is new here; the code also creates their account */}
      {invitee ? 'New to HouseCue? This creates your account with the email your landlord used.' : 'After you sign in, you can choose which account to open.'}
    </Banner>
  );

  // Review change: the email in full (it was masked, m•••@example.com)
  const sentTo = email || 'marty@example.com';

  if (device === 'mobile') {
    return (
      <MobileShell
        className="hc-onb-mobile"
        header={{
          title: signIn ? 'Sign in' : 'Create account',
          // Homeowner onboarding shows the stepper in the body instead of the app bar's step and progress
          // (review change: the landlord sign-up too, with its four steps)
          ...(signIn || shortFlow || landlordSignUp ? {} : { step: `1 of ${total}`, progress: 1 / total }),
          ...(stage === 'code' ? { onBack: () => setStage('email'), backInPage: true } : {}),
        }}
        bottom={
          stage === 'email' ? (
            <BottomActions
              primaryLabel="Send code"
              onPrimary={sendCode}
              primaryDisabled={!canSend}
              secondaryLabel={tenantJoin ? undefined : otherMode.label}
              onSecondary={tenantJoin ? undefined : otherMode.onClick}
            />
          ) : (
            <BottomActions primaryLabel="Verify" onPrimary={verify} primaryDisabled={code.length < 6} />
          )
        }
      >
        {!signIn && shortFlow && <OnboardingStepper step={1} />}
        {!signIn && landlordSignUp && <OnboardingStepper step={1} steps={LANDLORD_STEPS} />}
        {tenantJoin && <OnboardingStepper step={1} steps={TENANT_STEPS} />}
        {stage === 'email' ? (
          <>
            {inviteNote}
            <h1 className="hc-h3">{title}</h1>
            <p className="hc-medium hc-muted">{intro}</p>
            {social}
            <p className="hc-small hc-muted hc-onb-divider">or</p>
            {emailFields}
            {agreementLine}
          </>
        ) : (
          <>
            <h1 className="hc-h3">Enter the 6-digit code</h1>
            <p className="hc-medium hc-muted">We sent it to {sentTo}. It expires in 10 minutes.</p>
            {codeBlock}
          </>
        )}
        <div className="hc-onb-spacer" />
        <TextLink onClick={recover}>Can’t sign in?</TextLink>
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web">
      <WebCard>
        {!signIn &&
          (shortFlow ? (
            <OnboardingStepper step={1} />
          ) : landlordSignUp ? (
            <OnboardingStepper step={1} steps={LANDLORD_STEPS} />
          ) : (
            <WebStepHeader step={1} total={total} />
          ))}
        {/* Review change: the tenant joining from the landlord's invite sees step 1 of their three (had no step) */}
        {tenantJoin && <OnboardingStepper step={1} steps={TENANT_STEPS} />}
        {stage === 'email' ? (
          <>
            {inviteNote}
            <h1 className="hc-h2">{title}</h1>
            <p className="hc-large hc-muted">{intro}</p>
            {social}
            <p className="hc-small hc-muted hc-onb-divider">or</p>
            {emailFields}
            <TextLink align="left" onClick={recover}>Can’t sign in?</TextLink>
            {agreementLine}
            <div className="hc-onb-actions">
              <Button fullWidth onClick={sendCode} disabled={!canSend}>
                Send code
              </Button>
              {/* Review change: no "New to HouseCue? Create an account" for the invited tenant (this already creates it) */}
              {!tenantJoin && (
                <TextLink underline={false} onClick={otherMode.onClick}>
                  {otherMode.label}
                </TextLink>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 className="hc-h2">Enter the 6-digit code</h1>
            <p className="hc-large hc-muted">We sent it to {sentTo}. It expires in 10 minutes.</p>
            {codeBlock}
            <div className="hc-onb-actions">
              <Button fullWidth onClick={verify} disabled={code.length < 6}>
                Verify
              </Button>
              <TextLink underline={false} onClick={recover}>Can’t sign in?</TextLink>
            </div>
          </>
        )}
      </WebCard>
    </WebShell>
  );
}
