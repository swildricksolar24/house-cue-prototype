import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Switch } from '../../../components/Switch/Switch';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V40-vendor-calendar-connect.css';

type Provider = 'google' | 'microsoft' | 'apple';

const PROVIDERS: { key: Provider; title: string }[] = [
  { key: 'google', title: 'Google Calendar' },
  { key: 'microsoft', title: 'Microsoft Outlook' },
  { key: 'apple', title: 'Apple iCloud' },
];

/** Figma web draws Google connected to this address */
const CONNECTED_AS = 'office@sonoranpipe.example';

/** Two-line switch label: title, then a muted line (Figma "toggle row") */
function ToggleLabel({ title, description }: { title: string; description?: string }) {
  return (
    <>
      <span className="hc-medium-semibold">{title}</span>
      {description && <span className="hc-small hc-muted">{description}</span>}
    </>
  );
}

/**
 * V40 Vendor calendar connect — Figma J2 mobile 215:9670, web 215:10826 (B-batch masters 211:54188 / 211:54189).
 * Optional, drawn as a page of the pro app (vendor side nav / tab bar), so it sits next to V22 at /pro/profile/2 rather
 * than in the sign-up steps. Opened from V05 Availability calendar (Google / Microsoft / Apple, ?via=v05&provider=…) and
 * from the V07 checklist's "Connect a calendar" row; the breadcrumb and back go to where you came from.
 *
 * Pick a calendar (?provider= preselects it), then Connect: the picked card then reads "Connected · <address>", as the
 * web frame draws it, and web swaps Connect for Save / Disconnect. "Pro Demo" connects Google. Save goes back.
 * The write-back and "Count these as busy" switches start on, as drawn.
 */
export default function VendorCalendarConnect(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const mobile = device === 'mobile';
  const params = new URLSearchParams(useLocation().search);
  const viaV05 = params.get('via') === 'v05';
  const initial = PROVIDERS.find((p) => p.key === params.get('provider'))?.key ?? 'google';

  const [provider, setProvider] = useState<Provider>(initial);
  const [connected, setConnected] = useState<Provider | null>(null);
  const [writeBack, setWriteBack] = useState(true);
  const [work, setWork] = useState(true);
  const [family, setFamily] = useState(true);

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setProvider('google');
        setConnected('google');
      },
    },
  ]);

  const keep = from ? `?from=${from}` : '';
  const checklist = `${screenPath('V07', 'pro')}${keep}`;
  const hours = `${screenPath('V05', 'pro')}${keep}`;
  const back = () => navigate(viaV05 ? hours : checklist);
  const isConnected = connected === provider;

  const connect = () => {
    setConnected(provider);
    // The phone draws no connected state: Connect finishes the task there
    if (mobile) back();
  };

  const options = (
    <div className="hc-v40-options" role="radiogroup" aria-label="Choose a calendar">
      {PROVIDERS.map((p) => (
        <OptionCard
          key={p.key}
          icon="home"
          title={p.title}
          description={
            p.key !== provider ? undefined : connected === p.key ? `Connected · ${CONNECTED_AS}` : 'Read busy times'
          }
          selected={p.key === provider}
          onClick={() => setProvider(p.key)}
        />
      ))}
    </div>
  );

  const writeBackSwitch = (description: string) => (
    <Switch
      className="hc-v40-toggle"
      switchPosition="end"
      label={<ToggleLabel title="Add HouseCue jobs to my calendar" description={description} />}
      checked={writeBack}
      onCheckedChange={setWriteBack}
    />
  );

  if (mobile) {
    return (
      <ProAppMobilePage appTitle="Connect calendar" onBack={back}>
        <h1 className="hc-v40-sr">Vendor calendar connect</h1>
        {options}
        {writeBackSwitch('Write-back')}
        <p className="hc-small hc-muted">We only read when you’re busy, never event details.</p>
        <Button fullWidth onClick={connect}>
          Connect
        </Button>
      </ProAppMobilePage>
    );
  }

  const breadcrumb = viaV05 ? (
    <ConsoleBreadcrumb
      parent="Go-live checklist"
      parentTo={checklist}
      trail={[{ label: 'Availability calendar', to: hours }]}
      current="Vendor calendar connect"
    />
  ) : (
    <ConsoleBreadcrumb parent="Go-live checklist" parentTo={checklist} current="Vendor calendar connect" />
  );

  return (
    <ProAppWebPage title="Vendor calendar connect" subtitle="Optional · your V05 hours work without it" breadcrumb={breadcrumb}>
      <div className="hc-v40-web__cols">
        <div className="hc-v40-web__col">
          <ProCard title="Choose a calendar">{options}</ProCard>
          {writeBackSwitch('Jobs and estimate visits are written back')}
        </div>
        <div className="hc-v40-web__col hc-v40-web__side">
          <ProCard title="Count these as busy">
            <Switch
              className="hc-v40-toggle"
              switchPosition="end"
              label={<ToggleLabel title="Work" />}
              checked={work}
              onCheckedChange={setWork}
            />
            <Switch
              className="hc-v40-toggle"
              switchPosition="end"
              label={<ToggleLabel title="Family" description="Busy times only" />}
              checked={family}
              onCheckedChange={setFamily}
            />
          </ProCard>
          <Banner tone="warning" title="Double booking">
            You’ll be warned before accepting a job that overlaps an event.
          </Banner>
          <div className="hc-pro-buttons">
            {isConnected ? (
              <>
                <Button onClick={back}>Save</Button>
                <Button variant="secondary" onClick={() => setConnected(null)}>
                  Disconnect
                </Button>
              </>
            ) : (
              <Button onClick={connect}>Connect</Button>
            )}
          </div>
        </div>
      </div>
    </ProAppWebPage>
  );
}
