import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { pro } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProChip, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';

const LANGUAGES = ['English', 'Spanish'];

/**
 * V01b Business details — the second half of V01 (Figma J2 mobile 215:7758, web 215:8345).
 * Step 2 of 10. Review change (review decision): V01 is split in two; this step has the Figma "Business" and "Legal and
 * tax" cards. The pro is already signed in (step 1). Fields start empty; "Pro Demo" fills in the Figma values.
 * Languages: English is selected by default (review decision; Figma draws Spanish picked). Continue is disabled until
 * the required fields are filled, then goes on to V02; Back goes to step 1 (V01). Mobile draws business only (legal and tax are "a second step" in
 * Figma, not drawn), so it only asks for those.
 */
export default function BusinessDetails(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [business, setBusiness] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [legalName, setLegalName] = useState('');
  const [ein, setEin] = useState('');
  const [address, setAddress] = useState('');
  const [years, setYears] = useState('');
  const [owner, setOwner] = useState('');
  const [languages, setLanguages] = useState<string[]>(['English']);

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setBusiness(pro.business);
        setBusinessPhone(pro.businessPhone);
        setWebsite(pro.website);
        setLegalName(pro.legalName);
        setEin(pro.ein);
        setAddress(pro.address);
        setYears(pro.yearsInBusiness);
        setOwner(`${pro.firstName} ${pro.lastName}`);
      },
    },
  ]);

  const filled = (v: string) => v.trim().length > 0;
  const mobileReady = filled(business) && businessPhone.replace(/\D/g, '').length >= 10;
  const webReady = mobileReady && filled(legalName) && filled(ein) && filled(address) && filled(years) && filled(owner) && languages.length > 0;
  const toggleLanguage = (l: string) => setLanguages((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]));

  const businessInputs = (
    <>
      <Input label="Business name" value={business} onValueChange={setBusiness} />
      <Input label="Business phone" type="phone" value={businessPhone} onValueChange={setBusinessPhone} />
      <Input label="Website (optional)" value={website} onValueChange={setWebsite} />
    </>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Join HouseCue"
        step={2}
        bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Continue" onPrimary={nav.next} primaryDisabled={!mobileReady} />}
      >
        <h1 className="hc-h3">Tell us about your business</h1>
        {businessInputs}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage title="Tell us about your business" subtitle="Step 2 of 10 · Joining is free. You choose Free or Pro later.">
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next} disabled={!webReady}>
              Continue
            </Button>
          </>
        }
      >
        <ProCard title="Business">{businessInputs}</ProCard>
        <ProCard title="Legal and tax">
          <Input label="Legal name" value={legalName} onValueChange={setLegalName} />
          <Input label="EIN" value={ein} onValueChange={setEin} />
          <Input label="Business address" value={address} onValueChange={setAddress} />
          <Input label="Years in business" type="number" value={years} onValueChange={setYears} />
          <Input label="Owner name" value={owner} onValueChange={setOwner} />
          <p className="hc-medium-semibold hc-pro-sublabel">Languages spoken</p>
          <div className="hc-pro-chips" role="group" aria-label="Languages spoken">
            {LANGUAGES.map((l) => (
              <ProChip key={l} label={l} selected={languages.includes(l)} onClick={() => toggleLanguage(l)} />
            ))}
          </div>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
