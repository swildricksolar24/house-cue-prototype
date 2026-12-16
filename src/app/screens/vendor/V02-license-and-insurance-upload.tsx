import { TextDatePicker } from '../../../components/DatePicker/DatePicker';
import { useRef, useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';
import './V02-license-and-insurance-upload.css';

/** The day the Figma frames are drawn on (insurance "Expires in 25 days" on Dec 1, 2026) */
const FIGMA_TODAY = new Date(2026, 10, 6);

/** Days until an MM/DD/YYYY date, or null when it isn't one */
function daysUntil(v: string) {
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
  return Math.round((d.getTime() - FIGMA_TODAY.getTime()) / 86_400_000);
}

const DEMO = {
  license: 'ROC 312845',
  board: 'az-roc',
  licenseClass: 'CR-37 Residential plumbing',
  licenseExpiry: '08/31/2027',
  carrier: 'Harborlight Mutual',
  policy: 'GL-00-4471',
  limits: '$1M per occurrence / $2M aggregate',
  insuranceExpiry: '12/01/2026',
};

/**
 * V02 License and insurance upload — Figma J2 mobile 215:8601, web 215:8974 (B6 masters 211:17575 / 211:17576).
 * An account setup step, opened from the go-live checklist on the Account page (review change: was a sign-up step). Web is the form: fields start empty and "Pro Demo" fills in the Figma values; an insurance expiry within
 * 30 days shows the renewal error as drawn. Upload certificate (PDF) opens the file chooser and shows the file's name.
 * Mobile is the same form (review change: was the summary Figma draws, Manual review / Expires soon, for the Pro Demo).
 * Continue → V03.
 */
export default function LicenseAndInsurance(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [license, setLicense] = useState('');
  const [board, setBoard] = useState('');
  const [licenseClass, setLicenseClass] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [carrier, setCarrier] = useState('');
  const [policy, setPolicy] = useState('');
  const [limits, setLimits] = useState('');
  const [insuranceExpiry, setInsuranceExpiry] = useState('');
  const [employees, setEmployees] = useState<'yes' | 'no'>('no');
  const [certificate, setCertificate] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Review change: the form starts blank for everyone, on the phone too (the Pro Demo used to see Figma's filled-in
  // summary there); the sample license and insurance are the helper menu's Pro Demo fill-in
  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setLicense(DEMO.license);
        setBoard(DEMO.board);
        setLicenseClass(DEMO.licenseClass);
        setLicenseExpiry(DEMO.licenseExpiry);
        setCarrier(DEMO.carrier);
        setPolicy(DEMO.policy);
        setLimits(DEMO.limits);
        setInsuranceExpiry(DEMO.insuranceExpiry);
      },
    },
  ]);

  const days = daysUntil(insuranceExpiry);
  const expiryError = days !== null && days >= 0 && days <= 30 ? `Expires in ${days} days: upload your renewal` : undefined;
  const filled = [license, board, licenseClass, licenseExpiry, carrier, policy, limits, insuranceExpiry].every((v) => v.trim());

  const licenseCard = (
    <ProCard title="Licenses">
      <p className="hc-small hc-muted">Needed for: Plumbing (license required). Water heaters is covered by the same class.</p>
      <Input label="License number" required value={license} onValueChange={setLicense} />
      <Select
        label="Issuing board"
        hideLabel
        placeholder="Issuing board"
        options={[{ value: 'az-roc', label: 'Issuing board: AZ Registrar of Contractors' }]}
        value={board}
        onValueChange={setBoard}
      />
      <Input label="Class" required value={licenseClass} onValueChange={setLicenseClass} />
      {/* Review change: chosen on a calendar (was typed as MM/DD/YYYY); kept in that form for the expiry check */}
      <TextDatePicker label="Expiry date" required format="numeric" value={licenseExpiry} onValueChange={setLicenseExpiry} years={[2024, 2036]} />
      <ImagePlaceholder label="License photo" height={120} className="hc-v02-photo" />
    </ProCard>
  );
  const insuranceCard = (
    <ProCard title="Insurance">
      <Input label="General liability carrier" required value={carrier} onValueChange={setCarrier} />
      <Input label="Policy number" required value={policy} onValueChange={setPolicy} />
      <Input label="Limits" required value={limits} onValueChange={setLimits} />
      <TextDatePicker label="Expiry date" required format="numeric" value={insuranceExpiry} onValueChange={setInsuranceExpiry} error={expiryError} years={[2024, 2036]} />
      <Button variant="secondary" onClick={() => fileInput.current?.click()}>
        Upload certificate (PDF)
      </Button>
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf"
        hidden
        onChange={(e) => setCertificate(e.target.files?.[0]?.name ?? null)}
      />
      {certificate && <p className="hc-small hc-muted">{certificate}</p>}
      <p className="hc-medium-semibold hc-pro-sublabel">Workers’ compensation</p>
      <div className="hc-pro-options" role="radiogroup" aria-label="Workers’ compensation">
        <OptionCard
          title="I have employees"
          description="Upload a workers’ comp certificate"
          selected={employees === 'yes'}
          onClick={() => setEmployees('yes')}
        />
        <OptionCard title="No employees" description="Owner-operator only" selected={employees === 'no'} onClick={() => setEmployees('no')} />
      </div>
    </ProCard>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage
        appTitle="Verification"
        bottom={
          <BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Continue" onPrimary={nav.next} primaryDisabled={!filled} />
        }
      >
        <h1 className="hc-h3">License and insurance</h1>
        {licenseCard}
        {insuranceCard}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage
      title="License and insurance"
      subtitle="We verify each license on the state registry where we can; otherwise a person reviews it."
    >
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next} disabled={!filled}>
              Continue
            </Button>
          </>
        }
      >
        {licenseCard}
        {insuranceCard}
      </ProStack>
    </ProWebPage>
  );
}
