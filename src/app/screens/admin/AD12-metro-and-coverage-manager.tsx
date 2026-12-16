import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  METRO_ROWS,
  QUOTES_NEEDED,
  bookingOn,
  metroRow,
  setBooking,
  thinTrades,
  useScoringState,
  vendorCount,
  type MetroRow,
} from './_scoring-data';
import './AD12-metro-and-coverage-manager.css';

const fmt = (n: number) => n.toLocaleString('en-US');

/** What Admin Demo writes for the selected metro's change */
const DEMO_REASON: Record<string, string> = {
  tucson: 'Tucson beta exit signed off Nov 18: 184 pros live, payments and holdback tested on 40 jobs.',
  phoenix: 'Pausing new bookings during the payment provider maintenance window tonight.',
};

/**
 * AD12 Metro and coverage manager — Figma web 215:5837 (J4 Admin, h1 "Metros and coverage"). Booking per metro, pros
 * per metro and trade, the trades under five pros (a homeowner gets five quotes from five pros) and the expansion
 * waitlists. Nav: Platform, as Figma highlights. AD01's "Tucson · Electrical has 3 vendors" alert and Live booking
 * metros tile open it on Tucson (Figma's selected row); ?metro= opens another.
 * Review change (redesign for the ~726px content column): Figma's two columns (the metro table | a 460px column with
 * Tucson coverage by trade and the booking card) are stacked: the table, then the coverage and booking cards for the
 * selected metro. Each metro's name is a button that selects its row (Figma draws Tucson selected).
 * Review change: Figma's Tucson row shows a "Booking gated: opens on beta exit" pill beside the name and an On pill
 * under Booking, and the booking card's switch is drawn on while its title says "gated until beta exit". Here the
 * Booking column says Gated (warning) with "Booking gated: opens on beta exit" as the muted line under Tucson, and the
 * switch starts off, matching AD01 ("Tucson booking gated: opens on beta exit") and the subtitle.
 * Review change: the counts are real. Tucson's 184 pros are listed by main trade (Figma's Plumbing 22, HVAC 31,
 * Electrical 3, Roofing 4, then eight more trades that make up the 184); Trades under 5 counts the trades with fewer
 * than five pros (Tucson: Electrical, Roofing, Pool and spa; Phoenix: Garage doors), each marked Out-of-network
 * fallback. Expansion targets have no pros yet, so their card shows the waitlist and the switch is disabled.
 * Review change (actions): turning the switch asks for a reason (blank; Admin Demo on the helper menu fills one) and,
 * when trades are under five, warns that homeowners get out-of-network quotes there. Save changes the Booking pill,
 * the subtitle and the card, shows a success banner with a link to the System audit log (AD16, ?from=metros), logs
 * it there, and lists it in Recent changes (new card). Turning booking on tells the waitlist, as Figma's note says.
 * Review change: new link from the booking card to Feature flags and app config (AD22, ?from=metros), whose
 * breadcrumb Figma draws with this page as the parent. AD22 has flags for Phoenix, Tucson and Dallas; Houston,
 * Atlanta and Tampa are expansion targets with no flags yet.
 * Review change: Figma's breadcrumb parent is "Score input correction" (AD36, the page before it in the journey); the
 * breadcrumb follows ?from= like every admin page (Operations overview from AD01, Admin when opened directly).
 */
export default function MetroAndCoverageManager(_: ScreenProps) {
  const [params] = useSearchParams();
  const state = useScoringState();
  const [selected, setSelected] = useState<MetroRow>(() => metroRow(params.get('metro')) ?? METRO_ROWS[0]);
  const isOn = bookingOn(state, selected);
  const [want, setWant] = useState(isOn);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState<string | null>(null);

  // Choosing another metro (or saving) starts the switch at that metro's current value
  useEffect(() => {
    setWant(isOn);
    setReason('');
  }, [selected.id, isOn]);

  useDemoActions(
    selected.booking === 'target'
      ? []
      : [
          {
            label: 'Admin Demo',
            onClick: () => {
              setWant(!isOn);
              setReason(DEMO_REASON[selected.id] ?? 'Planned change.');
            },
          },
        ],
  );

  const liveNames = METRO_ROWS.filter((m) => bookingOn(state, m))
    .map((m) => m.name)
    .sort();
  const tucson = METRO_ROWS[0];
  const subtitle =
    !bookingOn(state, tucson) && liveNames.length === 1 && liveNames[0] === 'Phoenix'
      ? 'Booking is on in Phoenix. Tucson booking gated: opens on beta exit. Other metros are expansion targets'
      : `${liveNames.length ? `Booking is on in ${liveNames.join(' and ')}.` : 'Booking is off in every metro.'}${bookingOn(state, tucson) ? '' : ' Tucson booking gated: opens on beta exit.'} Other metros are expansion targets`;

  const bookingPill = (m: MetroRow) =>
    bookingOn(state, m) ? (
      <StatusPill label="On" tone="success" />
    ) : m.booking === 'gated' ? (
      <StatusPill label="Gated" tone="warning" />
    ) : m.booking === 'target' ? (
      <StatusPill label="Off · target" tone="neutral" />
    ) : (
      <StatusPill label="Off" tone="danger" />
    );
  const metroLine = (m: MetroRow) => {
    const on = bookingOn(state, m);
    if (m.booking === 'gated' && !on) return 'Booking gated: opens on beta exit';
    if (m.booking === 'gated' && on) return 'Beta exited · booking on';
    if (m.booking === 'target') return 'Expansion target';
    return on ? 'Live' : 'Booking paused';
  };

  const thin = thinTrades(selected);
  const changed = want !== isOn;
  const ready = changed && !!reason.trim();
  const target = selected.booking === 'target';
  const cardTitle = target
    ? `Booking in ${selected.name} · expansion target`
    : isOn
      ? `Booking in ${selected.name} · on`
      : selected.booking === 'gated'
        ? `Booking in ${selected.name} · gated until beta exit`
        : `Booking in ${selected.name} · off`;

  const save = () => {
    setBooking(selected, want, reason.trim());
    const told = want && selected.waitlist ? ` ${fmt(selected.waitlist)} waitlisted homeowners are told.` : '';
    setNote(
      want
        ? `Booking is on in ${selected.name}. Homeowners can book and pay pros in the app from now on.${told} Logged to the system audit log.`
        : `Booking is off in ${selected.name}. New bookings stop; booked jobs go ahead. Logged to the system audit log.`,
    );
  };

  return (
    <AdminPage active="platform" breadcrumb={useAdminCrumb('Metro and coverage manager')} title="Metros and coverage" subtitle={subtitle}>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note} <Link to={adminPath('AD16', '?from=metros')}>View in the System audit log</Link>
        </Banner>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad12-table">
          <thead>
            <tr>
              <th scope="col">Metro</th>
              <th scope="col">Booking</th>
              <th scope="col">Vendors</th>
              <th scope="col">Trades under 5</th>
              <th scope="col">Waitlist</th>
            </tr>
          </thead>
          <tbody>
            {METRO_ROWS.map((m) => {
              const current = m.id === selected.id;
              const vendors = vendorCount(m);
              return (
                <tr key={m.id} className={current ? 'is-current' : undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-admin-cell"
                      aria-pressed={current}
                      onClick={() => {
                        setSelected(m);
                        setNote(null);
                      }}
                    >
                      <span>{m.name}</span>
                      <span className="hc-small hc-muted">{metroLine(m)}</span>
                    </button>
                  </th>
                  <td className="hc-admin-nowrap">{bookingPill(m)}</td>
                  <td>{fmt(vendors)}</td>
                  <td>{vendors ? thinTrades(m).length : '—'}</td>
                  <td>{m.waitlist ? fmt(m.waitlist) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">{selected.name} coverage by trade</h2>
        {target ? (
          <p className="hc-medium">
            No pros yet. {fmt(selected.waitlist)} homeowners are on the {selected.name} waitlist; they’re told when booking opens.
          </p>
        ) : (
          <div className="hc-support-table-wrap">
            <table className="hc-support-table hc-admin-table hc-ad12-trades">
              <thead>
                <tr>
                  <th scope="col">Trade</th>
                  <th scope="col">Vendors</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {selected.trades.map((t) => (
                  <tr key={t.trade}>
                    <th scope="row">{t.trade}</th>
                    <td>{t.vendors}</td>
                    <td>
                      {t.vendors >= QUOTES_NEEDED ? <StatusPill label="OK" tone="success" /> : <StatusPill label="Out-of-network fallback" tone="warning" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card gap={3}>
        <h2 className="hc-large-bold">{cardTitle}</h2>
        <Switch label="Booking on" checked={want} disabled={target} onCheckedChange={setWant} />
        <p className="hc-small hc-muted">
          {target ? 'Booking opens once the metro has pros in every trade. ' : ''}Turning booking on tells waitlisted homeowners in that metro.
        </p>
        {changed && want && thin.length > 0 && (
          <Banner tone="warning" title={`${thin.length} ${thin.length === 1 ? 'trade has' : 'trades have'} fewer than ${QUOTES_NEEDED} pros`}>
            {thin.map((t) => `${t.trade} (${t.vendors})`).join(', ')}: homeowners there get out-of-network quotes until more pros join.
          </Banner>
        )}
        {changed && (
          <>
            <Input label="Reason (required)" type="multiline" placeholder="Why booking changes in this metro" value={reason} onValueChange={setReason} />
            <p className="hc-small hc-muted">Change is logged to the system audit log.</p>
            <div className="hc-ad12-actions">
              {!reason.trim() && <p className="hc-small hc-muted">Add a reason to save.</p>}
              <div className="hc-support-actions">
                <Button variant="secondary" onClick={() => setWant(isOn)}>
                  Cancel
                </Button>
                <Button variant={want ? 'primary' : 'destructive'} disabled={!ready} onClick={save}>
                  {want ? 'Turn booking on' : 'Turn booking off'}
                </Button>
              </div>
            </div>
          </>
        )}
        {selected.booking !== 'target' || selected.id === 'dallas' ? (
          <p className="hc-small hc-muted hc-ad12-flags">
            Features in {selected.name}: <Link to={adminPath('AD22', '?from=metros')}>Feature flags and app config</Link>
          </p>
        ) : null}
      </Card>

      {state.bookingChanges.length > 0 && (
        <Card gap={2}>
          <h2 className="hc-large-bold">Recent changes</h2>
          <ul className="hc-ad12-changes">
            {[...state.bookingChanges].reverse().map((c, i) => (
              <li key={i} className="hc-ad12-change">
                <div className="hc-ad12-change__head">
                  <p className="hc-medium-semibold">Booking · {metroRow(c.metro)?.name}</p>
                  <StatusPill label={c.on ? 'Turned on' : 'Turned off'} tone={c.on ? 'success' : 'neutral'} />
                </div>
                <p className="hc-small hc-muted">
                  {c.when} · Admin · Reason: {c.reason}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </AdminPage>
  );
}
