import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Input } from '../../../components/Input/Input';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues, useProFrom } from './_pro-signup';
import './V44-neighborhood-deal-setup.css';

/** "Today" for the date picker: the prototype's Nov 18, 2026 */
const TODAY = new Date(2026, 10, 18);

const fmtDate = (iso: string) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';

type Deal = { name: string; status: string };

/**
 * V44 Neighborhood deal setup — Figma W3 page, section 74:1230 (masters mobile 211:56285 / web 211:56286; J2 217:14495 /
 * 217:16461). P2, Wave 3, under Requests as drawn (Requests active): breadcrumb "Requests / Neighborhood deal setup" and
 * the phone's back arrow go to V09.
 * Web: "Neighborhood deal setup · A discount when several neighbors book the same service", Service, Area, Discount,
 * Minimum homes, Ends, Start deal; Live deals (name · area, homes joined or Lapsed) and the lapse note. Phone: "New deal",
 * the same fields, "Neighbors are never named. Addresses show only after booking.", Start deal.
 * Review changes: Copperwick is a plumber, so the new deal is a water heater flush (Figma: AC tune-up) and the live
 * pool-service deal is a faucet replacement (Catalina Foothills, 3 of 5 homes); Drain clearing · Armory Park · Lapsed
 * as drawn. The phone shows Live deals too, under the form, so its states show there. Discount and Minimum homes are
 * number fields (right-aligned, as drawn); Ends is a date picker.
 * Start deal needs every field (a discount from 1–99%, at least 2 homes); it puts the deal on Live deals at "0 of 4
 * homes" with a "Deal live" banner and clears the form for another (the note: Live). No discount cap: the note's open
 * question (no cap / 30% cap) is undecided.
 * The note's other key states, not drawn, copy written to the note: ?state=minimum-reached (the faucet deal at 5 of 5:
 * the joined homes are booked and routed together), ?state=ended-early (its bookings revert to normal quotes); Lapsed is
 * the Armory Park row, with the lapse note.
 */
export default function NeighborhoodDealSetup(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  // Review change: the deal form starts blank for everyone (the drawn answers as placeholders), as it is after a deal
  // starts; the drawn answers are the helper menu's Pro Demo fill-in
  const [service, setService] = useState('');
  const [area, setArea] = useState('');
  const [discount, setDiscount] = useState('');
  const [minimum, setMinimum] = useState('');
  const [ends, setEnds] = useState('');
  const [started, setStarted] = useState<{ deal: Deal; summary: string }[]>([]);
  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setService('Water heater flush');
        setArea('Sam Hughes, Tucson');
        setDiscount('15%');
        setMinimum('4');
        setEnds('2027-04-15');
      },
    },
  ]);

  const requests = `${screenPath('V09', 'pro')}${keep}`;
  const pct = Number(discount.replace(/[^0-9.]/g, ''));
  const homes = Number(minimum.replace(/[^0-9]/g, ''));
  const canStart = service.trim() !== '' && area.trim() !== '' && pct >= 1 && pct <= 99 && homes >= 2 && ends !== '';

  const start = () => {
    if (!canStart) return;
    const name = `${service.trim()} · ${area.trim().split(',')[0]}`;
    setStarted((s) => [
      { deal: { name, status: `0 of ${homes} homes` }, summary: `${pct}% off when ${homes} homes book by ${fmtDate(ends)}.` },
      ...s,
    ]);
    setService('');
    setArea('');
    setDiscount('');
    setMinimum('');
    setEnds('');
  };

  const faucet: Deal =
    state === 'minimum-reached'
      ? { name: 'Faucet replacement · Catalina Foothills', status: '5 of 5 homes · minimum reached' }
      : state === 'ended-early'
        ? { name: 'Faucet replacement · Catalina Foothills', status: 'Ended early' }
        : { name: 'Faucet replacement · Catalina Foothills', status: '3 of 5 homes' };
  // Review change: the new pro has no live deals: only the ones they start here, and "No live deals yet" until then (they
  // used to see the Pro Demo's Faucet replacement · Catalina Foothills and Drain clearing · Armory Park)
  const newPro = useNewUser() === 'pro';
  const deals: Deal[] = newPro
    ? started.map((s) => s.deal)
    : [...started.map((s) => s.deal), faucet, { name: 'Drain clearing · Armory Park', status: 'Lapsed' }];

  const latest = started[0];
  const banner: ReactNode = latest ? (
    <Banner tone="success" title={`Deal live: ${latest.deal.name}`}>
      {latest.summary} Neighbors are never named. Addresses show only after booking.
    </Banner>
  ) : newPro ? null : state === 'minimum-reached' ? (
    <Banner tone="success" title="Minimum reached: Faucet replacement · Catalina Foothills">
      All 5 homes are booked at the deal price, and we route them together on one day.
    </Banner>
  ) : state === 'ended-early' ? (
    <Banner tone="info" title="Ended early: Faucet replacement · Catalina Foothills">
      The 3 homes that joined keep their bookings, back at your normal quoted price.
    </Banner>
  ) : null;

  const form = (
    <>
      <Input label="Service" required placeholder="e.g. Water heater flush" value={service} onValueChange={setService} />
      <Input label="Area" required placeholder="e.g. Sam Hughes, Tucson" value={area} onValueChange={setArea} />
      <Input label="Discount" required type="number" placeholder="e.g. 15%" value={discount} onValueChange={setDiscount} />
      <Input label="Minimum homes" required type="number" placeholder="e.g. 4" value={minimum} onValueChange={setMinimum} />
      <DatePicker label="Ends" required value={ends} onValueChange={setEnds} today={TODAY} />
    </>
  );

  const live = (
    <ProCard title="Live deals">
      {deals.length ? (
        <ProKeyValues rows={deals.map((d) => ({ key: d.name, value: d.status }))} />
      ) : (
        <p className="hc-small hc-muted">No live deals yet. Deals you start show up here.</p>
      )}
    </ProCard>
  );
  const lapseNote = (
    <Banner tone="info">If the minimum isn’t reached, the deal lapses and homes keep or cancel their bookings.</Banner>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="requests"
        appTitle="New deal"
        onBack={() => navigate(requests)}
        bottom={<BottomActions primaryLabel="Start deal" primaryDisabled={!canStart} onPrimary={start} />}
      >
        <h1 className="hc-visually-hidden">Neighborhood deal setup</h1>
        {banner}
        {form}
        <p className="hc-small hc-muted">Neighbors are never named. Addresses show only after booking.</p>
        {live}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="requests"
      title="Neighborhood deal setup"
      subtitle="A discount when several neighbors book the same service"
      breadcrumb={<ConsoleBreadcrumb parent="Requests" parentTo={requests} current="Neighborhood deal setup" />}
    >
      {banner}
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {form}
          <div>
            <Button disabled={!canStart} onClick={start}>
              Start deal
            </Button>
          </div>
        </div>
        <div className="hc-web__col hc-v44-web__side">
          {live}
          {lapseNote}
        </div>
      </div>
    </ProAppWebPage>
  );
}
