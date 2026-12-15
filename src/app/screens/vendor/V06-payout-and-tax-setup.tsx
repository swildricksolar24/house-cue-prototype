import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Input } from '../../../components/Input/Input';
import { pro } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { getNewProBusiness, NEW_PEOPLE, newPersonName } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProBack, ProCard, ProMobilePage, ProStack, ProWebPage, useProNav } from './_pro-signup';
import './V06-payout-and-tax-setup.css';

/**
 * V06 Payout and tax setup — Figma J2 mobile 215:9775, web 215:10951 (B6 masters 211:17583 / 211:17584).
 * An account setup step, opened from the go-live checklist on the Account page (review change: was a sign-up step) (J2 order; Figma draws "5 of 8"), drawn in its Verified state (payments partner onboarding done, W-9 on file). The payout schedule can be
 * picked. Change (bank) and Edit (W-9 classification) have no screen yet: shown disabled. Web starts with the Legal and tax card
 * (review change: moved here from V01). Continue marks the step done and goes back to the checklist.
 */
export default function PayoutAndTaxSetup(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const [schedule, setSchedule] = useState<'standard' | 'instant'>('standard');
  // Review change: the Legal and tax card moved here from V01 (web; the phone never asked). Fields start empty; Pro Demo
  // fills them; Continue waits until they are filled
  const [legalName, setLegalName] = useState('');
  const [ein, setEin] = useState('');
  const [address, setAddress] = useState('');
  const [years, setYears] = useState('');
  const [owner, setOwner] = useState('');
  useDemoActions([
    {
      label: 'Pro Demo',
      // A new pro (New pro on the shortcuts panel) fills in their own business, not Copperwick Pipe Co.
      onClick: () => {
        const business = getNewProBusiness() ?? NEW_PEOPLE.pro.business;
        setLegalName(inProSetup() ? `${business} LLC` : pro.legalName);
        setEin(pro.ein);
        setAddress(inProSetup() ? '1955 Courthouse Sq, Tucson, AZ 85701' : pro.address);
        setYears(inProSetup() ? '3' : pro.yearsInBusiness);
        setOwner(inProSetup() ? newPersonName('pro') : `${pro.firstName} ${pro.lastName}`);
      },
    },
  ]);
  const legalReady = [legalName, ein, address, years, owner].every((v) => v.trim().length > 0);
  // Review change: a new pro has no bank account or W-9 on file yet (it showed the Pro Demo's Desert Credit Union •••• 4821
  // and Copperwick's EIN); the W-9 card follows what they type in Legal and tax
  const fresh = inProSetup();
  const notYet = 'Not on file yet';

  const scheduleOptions = (instantNote: string) => (
    <div className="hc-pro-options" role="radiogroup" aria-label="Payout schedule">
      <OptionCard
        title="Standard"
        description="Paid when funds release. No fee."
        selected={schedule === 'standard'}
        onClick={() => setSchedule('standard')}
      />
      <OptionCard title="Instant on request" description={instantNote} selected={schedule === 'instant'} onClick={() => setSchedule('instant')} />
    </div>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage appTitle="Get paid" bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Continue" onPrimary={nav.next} />}>
        <h1 className="hc-h3">Get paid</h1>
        <Banner tone="info" title="No lead or quote fees">
          Your plan sets your job fee: 5% on Free, or 2.5% on Pro. It’s taken from each payout at the rate locked when the job
          was booked.
        </Banner>
        <div>
          <DetailRow label="Payout account" value={fresh ? 'Not set up yet' : 'Verified with our payments partner'} />
          <DetailRow label="Bank account" value={fresh ? 'Not connected' : '•••• 4821'} actionLabel={fresh ? 'Connect' : 'Change'} actionDisabled />
          <DetailRow label="W-9" value={fresh ? notYet : 'EIN on file · LLC'} actionLabel={fresh ? 'Add' : 'Edit'} actionDisabled />
        </div>
        <p className="hc-medium-semibold hc-pro-sublabel">Payout schedule</p>
        {scheduleOptions('2.5% fee · released funds only')}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage
      title="Payout and tax setup"
      subtitle="You can’t go live without a verified payout account and a W-9 on file."
    >
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next} disabled={!legalReady}>
              Continue
            </Button>
          </>
        }
      >
        <ProCard title="Legal and tax">
          <Input label="Legal name" required value={legalName} onValueChange={setLegalName} />
          <Input label="EIN" required value={ein} onValueChange={setEin} />
          <Input label="Business address" required value={address} onValueChange={setAddress} />
          <Input label="Years in business" required type="number" value={years} onValueChange={setYears} />
          <Input label="Owner name" required value={owner} onValueChange={setOwner} />
        </ProCard>
        <ProCard title="Payout account">
          <div className="hc-v06-verified">
            <p className="hc-medium">
              {fresh ? 'Verify your identity and bank with our payments partner' : 'Identity and bank verified with our payments partner'}
            </p>
            <StatusPill label={fresh ? 'Not verified' : 'Verified'} tone={fresh ? 'warning' : 'success'} />
          </div>
          <DetailRow
            label="Bank account"
            value={fresh ? 'Not connected' : 'Desert Credit Union •••• 4821'}
            actionLabel={fresh ? 'Connect' : 'Change'}
            actionDisabled
          />
          <p className="hc-small hc-muted">Changing your bank sends a confirmation code; the next payout waits 24 hours.</p>
        </ProCard>
        <ProCard title="Tax (W-9)">
          <DetailRow label="Tax ID" value={fresh ? (ein.trim() ? `EIN ${ein.trim()}` : notYet) : `EIN ${pro.ein}`} />
          <DetailRow label="Legal name" value={fresh ? legalName.trim() || notYet : pro.legalName} />
          <DetailRow label="Classification" value={fresh ? notYet : 'Limited liability company'} actionLabel={fresh ? 'Add' : 'Edit'} actionDisabled />
          <p className="hc-small hc-muted">Stored by our tax provider. Sole proprietors can use an SSN.</p>
        </ProCard>
        <ProCard title="Fees, in plain words">
          <p className="hc-medium">
            No lead or quote fees. Your plan sets your job fee: 5% on Free, or 2.5% on Pro ($25/month, charged to your card,
            not your payouts).
          </p>
          <p className="hc-medium">
            The fee is deducted from each payout at the rate locked when the job was booked, and applies to job value only.
          </p>
          <p className="hc-medium">Optional: 2.5% for instant payout of released funds. Your own vetting costs, at the provider’s price.</p>
        </ProCard>
        <ProCard title="Payout schedule">
          {scheduleOptions('2.5% fee · released funds only; the 10% holdback can’t be cashed out early')}
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
