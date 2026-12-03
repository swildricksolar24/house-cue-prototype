import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Select } from '../../../components/Select/Select';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { currentHome } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { FormDialog } from '../../shells/EditDialog';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { findPro } from './_finding-pros';
import './C49-estimate-appointments.css';

const SLOTS = [
  { id: 'mon', mobile: 'Mon 17 · 1 PM', web: 'Mon, Nov 17 · 1 PM' },
  { id: 'tue', mobile: 'Tue 18 · 9 AM', web: 'Tue, Nov 18 · 9 AM' },
  { id: 'wed', mobile: 'Wed 19 · 3 PM', web: 'Wed, Nov 19 · 3 PM' },
];

/**
 * Review change: the visit times start with the pro's earliest visit from their quote (e.g. "Thu, Nov 13" → Thu, Nov 13 ·
 * 10 AM), then two later times; a pro without a quote gets the three times above
 */
function slotsFor(earliest?: string) {
  if (!earliest) return SLOTS;
  const [dow, monthDay] = earliest.split(', ');
  const day = monthDay?.split(' ')[1];
  return [{ id: 'first', mobile: `${dow} ${day} · 10 AM`, web: `${earliest} · 10 AM` }, SLOTS[0], SLOTS[1]];
}
const WHO = ['You', 'Someone in your household'];
/** Review change: how the pro gets in, picked from a dropdown (was a fixed row with a disabled Edit) */
// Short choices so they fit on the phone; when codes are shared is said once, under the dropdown
const ACCESS = ['Side gate code', 'Lockbox code', 'Garage keypad code', 'Someone at home lets them in'];

/** C49 Estimate appointments — Figma mobile 216:19074, web 216:20478 (J1 Request quotes step 5) */
export default function EstimateAppointments(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [who, setWho] = useState(WHO[0]);
  const [access, setAccess] = useState(ACCESS[0]);
  const [outcome, setOutcome] = useState<'asked' | 'declined' | 'booked' | null>(null);
  // Review change: Accept opens a dialog to book the visit, then a Visit booked dialog (was: straight to Booking waitlist)
  const [booking, setBooking] = useState<'confirm' | 'done' | null>(null);
  const mobile = device === 'mobile';
  const [params] = useSearchParams();
  const fromJobs = params.get('from') === 'jobs';
  // The pro chosen on their page (C74 Choose passes ?pro); Saguaro Air Pros when none, as on C74
  const pro = findPro(params.get('pro')) ?? findPro('saguaro-air')!;
  const proSearch = `?${fromJobs ? 'from=jobs&' : ''}pro=${pro.id}`;
  // Review change: the visit that needs your answer is with this pro, for the AC repair (was Fernhollow Pool Care's pool
  // pump visit, whatever pro you chose)
  const proSlots = slotsFor(pro.quote?.earliest);
  const [slot, setSlot] = useState(proSlots[0].id);

  const slots = (
    <div className="hc-c49-slots" role="radiogroup" aria-label="Estimate visit time">
      {proSlots.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={slot === s.id}
          className={['hc-c49-slot', slot === s.id && 'hc-c49-slot--selected'].filter(Boolean).join(' ')}
          onClick={() => setSlot(s.id)}
        >
          {mobile ? s.mobile : s.web}
        </button>
      ))}
    </div>
  );

  // Review change: Who will be home is a dropdown (HC/Select) with the choices (was a row whose Edit stepped through them)
  const whoRow = (
    <div className="hc-c49-who">
      <Select label="Who will be home" placeholder="" options={WHO.map((w) => ({ value: w, label: w }))} value={who} onValueChange={setWho} />
    </div>
  );

  // Review change: Access is on mobile too (it was web only)
  const accessRow = (
    <div className="hc-c49-who">
      <Select
        label="Access"
        placeholder=""
        options={ACCESS.map((a) => ({ value: a, label: a }))}
        value={access}
        onValueChange={setAccess}
        helper={access === ACCESS[3] ? undefined : 'Shared with the pro after you confirm'}
      />
    </div>
  );

  const when = (proSlots.find((s) => s.id === slot) ?? proSlots[0]).web;

  const outcomeBanner =
    outcome === 'asked' ? (
      <Banner tone="success">I asked {pro.name} for other times. I’ll let you know when they reply.</Banner>
    ) : outcome === 'declined' ? (
      <Banner>You declined this visit. {pro.name} won’t be booked.</Banner>
    ) : outcome === 'booked' ? (
      <Banner tone="success">Booked with {pro.name} for {when}. It’s in your Google Calendar.</Banner>
    ) : null;

  // Review change: the confirmed visit is for another job (the pool pump with Fernhollow Pool Care), so it doesn't clash
  // with the AC pros (was Mesa Comfort Co.'s AC estimate, though Mesa hasn't quoted); it no longer opens a pro's chat
  const confirmed = (
    <>
      {outcome === 'booked' && (
        <TaskRow icon="calendar" title={pro.name} meta={`AC repair estimate · ${when.replace(' · ', ', ')}`} tag="Confirmed" tagTone="success" />
      )}
      <TaskRow
      icon="calendar"
      title="Fernhollow Pool Care"
      meta={mobile ? 'Pool pump estimate · Sat, Nov 15, 9 AM · you’ll be home' : 'Pool pump estimate · Sat, Nov 15, 9 AM'}
      tag="Confirmed"
      tagTone="success"
    />
    </>
  );

  // What's being booked, in both dialogs
  const summary = (
    <div>
      <DetailRow label="Pro" value={`${pro.name} · AC repair`} />
      <DetailRow label="When" value={when} />
      <DetailRow label="Who will be home" value={who} />
      <DetailRow label="Access" value={access} />
      <DetailRow label="Estimate visit fee" value="$45, set by the pro" />
    </div>
  );
  const bookingDialog =
    booking === 'confirm' ? (
      <FormDialog
        title="Book this estimate visit?"
        description={`${pro.name} comes to look at the AC and confirm their quote. You pay the $45 fee at the visit.`}
        fields={[]}
        values={{}}
        submitLabel="Book visit"
        countsAsEdit={false}
        onSave={() => {
          setOutcome('booked');
          setBooking('done');
        }}
        onCancel={() => setBooking(null)}
      >
        {summary}
      </FormDialog>
    ) : booking === 'done' ? (
      <FormDialog
        title="Estimate visit booked"
        description={`${pro.name} will see you ${when.replace(' · ', ' at ')}. It’s in your Google Calendar, and they get the ${access === ACCESS[3] ? 'visit details' : 'access code'} now.`}
        fields={[]}
        values={{}}
        submitLabel="Go to My jobs"
        cancelLabel="Done"
        countsAsEdit={false}
        onSave={() => flow.go('C40')}
        onCancel={() => setBooking(null)}
      >
        {summary}
      </FormDialog>
    ) : null;

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Estimate visits' }} tab="jobs">
        <h2 className="hc-large-bold">Needs your answer</h2>
        <section className="hc-c49-card">
          <div className="hc-c49-request">
            <p className="hc-medium-semibold">{pro.name}</p>
            <p className="hc-small hc-muted">AC repair · {currentHome.address}</p>
          </div>
          {slots}
          <div>
            <DetailRow label="Estimate visit fee" value="$45, set by the pro" />
            {whoRow}
            {accessRow}
          </div>
          {outcomeBanner ?? (
            <div className="hc-c49-actions hc-c49-actions--fill">
              {/* Review change: Accept last, as on web (was first) */}
              <Button variant="secondary" onClick={() => setOutcome('asked')}>
                Other times
              </Button>
              <Button onClick={() => setBooking('confirm')}>Accept</Button>
            </div>
          )}
        </section>
        <h2 className="hc-large-bold hc-c49-confirmed-title">Confirmed</h2>
        <div>{confirmed}</div>
        {bookingDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-c49-web">
        {/* Review change: the breadcrumb follows the path here: My jobs / New job / Finding pros / <pro> / Estimate visits
            from the New job page (?from=jobs), otherwise Jobs / Finding pros / <pro> / Estimate visits (was the automatic
            Jobs / Estimate visits) */}
        <div className="hc-c49-web__title">
          <ConsoleBreadcrumb
            parent={fromJobs ? 'My jobs' : 'Jobs'}
            parentTo={screenPath('C40')}
            trail={[
              ...(fromJobs ? [{ label: 'New job', to: `${screenPath('C13')}?from=jobs` }] : []),
              { label: 'Finding pros', to: `${screenPath('C48')}${fromJobs ? '?from=jobs' : ''}` },
              { label: pro.name, to: `${screenPath('C74')}${proSearch}` },
            ]}
            current="Estimate visits"
          />
          <h1 className="hc-h2">Estimate visits</h1>
        </div>
        <div className="hc-c49-web__cols">
          <section className="hc-c49-card hc-c49-card--web hc-c49-web__main">
            <h2 className="hc-large-bold">Needs your answer</h2>
            <p className="hc-medium-semibold">{pro.name} · AC repair</p>
            <div className="hc-c49-times">
              <p className="hc-small hc-muted">Times that fit your calendar:</p>
              {slots}
            </div>
            <div>
              <DetailRow label="Estimate visit fee" value="$45, set by the pro · you accept it before the visit" />
              {whoRow}
              {accessRow}
            </div>
            {outcomeBanner ?? (
              <div className="hc-c49-actions hc-c49-actions--end">
                {/* Review change: the buttons sit at the right, Decline first and Accept last (was Accept first, at the
                    left); "Accept" (was Accept $45 visit; the fee is in the row above) */}
                <Button variant="secondary" onClick={() => setOutcome('declined')}>
                  Decline
                </Button>
                <Button variant="secondary" onClick={() => setOutcome('asked')}>
                  Propose other times
                </Button>
                <Button onClick={() => setBooking('confirm')}>Accept</Button>
              </div>
            )}
          </section>
          <aside className="hc-c49-web__side">
            <section className="hc-c49-card hc-c49-card--web hc-c49-card--confirmed">
              <h2 className="hc-large-bold">Confirmed</h2>
              {confirmed}
            </section>
            <Banner tone="success" title="Calendar connected">
              Google Calendar. Confirmed visits are added for you.
            </Banner>
          </aside>
        </div>
      </div>
      {bookingDialog}
    </WebShell>
  );
}
