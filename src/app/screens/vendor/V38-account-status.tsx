import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ListRow } from '../../../components/ListRow/ListRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, proSetupDone, useProFrom } from './_pro-signup';
import './V38-account-status.css';

/** "What happens now" rows (the phone leaves out New requests) */
const BOOKED = { key: 'Booked jobs', value: '2 reassigned by the agent' };
const HELD = { key: 'Held funds', value: 'Paid for completed work unless disputed' };

/**
 * V38 Account status — Figma J2 mobile 217:11561, web 217:13141 (masters 211:44866 / 211:44867), in "Reputation &
 * standing". A page of the pro app under Account: breadcrumb "Account / Account status" (Account opens the Account
 * section's page, V22); the phone's back arrow goes there too.
 * Branches (phone frames only; web adds the same banner above "Suspended"):
 *   ?state=frozen  "Branch: Clawback freeze" (232:18407): "Account frozen: $120 owed" on top. V35 Amount owed links here.
 *   ?state=paused  "Branch: Compliance lapse (paused)" (232:18550): "Paused: insurance expired" on top.
 * "Compliance center" in the paused banner opens V37 Compliance center.
 * Upload renewal opens V02 License and insurance upload, as on V07. Appeal opens V39 Vendor appeal.
 */
export default function AccountStatus(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const account = `${screenPath('V24', 'pro')}${keep}`;
  const state = screenState as string;

  const branch =
    state === 'frozen' ? (
      <Banner tone="error" title="Account frozen: $120 owed">
        A clawback wasn’t paid within 3 business days. No new requests, and payouts are held until it’s paid in full.
      </Banner>
    ) : state === 'paused' ? (
      <Banner tone="warning" title="Paused: insurance expired">
        Your general liability certificate expired Nov 2. Upload a renewal in the{' '}
        <Link className="hc-v38-link hc-focus-ring" to={`${screenPath('V37', 'pro')}${keep}`}>
          Compliance center
        </Link>{' '}
        to get new requests again.
      </Banner>
    ) : null;

  // Review change: a new pro (prototype/newUser.ts) is setting up: not live yet, no warnings, and Finish setting up opens
  // the go-live checklist
  if (inProSetup() && state === 'default') {
    const done = proSetupDone();
    const setupRows = [
      { key: 'New requests', value: 'Start once you go live' },
      { key: 'Bookings', value: 'Not yet' },
      { key: 'Payouts', value: done.includes('V06') ? 'Set up' : 'Not set up yet' },
    ];
    const setupBanner = (
      <Banner tone="info" title="Setting up · not live yet">
        Finish the go-live checklist and we check your license, insurance and background before you get requests.
      </Banner>
    );
    const finish = <Button onClick={() => navigate(`${screenPath('V07', 'pro')}${keep}`)}>Finish setting up</Button>;
    if (device === 'mobile') {
      return (
        <ProAppMobilePage appTitle="Account status" onBack={() => navigate(account)}>
          <h1 className="hc-visually-hidden">Account status</h1>
          {setupBanner}
          <ProKeyValues rows={setupRows} />
          {finish}
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        title="Account status"
        subtitle="Setting up · not live yet"
        breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Account status" />}
      >
        <div className="hc-web__cols">
          <div className="hc-web__col">
            {setupBanner}
            <ProCard title="What this means">
              <ProKeyValues rows={setupRows} />
            </ProCard>
          </div>
          <div className="hc-web__col hc-v38-web__side">
            <ProCard title="Next steps">
              {finish}
            </ProCard>
            <ProCard title="Warnings">
              <p className="hc-medium hc-muted">None</p>
            </ProCard>
          </div>
        </div>
      </ProAppWebPage>
    );
  }

  // Review change: signed in as the Pro Demo (?from=signin) the pro is approved (V07 says so), so with no branch picked
  // the page shows them Active; the Figma "Suspended" frame is the ?state=suspended branch there (and stays the default
  // when the page is opened without signing in, e.g. from the journey map).
  if (from === 'signin' && state === 'default') {
    const activeRows = [
      { key: 'New requests', value: 'On' },
      { key: 'Bookings', value: 'Homeowners can book you' },
      { key: 'Payouts', value: 'On the standard schedule' },
    ];
    const activeBanner = (
      <Banner tone="success" title="Active">
        You’re in good standing. License, insurance and background check are verified.
      </Banner>
    );
    if (device === 'mobile') {
      return (
        <ProAppMobilePage appTitle="Account status" onBack={() => navigate(account)}>
          <h1 className="hc-visually-hidden">Account status</h1>
          {activeBanner}
          <ProKeyValues rows={activeRows} />
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        title="Account status"
        subtitle="Active · in good standing"
        breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Account status" />}
      >
        <div className="hc-web__cols">
          <div className="hc-web__col">
            {activeBanner}
            <ProCard title="What this means">
              <ProKeyValues rows={activeRows} />
            </ProCard>
          </div>
          <div className="hc-web__col hc-v38-web__side">
            <ProCard title="Warnings">
              <ListRow title="Off-platform payment · Oct 12" description="Written warning · conversion fee $18 paid" />
            </ProCard>
          </div>
        </div>
      </ProAppWebPage>
    );
  }

  const buttons = (
    <div className="hc-pro-buttons">
      <Button onClick={() => navigate(`${screenPath('V02', 'pro')}${keep}`)}>Upload renewal</Button>
      <Button variant="secondary" onClick={() => navigate(`${screenPath('V39', 'pro')}${keep}`)}>
        Appeal
      </Button>
    </div>
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage appTitle="Account status" onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">Account status</h1>
        {branch}
        <Banner tone="error" title="Suspended">
          Your insurance re-check failed on Nov 18.
        </Banner>
        <ProKeyValues rows={[BOOKED, HELD]} />
        {buttons}
        <p className="hc-small hc-muted">Appeals are free.</p>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      title="Account status"
      subtitle="Suspended since Nov 18, 2026"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Account status" />}
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {branch}
          <Banner tone="error" title="Suspended">
            Your general liability re-check failed on Nov 18. This is automatic; it lifts when a valid policy is verified.
          </Banner>
          <ProCard title="What happens now">
            <ProKeyValues rows={[{ key: 'New requests', value: 'Paused' }, BOOKED, HELD]} />
          </ProCard>
        </div>
        <div className="hc-web__col hc-v38-web__side">
          <ProCard title="Next steps">
            {buttons}
            <p className="hc-small hc-muted">Appeals are free. A senior reviewer recommends; an admin decides.</p>
          </ProCard>
          <ProCard title="Warnings">
            <ListRow title="Off-platform payment · Oct 12" description="Written warning · conversion fee $18 paid" />
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
