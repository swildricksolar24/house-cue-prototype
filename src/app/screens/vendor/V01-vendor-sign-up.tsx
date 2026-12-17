import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { setSignedInAs } from '../../prototype/accounts';
import { addAccount, getAddingAccount, NEW_PEOPLE, newPersonName, setNewProBusiness } from '../../prototype/newUser';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { useNavigate } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';
import {
  ProBack,
  ProCard,
  ProChip,
  ProMobilePage,
  ProStack,
  ProWebPage,
  startProSetup,
  useProNav,
} from './_pro-signup';

const LANGUAGES = ['English', 'Spanish'];

/**
 * V01 Vendor sign-up and business details — Figma J2 mobile 215:7758, web 215:8345 (B6 masters 211:17573 / 211:17574).
 * The sign-up's only step (review change: steps 2–9 moved onto the Account page, opened from the go-live checklist). Review change: the sign-up and the business details are one step again, as Figma draws it (they were split
 * into V01 and V01b Business details for a while). Web: the "Sign in" card (full name, email, and the mobile for account recovery),
 * then "Business" (review change: "Legal and tax" moved to the Payouts and tax step, V06, on the Account page). Mobile
 * draws sign-in and business too. Passwordless: email (one-time code) or Apple / Google. Fields start empty;
 * "Pro Demo" on the shortcuts panel fills in the Figma values. Languages: English is selected by default (review
 * decision; Figma draws Spanish picked). Continue is disabled until the required fields are filled, then signs the new pro in and opens
 * Today (V08), the pro's home (review change: was Account), with "Finish setting up" on top.
 */
export default function VendorSignUp(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  // Review change: Add a Pro business (the account switcher) opens this page for someone already signed in: their name,
  // email and phone are filled in, so they add only the business; Continue adds it to their accounts (they stay signed in
  // as themselves) instead of signing in a new pro
  const [adding] = useState(getAddingAccount);
  const [name, setName] = useState(() => (adding ? newPersonName('pro') : ''));
  const [email, setEmail] = useState(() => (adding ? NEW_PEOPLE.pro.email : ''));
  const [mobile, setMobile] = useState(() => (adding ? NEW_PEOPLE.pro.phone : ''));
  const [business, setBusiness] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [languages, setLanguages] = useState<string[]>(['English']);

  // Review change: the shortcuts panel's New pro fills in the new pro, Otis Peabody of Hill Valley Plumbing
  // (prototype/newUser.ts), not the Pro Demo's Jordan Diaz
  const newPro = NEW_PEOPLE.pro;
  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setName(newPersonName('pro'));
        setEmail(newPro.email);
        setMobile(newPro.phone);
        setBusiness(newPro.business ?? '');
        setBusinessPhone('520-555-0148');
        setWebsite('hillvalleyplumbing.example');
      },
    },
  ]);

  const heading = adding ? 'Add a Pro business' : 'Join HouseCue as a pro';
  const subtitle = adding
    ? 'It’s part of your HouseCue sign-in: switch between your home and your business anytime. Joining is free.'
    : 'Joining is free. You choose Free or Pro later.';
  const filled = (v: string) => v.trim().length > 0;
  const phoneOk = (v: string) => v.replace(/\D/g, '').length >= 10;
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const mobileReady =
    filled(name) && languages.length > 0 && emailOk && phoneOk(mobile) && filled(business) && phoneOk(businessPhone);
  const toggleLanguage = (l: string) => setLanguages((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]));

  // The account exists once the code (or Apple / Google) checks out: the pro is signed in from here on. Review change:
  // the rest of the sign-up is on the Account page now, and a new pro lands on Today (V08), like a current pro; "Finish setting up" there opens the checklist
  const navigate = useNavigate();
  const join = () => {
    if (adding) addAccount(adding.owner, 'pro', business);
    else setSignedInAs('pro');
    startProSetup();
    setNewProBusiness(business);
    navigate(`${screenPath('V08', 'pro')}?from=signin`);
  };

  // Review change: Full name first, at the top of the Sign in card (and of the phone's form)
  const nameInput = <Input label="Full name" required autoComplete="name" value={name} onValueChange={setName} />;
  // Review change: the languages moved up from Legal and tax to the Sign in card (and onto the phone, which didn't ask)
  const languageChips = (
    <>
      <p className="hc-medium-semibold hc-pro-sublabel">Languages spoken</p>
      <div className="hc-pro-chips" role="group" aria-label="Languages spoken">
        {LANGUAGES.map((l) => (
          <ProChip key={l} label={l} selected={languages.includes(l)} onClick={() => toggleLanguage(l)} />
        ))}
      </div>
    </>
  );
  const emailInput = (helper: string) => (
    <>
      <Input label="Email" required type="email" placeholder="you@yourbusiness.com" value={email} onValueChange={setEmail} />
      <p className="hc-small hc-muted">{helper}</p>
    </>
  );
  const mobileInput = (
    <Input label="Mobile for account recovery" required type="phone" value={mobile} onValueChange={setMobile} />
  );
  const businessInputs = (
    <>
      <Input label="Business name" required value={business} onValueChange={setBusiness} />
      <Input label="Business phone" required type="phone" value={businessPhone} onValueChange={setBusinessPhone} />
      <Input label="Website" value={website} onValueChange={setWebsite} />
    </>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Join HouseCue"
        bottom={
          <BottomActions
            backLabel="Back"
            onBack={nav.back}
            primaryLabel="Continue"
            onPrimary={join}
            primaryDisabled={!mobileReady}
            secondaryLabel="Use Apple or Google instead"
            onSecondary={join}
          />
        }
      >
        <h1 className="hc-h3">{heading}</h1>
        {nameInput}
        {emailInput('We email you a one-time code. No passwords.')}
        {mobileInput}
        <p className="hc-small hc-muted">Only used if you lose access to your email. Never used to sign in.</p>
        {languageChips}
        <h2 className="hc-h4">Your business</h2>
        {businessInputs}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage title={heading} subtitle={subtitle}>
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={join} disabled={!mobileReady}>
              Continue
            </Button>
          </>
        }
      >
        <ProCard title="Sign in">
          {nameInput}
          {emailInput('We email you a one-time code. Or continue with Apple or Google.')}
          {mobileInput}
          {languageChips}
        </ProCard>
        <ProCard title="Business">{businessInputs}</ProCard>
      </ProStack>
    </ProWebPage>
  );
}
