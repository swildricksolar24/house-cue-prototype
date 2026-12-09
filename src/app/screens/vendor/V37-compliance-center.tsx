import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, proSetupDone, ProTable, useProFrom } from './_pro-signup';

/**
 * V37 Compliance center — Figma J2 mobile 217:11062, web 217:12332 (masters 211:44864 / 211:44865), in "Reputation &
 * standing". A page of the pro app under Account: breadcrumb "Account / Compliance center" (Account opens V22, the
 * Account section's page); the phone's back arrow goes there too. Reached from "Compliance center" in V38's paused
 * banner (?state=paused).
 * Upload renewal (web table button, phone row action) opens V02 License and insurance upload, as on V07 and V38. The
 * background check's View has no screen yet: off.
 * The phone's Figma hotspot "Branch: Compliance lapse (paused)" is a prototype-only jump, so it sits in the floating
 * helper menu (both devices): it opens V38 Account status in its paused state.
 */
export default function ComplianceCenter(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const account = `${screenPath('V24', 'pro')}${keep}`;
  const renewal = `${screenPath('V02', 'pro')}${keep}`;

  useDemoActions([
    {
      // Figma: "Branch: Compliance lapse (paused)"; shortened to fit the menu button
      label: 'Branch: Compliance lapse',
      onClick: () => navigate(`${screenPath('V38', 'pro')}?state=paused${from ? `&from=${from}` : ''}`),
    },
  ]);

  // Review change: a new pro (prototype/newUser.ts) sees what they've uploaded in setup: in review once the License and
  // insurance or Background check step is done, otherwise not started, with a button to that step
  if (inProSetup()) {
    const done = proSetupDone();
    const docs = done.includes('V02');
    const check = done.includes('V03');
    const background = `${screenPath('V03', 'pro')}${keep}`;
    const rows: { name: string; status: string; tone: 'info' | 'neutral'; action?: string; to?: string }[] = [
      { name: 'Trade license', status: docs ? 'In review' : 'Not uploaded', tone: docs ? 'info' : 'neutral', ...(docs ? {} : { action: 'Upload', to: renewal }) },
      { name: 'General liability', status: docs ? 'In review' : 'Not uploaded', tone: docs ? 'info' : 'neutral', ...(docs ? {} : { action: 'Upload', to: renewal }) },
      { name: 'Background check', status: check ? 'In progress' : 'Not started', tone: check ? 'info' : 'neutral', ...(check ? {} : { action: 'Start', to: background }) },
    ];
    const note = (
      <Banner tone="info" title="Checked before you go live">
        We verify each one before you get requests. Most checks take 1–2 business days.
      </Banner>
    );
    if (device === 'mobile') {
      return (
        <ProAppMobilePage appTitle="Compliance" onBack={() => navigate(account)}>
          <h1 className="hc-visually-hidden">Compliance center</h1>
          {note}
          <div>
            {rows.map((r) => (
              <DetailRow key={r.name} label={r.name} value={r.status} actionLabel={r.action} actionTo={r.to} />
            ))}
          </div>
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        title="Compliance center"
        subtitle="Licenses, insurance and background checks"
        breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Compliance center" />}
      >
        <ProTable
          head={['Document', 'Status', 'Expires', 'Action']}
          rows={rows.map((r) => [
            r.name,
            <StatusPill key="s" label={r.status} tone={r.tone} />,
            '—',
            r.to ? (
              <Button key="a" onClick={() => navigate(r.to!)}>
                {r.action}
              </Button>
            ) : (
              ''
            ),
          ])}
        />
        {note}
      </ProAppWebPage>
    );
  }

  if (device === 'mobile') {
    return (
      <ProAppMobilePage appTitle="Compliance" onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">Compliance center</h1>
        <Banner tone="warning" title="Insurance expires Dec 1">
          Upload your renewal to keep getting requests.
        </Banner>
        <div>
          <DetailRow label="Plumbing license" value="Valid to Aug 31, 2027" />
          <DetailRow label="General liability" value="Expires Dec 1, 2026" actionLabel="Upload renewal" actionTo={renewal} />
          <DetailRow label="Background check" value="Under re-check" actionLabel="View" actionDisabled />
        </div>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      title="Compliance center"
      subtitle="Licenses, insurance and background checks"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Compliance center" />}
    >
      <ProTable
        head={['Document', 'Status', 'Expires', 'Action']}
        rows={[
          ['Plumbing license ROC 312845', <StatusPill key="s" label="Valid" tone="success" />, 'Aug 31, 2027', ''],
          [
            'General liability',
            <StatusPill key="s" label="Expiring" tone="warning" />,
            'Dec 1, 2026',
            <Button key="a" onClick={() => navigate(renewal)}>
              Upload renewal
            </Button>,
          ],
          ['Background check', <StatusPill key="s" label="Under re-check" tone="info" />, '—', ''],
        ]}
      />
      <Banner tone="info" title="If something lapses">
        New requests pause until it’s renewed. Booked jobs continue if your insurance is still valid; an insurance lapse
        pauses them too.
      </Banner>
    </ProAppWebPage>
  );
}
