import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { pro } from '../../data/sample';
import { setSignedInAs } from '../../prototype/accounts';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';

/**
 * V01 Vendor sign-up — Figma J2 mobile 215:7758, web 215:8345 (B6 masters 211:17573 / 211:17574).
 * Step 1 of 10. Review change (review decision): V01 is split in two. This step is the sign-up only (the Figma "Sign in"
 * card: email and the mobile for account recovery); the business, legal and tax fields are step 2 (V01b Business
 * details). Passwordless: email (one-time code) or Apple / Google. Fields start empty; "Pro Demo" on the shortcuts
 * panel fills in the Figma values. Continue is disabled until both are filled, then signs the new pro in and goes on to V01b.
 */
export default function VendorSignUp(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setEmail(pro.email);
        setMobile(pro.mobile);
      },
    },
  ]);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const ready = emailOk && mobile.replace(/\D/g, '').length >= 10;

  // The account exists once the code (or Apple / Google) checks out: the pro is signed in from here on
  const join = () => {
    setSignedInAs('pro');
    nav.next();
  };

  const emailInput = (helper: string) => (
    <>
      <Input label="Email" type="email" placeholder="you@yourbusiness.com" value={email} onValueChange={setEmail} />
      <p className="hc-small hc-muted">{helper}</p>
    </>
  );
  const mobileInput = <Input label="Mobile for account recovery" type="phone" value={mobile} onValueChange={setMobile} />;

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Join HouseCue"
        step={1}
        bottom={
          <BottomActions backLabel="Back" onBack={nav.back}
            primaryLabel="Continue"
            onPrimary={join}
            primaryDisabled={!ready}
            secondaryLabel="Use Apple or Google instead"
            onSecondary={join}
          />
        }
      >
        <h1 className="hc-h3">Join HouseCue as a pro</h1>
        {emailInput('We email you a one-time code. No passwords.')}
        {mobileInput}
        <p className="hc-small hc-muted">Only used if you lose access to your email. Never used to sign in.</p>
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage title="Join HouseCue as a pro" subtitle="Step 1 of 10 · Joining is free. You choose Free or Pro later.">
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={join} disabled={!ready}>
              Continue
            </Button>
          </>
        }
      >
        <ProCard title="Sign in">
          {emailInput('We email you a one-time code. Or continue with Apple or Google.')}
          {mobileInput}
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
