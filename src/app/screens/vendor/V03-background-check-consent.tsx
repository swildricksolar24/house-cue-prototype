import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { pro } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';

/**
 * Pro Demo values for the owner's identity. Figma draws placeholders here, so these are invented for the prototype
 * (the SSN is a dummy that only shows as dots).
 */
const DEMO = {
  dob: '04/18/1983',
  ssn: '000000000',
  address: '915 E Example St, Tucson, AZ 85719',
};

/**
 * V03 Background check consent — Figma J2 mobile 215:8692, web 215:9114 (B6 masters 211:17577 / 211:17578).
 * An account setup step, opened from the go-live checklist on the Account page (review change: was a sign-up step). FCRA disclosure (draft copy from Figma; counsel supplies the final text) and the owner's identity.
 * Fields start empty and the box unticked; "Pro Demo" fills them in. Agree and continue needs every field and the tick.
 * Agree and continue goes on to V04 (review change: V46 Vetting payment now comes after V07). The disclosure links have no document yet:
 * disabled.
 */
export default function BackgroundCheckConsent(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [ssn, setSsn] = useState('');
  const [address, setAddress] = useState('');
  const [agreed, setAgreed] = useState(false);
  const mobile = device === 'mobile';

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setName(`${pro.firstName} ${pro.lastName}`);
        setDob(DEMO.dob);
        setSsn(DEMO.ssn);
        setAddress(DEMO.address);
        setAgreed(true);
      },
    },
  ]);

  const ready = name.trim() && dob.trim() && agreed && (mobile || (ssn.trim() && address.trim()));
  const nameInput = <Input label="Owner legal name" required value={name} onValueChange={setName} />;
  // Review change: chosen on a calendar (was typed as MM/DD/YYYY), opening on 1985
  const dobInput = <TextDatePicker label="Date of birth" required format="numeric" value={dob} onValueChange={setDob} years={[1930, 2008]} openTo={new Date(1985, 0, 1)} />;

  if (mobile) {
    return (
      <ProMobilePage
        appTitle="Verification"
       
        bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Agree and continue" onPrimary={nav.next} primaryDisabled={!ready} />}
      >
        <h1 className="hc-h3">Background check</h1>
        <p className="hc-medium">A third-party provider checks the owner’s background. It’s required before you can book jobs.</p>
        <ProCard title="Disclosure and authorization">
          <p className="hc-small hc-muted">
            HouseCue will get a consumer report about you from a background check company to decide whether you can join
            HouseCue as a pro. The report may include identity verification, a national and county criminal records search,
            the sex offender registry and, for driving jobs, your motor vehicle record. You can ask for a copy of any report
            we get and a summary of your rights under the Fair Credit Reporting Act.
          </p>
          <button type="button" className="hc-pro-link hc-focus-ring" disabled>
            Read the full disclosure
          </button>
        </ProCard>
        {nameInput}
        {dobInput}
        <Checkbox required label="I’ve read the disclosure and authorize the check" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <p className="hc-small hc-muted">After you choose a plan, you pay the vetting fee at the provider’s cost. The check starts once it’s paid.</p>
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage title="Background check consent" subtitle="Consent only. You pay the vetting fee after you choose a plan.">
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next} disabled={!ready}>
              Agree and continue
            </Button>
          </>
        }
      >
        <ProCard title="Disclosure and authorization (FCRA)">
          <p className="hc-small hc-muted">Disclosure regarding background investigation</p>
          <p className="hc-small hc-muted">
            HouseCue, Inc. will get a consumer report about you from a consumer reporting agency to decide whether you can
            join HouseCue as a pro, and may get updated reports while you are active. The report may include identity
            verification, a national and county criminal records search, the sex offender registry and, for driving jobs,
            your motor vehicle record. You can ask for a copy of any report we get and a summary of your rights under the Fair
            Credit Reporting Act. The name and contact details of the consumer reporting agency are shown on the next screen.
          </p>
          <ImagePlaceholder label="Full disclosure text (scrolls)" height={260} />
          <button type="button" className="hc-pro-link hc-focus-ring" disabled>
            Download a copy (PDF)
          </button>
        </ProCard>
        <ProCard title="Owner details">
          {nameInput}
          {dobInput}
          <Input label="SSN" required type="password" placeholder="•••-••-••••" value={ssn} onValueChange={setSsn} />
          <Input label="Home address" required placeholder="Street, city, state, ZIP" value={address} onValueChange={setAddress} />
          <Checkbox
            required
            label="I’ve read the disclosure and authorize the background check"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          <Banner tone="info" title="While the check runs">
            You can be approved to quote but not book. Homeowners see “Vendor verification in progress.”
          </Banner>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
