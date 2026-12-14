import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProBack, ProCard, ProChip, ProKeyValues, ProMobilePage, ProStack, ProTable, ProWebPage, useProNav } from './_pro-signup';

/** Trades shown in Figma; Gas lines needs a license class the pro hasn't added, so it can't be picked */
const TRADES = ['Plumbing', 'Water heaters', 'Drain cleaning', 'Gas lines', 'Water treatment'];
const BLOCKED = ['Gas lines'];

/** Typical prices per trade (Figma "Pricing by trade") */
const PRICES: Record<string, { trip: string; hourly: string; flat: string }> = {
  Plumbing: { trip: '$79', hourly: '$115', flat: '2 tasks' },
  'Water heaters': { trip: '$79', hourly: '$115', flat: '1 task' },
};

const AREAS = [
  { id: 'cities', title: 'Cities in the Tucson metro', description: 'Tucson, Oro Valley, Marana, South Tucson' },
  { id: 'radius', title: 'Radius from my business address', description: '25 miles from 1840 E Example Blvd' },
];

const AREA_NOTE =
  'Booking is open in Phoenix. Tucson pros can sign up now and rate Phoenix proof photos for fee credits; Tucson leads start after the Phoenix beta. Other cities are saved; leads start when the metro opens.';

type SubStep = 'Trades' | 'Area' | 'Pricing' | 'Emergency';
const SUB_STEPS: SubStep[] = ['Trades', 'Area', 'Pricing', 'Emergency'];

/**
 * V04 Trades, service area, pricing — Figma J2 mobile 215:9417, web 215:10405 (B6 masters 211:17579 / 211:17580).
 * An account setup step, opened from the go-live checklist on the Account page (review change: was a sign-up step) (J2 order; Figma draws "2 of 8"). Web shows everything on one page; mobile splits it into four sub-steps (Trades, Area, Pricing,
 * Emergency) behind chips, opening on Pricing as drawn (the other three are built from the web content). Review change:
 * nothing starts picked; the Pro Demo fill-in picks Plumbing and Water heaters (the mobile pills and the pricing table
 * both list them; the web chip draws Water heaters unpicked). Continue → V02.
 */
export default function TradesServiceAreaPricing(_: ScreenProps) {
  const { device } = usePrototype();
  const nav = useProNav();
  // Review change: the form starts blank for everyone (no trades or area picked, no after-hours window); the sample
  // answers are the helper menu's Pro Demo fill-in
  const [trades, setTrades] = useState<string[]>([]);
  const [area, setArea] = useState('');
  const [emergency, setEmergency] = useState(true);
  const [afterHours, setAfterHours] = useState('');
  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setTrades(['Plumbing', 'Water heaters']);
        setArea('cities');
        setAfterHours('6:00 PM – 7:00 AM, every day');
      },
    },
  ]);
  const [sub, setSub] = useState<SubStep>('Pricing');

  const toggleTrade = (t: string) => setTrades((ts) => (ts.includes(t) ? ts.filter((x) => x !== t) : [...ts, t]));
  const priced = trades.filter((t) => PRICES[t]);
  // Review change: with no priced trade picked, a hint in place of the sample prices
  const noPrices = priced.length === 0 && <p className="hc-small hc-muted">Pick your trades to set their prices.</p>;
  const afterHoursInput = emergency && (
    <Input
      label="After-hours window"
      placeholder="e.g. 6:00 PM – 7:00 AM, every day"
      value={afterHours}
      onValueChange={setAfterHours}
    />
  );

  const tradeChips = (
    <div className="hc-pro-chips" role="group" aria-label="Trades">
      {TRADES.map((t) => (
        <ProChip key={t} label={t} selected={trades.includes(t)} onClick={BLOCKED.includes(t) ? undefined : () => toggleTrade(t)} />
      ))}
    </div>
  );
  const areaOptions = (
    <div className="hc-pro-options" role="radiogroup" aria-label="Service area">
      {AREAS.map((a) => (
        <OptionCard key={a.id} title={a.title} description={a.description} selected={area === a.id} onClick={() => setArea(a.id)} />
      ))}
    </div>
  );

  if (device === 'mobile') {
    return (
      <ProMobilePage appTitle="Your services" bottom={<BottomActions backLabel="Back" onBack={nav.back} primaryLabel="Continue" onPrimary={nav.next} />}>
        <h1 className="hc-h3">What you do and charge</h1>
        <div className="hc-pro-chips" role="group" aria-label="Sections">
          {SUB_STEPS.map((s) => (
            <ProChip key={s} label={s} selected={sub === s} onClick={() => setSub(s)} />
          ))}
        </div>
        {sub === 'Trades' && (
          <>
            <p className="hc-small hc-muted">46 trades, grouped. License-required trades need a matching license.</p>
            {tradeChips}
            <p className="hc-small hc-muted">Gas lines needs a license class you haven’t added.</p>
          </>
        )}
        {sub === 'Area' && (
          <>
            {areaOptions}
            <p className="hc-small hc-muted">{AREA_NOTE}</p>
          </>
        )}
        {sub === 'Pricing' && (
          <>
            <div className="hc-pro-chips">
              {trades.map((t) => (
                <StatusPill key={t} label={t} tone="success" />
              ))}
            </div>
            {/* Review change: Plumbing's prices only once Plumbing is picked */}
            {trades.includes('Plumbing') && (
              <>
                <p className="hc-medium-semibold hc-pro-sublabel">Plumbing</p>
                <ProKeyValues
                  rows={[
                    { key: 'Trip or diagnostic fee', value: '$79' },
                    { key: 'Hourly rate', value: '$115' },
                    { key: 'Flat: water heater flush', value: '$149' },
                    { key: 'Flat: faucet replacement', value: '$189' },
                    { key: 'Emergency surcharge', value: '$150' },
                  ]}
                />
              </>
            )}
            {noPrices}
            <Switch label="Take 24/7 emergencies for Plumbing" checked={emergency} onCheckedChange={setEmergency} />
            <p className="hc-small hc-muted">
              These show as typical prices on your profile. Your quote is always the real price. Trip fees, estimate fees and
              emergency surcharges are yours in full.
            </p>
          </>
        )}
        {sub === 'Emergency' && (
          <>
            <Switch label="Plumbing: take emergencies" checked={emergency} onCheckedChange={setEmergency} />
            {afterHoursInput}
            <p className="hc-small hc-muted">Your emergency surcharge shows on your profile and to the homeowner before they accept.</p>
          </>
        )}
      </ProMobilePage>
    );
  }

  return (
    <ProWebPage
      title="Trades, service area and pricing"
      subtitle="These rules decide which homeowner requests and emergencies reach you."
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
        <ProCard title="Trades">
          <p className="hc-small hc-muted">46 trades, grouped. License-required trades need a matching license.</p>
          {tradeChips}
          <p className="hc-small hc-muted">Gas lines needs a license class you haven’t added.</p>
        </ProCard>
        <ProCard title="Service area">
          {areaOptions}
          <p className="hc-small hc-muted">{AREA_NOTE}</p>
        </ProCard>
        <ProCard title="Pricing by trade">
          <ProTable
            head={['Trade', 'Trip fee', 'Hourly', 'Flat rates', 'Emergency surcharge', '24/7']}
            rows={priced.map((t) => [
              t,
              PRICES[t].trip,
              PRICES[t].hourly,
              PRICES[t].flat,
              '$150',
              <StatusPill key="p" label={t === 'Plumbing' && emergency ? 'On' : 'Off'} tone={t === 'Plumbing' && emergency ? 'success' : 'neutral'} />,
            ])}
          />
          {noPrices}
          <p className="hc-small hc-muted">
            Typical prices feed your profile now and the fair-price check from Wave 2. HouseCue’s fee applies to job value only:
            never to trip fees, estimate fees or emergency surcharges.
          </p>
        </ProCard>
        <ProCard title="Emergency (24/7)">
          <Switch label="Plumbing: take emergencies" checked={emergency} onCheckedChange={setEmergency} />
          {afterHoursInput}
          <p className="hc-small hc-muted">Your emergency surcharge shows on your profile and to the homeowner before they accept.</p>
        </ProCard>
      </ProStack>
    </ProWebPage>
  );
}
