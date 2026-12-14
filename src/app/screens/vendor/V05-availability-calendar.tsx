import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { useBlankForm } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProKeyValues, ProMobilePage, ProStack, ProTable, ProWebPage, useProFrom, useProNav } from './_pro-signup';

const WEEK: [string, string, string, string][] = [
  ['Monday', '7:00 AM', '5:00 PM', '12–12:30'],
  ['Tuesday', '7:00 AM', '5:00 PM', '12–12:30'],
  ['Wednesday', '7:00 AM', '5:00 PM', '12–12:30'],
  ['Thursday', '7:00 AM', '5:00 PM', '12–12:30'],
  ['Friday', '7:00 AM', '5:00 PM', '12–12:30'],
  ['Saturday', '8:00 AM', '12:00 PM', '—'],
  ['Sunday', 'Off', '', ''],
];

/**
 * V05 Availability calendar — Figma J2 mobile 215:9529, web 215:10623 (B6 masters 211:17581 / 211:17582).
 * An account setup step, opened from the go-live checklist on the Account page (review change: was a sign-up step) (J2 order; Figma draws "7 of 8"). Weekly hours as drawn; most jobs per day and the
 * buffer can be typed. Edit hours and Block days have no screen yet. Review change: Google / Microsoft / Apple (web) and
 * the phone's "Connect a calendar" row open V40 Vendor calendar connect (?via=v05, so it comes back here). Continue → V07.
 */
export default function AvailabilityCalendar(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  const navigate = useNavigate();
  const from = useProFrom();
  /** V40, coming back here; `provider` preselects the calendar */
  const calendar = (provider?: string) =>
    `${screenPath('V40', 'pro')}?${new URLSearchParams({ ...(from ? { from } : {}), via: 'v05', ...(provider ? { provider } : {}) })}`;
  // Review change: a new pro has no blocked days yet (the Pro Demo keeps the sample ones)
  const blank = useBlankForm();
  // Review change: both fields start blank for everyone; the sample answers are the helper menu's Pro Demo fill-in
  const [perDay, setPerDay] = useState('');
  const [buffer, setBuffer] = useState('');
  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setPerDay('4');
        setBuffer('30');
      },
    },
  ]);

  const perDayInput = (
    <Input label="Most jobs per day" type="number" placeholder="e.g. 4" value={perDay} onValueChange={setPerDay} />
  );
  const bufferInput = (
    <Input
      label="Buffer between jobs"
      type="number"
      placeholder="e.g. 30 minutes"
      value={buffer}
      onValueChange={setBuffer}
    />
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage appTitle="Working hours" bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Continue" onPrimary={nav.next} />}>
        <h1 className="hc-h3">When can you work?</h1>
        <ProKeyValues
          rows={[
            { key: 'Mon–Fri', value: '7:00 AM – 5:00 PM' },
            { key: 'Saturday', value: '8:00 AM – 12:00 PM' },
            { key: 'Sunday', value: 'Off' },
          ]}
        />
        <button type="button" className="hc-pro-link hc-focus-ring" disabled>
          Edit hours
        </button>
        {perDayInput}
        {bufferInput}
        <p className="hc-medium-semibold hc-pro-sublabel">Blocked days</p>
        {/* Review change: a new pro has no blocked days yet */}
        {blank ? (
          <p className="hc-small hc-muted">No blocked days yet.</p>
        ) : (
          <ListRow title="Dec 24 – Dec 26" description="Holiday" />
        )}
        <Link className="hc-pro-row-link" to={calendar()}>
          <ListRow title="Connect a calendar (optional)" description="Google, Microsoft or Apple. Without it, we use these hours." />
        </Link>
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage
      title="Availability calendar"
      subtitle="Your hours let the agent offer homeowners real time slots. Times use each job’s local time."
    >
      <ProStack
        actions={
          <>
            <ProBack />
            <Button onClick={nav.next}>
              Continue
            </Button>
          </>
        }
      >
        <ProCard title="Weekly hours">
          <ProTable head={['Day', 'Start', 'End', 'Lunch']} rows={WEEK} />
          <div className="hc-pro-pair">
            {perDayInput}
            {bufferInput}
          </div>
        </ProCard>
        <ProCard title="Blocked days">
          {/* Review change: a new pro has no blocked days yet */}
          {blank ? (
            <p className="hc-small hc-muted">No blocked days yet.</p>
          ) : (
            <>
              <ListRow title="Dec 24 – Dec 26" description="Holiday" />
              <ListRow title="Jan 12" description="Training day" />
            </>
          )}
          <Button variant="secondary">Block days</Button>
        </ProCard>
        <ProCard title="Connect a calendar">
          <p className="hc-small hc-muted">Optional. We read your busy times and can add HouseCue jobs to your calendar.</p>
          <div className="hc-pro-buttons">
            <Button variant="secondary" onClick={() => navigate(calendar('google'))}>
              Google
            </Button>
            <Button variant="secondary" onClick={() => navigate(calendar('microsoft'))}>
              Microsoft
            </Button>
            <Button variant="secondary" onClick={() => navigate(calendar('apple'))}>
              Apple
            </Button>
          </div>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
