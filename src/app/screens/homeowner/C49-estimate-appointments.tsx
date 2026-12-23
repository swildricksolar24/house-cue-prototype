import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Select } from '../../../components/Select/Select';
import { TaskRow } from '../../../components/TaskRow/TaskRow';
import { currentHome } from '../../data/sample';
import { getNewHome } from '../../prototype/newUser';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { MobileShell } from '../../shells/MobileShell';
import { FormDialog } from '../../shells/EditDialog';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { useCalendarLink, type HomeTimes } from '../../prototype/availability';
import { visitStarts } from './_home-times';
import { hourText } from './_owner-jobs';
import { findPro, homeTimesParam, isNewJob, jobTrail, prosForTask } from './_finding-pros';
import { getOwnerJob, saveOwnerJob } from '../../prototype/ownerJobs';
import { getProjectState, setProjectState, withLog } from './_project-state';
import { useNewUser } from '../../prototype/newUser';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { listJoin } from '../../format';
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
/**
 * Review change: with the home times from the New job page (?home=), the three times fit them: weekday mornings 9 AM,
 * afternoons 1 PM, evenings 5 PM, weekends 10 AM, from the pro's earliest visit on (Mon, Nov 17 for a pro without a
 * quote). One time for each window first (earliest), then the next ones, in date order. The quotes' dates follow the
 * November where the 13th is a Thursday.
 */
const HOME_SLOT: Record<string, { hour: string; weekend: boolean }> = {
  mornings: { hour: '9 AM', weekend: false },
  afternoons: { hour: '1 PM', weekend: false },
  evenings: { hour: '5 PM', weekend: false },
  weekends: { hour: '10 AM', weekend: true },
};
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function homeSlots(earliest: string | undefined, home: string[]) {
  const start = earliest ? Number(earliest.split(' ').pop()) : 17;
  const found: { id: string; key: string; d: number; mobile: string; web: string }[] = [];
  for (let d = start; d <= 30; d++) {
    const dow = new Date(2025, 10, d).getDay();
    const weekend = dow === 0 || dow === 6;
    for (const k of home) {
      const h = HOME_SLOT[k];
      if (h.weekend !== weekend) continue;
      found.push({ id: `${k}-${d}`, key: k, d, mobile: `${DOW[dow]} ${d} · ${h.hour}`, web: `${DOW[dow]}, Nov ${d} · ${h.hour}` });
    }
  }
  const picked: typeof found = [];
  for (const k of home) {
    const first = found.find((s) => s.key === k);
    if (first) picked.push(first);
  }
  for (const s of found) {
    if (picked.length >= 3) break;
    if (!picked.includes(s)) picked.push(s);
  }
  return picked.sort((a, b) => a.d - b.d || found.indexOf(a) - found.indexOf(b)).slice(0, 3);
}

/** Review change: the same, from the days and hours (or calendar) on the request: the first three that fit */
function requestSlots(earliest: string | undefined, t: HomeTimes, connected: boolean) {
  const found: { id: string; mobile: string; web: string }[] = [];
  for (let d = earliest ? Number(earliest.split(' ').pop()) : 17; d <= 30; d++) {
    const dow = new Date(2025, 10, d).getDay();
    for (const h of visitStarts(t, dow || 7, connected)) found.push({ id: `${d}-${h}`, mobile: `${DOW[dow]} ${d} · ${hourText(h)}`, web: `${DOW[dow]}, Nov ${d} · ${hourText(h)}` });
  }
  return found.slice(0, 3);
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
  // Review change: the form starts blank for everyone: Access has nothing chosen (Who will be home keeps its default);
  // the sample answer (Side gate code) is the helper menu's Homeowner Demo fill-in
  const [access, setAccess] = useState('');
  const [params, setParams] = useSearchParams();
  const fresh = useNewUser() === 'homeowner';
  // Review change: a saved job already booked (opened from My jobs, Home or Plan) shows its visit as booked
  const [outcome, setOutcome] = useState<'asked' | 'declined' | 'booked' | null>(() => {
    // Review change (quotes and projects are separate): an estimate visit stays with the quote; it doesn't choose the pro
    const id = params.get('job');
    const name = (findPro(params.get('pro'), params.get('task')) ?? findPro('saguaro-air')!).name;
    return id && (getProjectState(id).estimates?.[name] || getOwnerJob(id)?.stage === 'booked') ? 'booked' : null;
  });
  // Review change: Accept opens a dialog to book the visit, then a Visit booked dialog (was: straight to Booking waitlist)
  const [booking, setBooking] = useState<'confirm' | 'done' | null>(null);
  useDemoActions(booking ? [] : [{ label: 'Homeowner Demo', onClick: () => setAccess(ACCESS[0]) }]);
  const mobile = device === 'mobile';
  // Review change: from a Plan task (?task=<id>) the pro is one of that task's pros and the job is named after the task
  const taskId = params.get('task');
  const { job } = prosForTask(taskId);
  const fromJobs = isNewJob(params) || !!taskId;
  const jt = jobTrail(taskId, params);
  // The pro chosen on their page (C74 Choose passes ?pro); Saguaro Air Pros when none, as on C74
  const pro = findPro(params.get('pro'), taskId) ?? findPro('saguaro-air')!;
  const proSearch = `?${fromJobs ? `${jt.search}&` : ''}pro=${pro.id}`;
  // Review change: the visit that needs your answer is with this pro, for the AC repair (was Fernhollow Pool Care's pool
  // pump visit, whatever pro you chose)
  const home = homeTimesParam(params);
  const times = getOwnerJob(params.get('job'))?.homeTimes;
  const connected = !!useCalendarLink();
  const asked = times ? requestSlots(pro.quote?.earliest, times, connected) : [];
  const proSlots = asked.length ? asked : home.length ? homeSlots(pro.quote?.earliest, home) : slotsFor(pro.quote?.earliest);
  const timesNote = asked.length && times?.mode === 'times' ? 'Times when you’re home:' : asked.length ? 'Times that fit your calendar:' : home.length ? `Times when you’re home (${listJoin(home)}):` : 'Times that fit your calendar:';
  const [slot, setSlot] = useState(proSlots[0].id);

  const slots = (
    <ChipGroup role="radiogroup" aria-label="Estimate visit time">
      {proSlots.map((s) => (
        <Chip key={s.id} role="radio" aria-checked={slot === s.id} className="hc-c49-slot" selected={slot === s.id} onClick={() => setSlot(s.id)}>
          {mobile ? s.mobile : s.web}
        </Chip>
      ))}
    </ChipGroup>
  );

  // Review change: Who will be home is a dropdown (HC/Select) with the choices (was a row whose Edit stepped through them)
  const whoRow = (
    <div className="hc-c49-who">
      <Select label="Who will be home" required placeholder="" options={WHO.map((w) => ({ value: w, label: w }))} value={who} onValueChange={setWho} />
    </div>
  );

  // Review change: Access is on mobile too (it was web only)
  const accessRow = (
    <div className="hc-c49-who">
      <Select
        label="Access" required
        placeholder="Choose how the pro gets in"
        options={ACCESS.map((a) => ({ value: a, label: a }))}
        value={access}
        onValueChange={setAccess}
        helper={access === ACCESS[3] ? undefined : 'Shared with the pro after you confirm'}
      />
    </div>
  );

  // A saved job that is booked shows its booked time
  const savedVisit = getProjectState(params.get('job') ?? '').estimates?.[pro.name] ?? getOwnerJob(params.get('job'))?.visit;
  const when = (outcome === 'booked' && savedVisit) || (proSlots.find((s) => s.id === slot) ?? proSlots[0]).web;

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
        <TaskRow icon="calendar" title={pro.name} meta={`${job} estimate · ${when.replace(' · ', ', ')}`} tag="Confirmed" tagTone="success" />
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
      <DetailRow label="Pro" value={`${pro.name} · ${job}`} />
      <DetailRow label="When" value={when} />
      <DetailRow label="Who will be home" value={who} />
      {/* Review change: Access not picked yet */}
      <DetailRow label="Access" value={access || 'Not chosen'} />
      <DetailRow label="Estimate visit fee" value="$45, set by the pro" />
    </div>
  );
  const bookingDialog =
    booking === 'confirm' ? (
      <FormDialog
        title="Book this estimate visit?"
        description={`${pro.name} comes to look at the project and confirm their quote. You pay the $45 fee at the visit.`}
        fields={[]}
        values={{}}
        submitLabel="Book visit"
        countsAsEdit={false}
        onSave={() => {
          setOutcome('booked');
          setBooking('done');
          // Review change: the visit is kept with the saved request (?job=), on its quote page; no vendor is chosen yet
          const keep = (id: string) => setProjectState(id, (s) => withLog({ ...s, estimates: { ...(s.estimates ?? {}), [pro.name]: when } }, `You approved an estimate visit with ${pro.name}`, `${when} · $45, set by the pro and paid at the visit`));
          const jobId = params.get('job');
          if (jobId) keep(jobId);
          // Review change: with no saved request (Request quotes) the new homeowner's is saved now, so Quotes
          // lists it; its id goes in the address so the page shows it as booked when you come back
          else if (fresh) {
            const j = saveOwnerJob({ title: job, item: taskId ? '' : 'AC / Heat Pump', description: '', room: '', roomItem: '', base: 'from=jobs', needBy: '', home: [], urgency: 0, quoteWindow: 0, stage: 'finding' });
            keep(j.id);
            setParams((sp) => (sp.set('job', j.id), sp), { replace: true });
          }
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
        submitLabel="Go to Quotes"
        cancelLabel="Done"
        countsAsEdit={false}
        onSave={() => flow.go('C40', '?view=quotes')}
        onCancel={() => setBooking(null)}
      >
        {summary}
      </FormDialog>
    ) : null;

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Estimate visits' }} tab="jobs">
        <h2 className="hc-large-bold">Needs your answer</h2>
        <Card gap={3}>
          <div className="hc-c49-request">
            <p className="hc-medium-semibold">{pro.name}</p>
            {/* Review change: the new homeowner's own address (was always the demo's 2218 W Palm Ln) */}
            <p className="hc-small hc-muted">{job} · {getNewHome()?.address ?? currentHome.address}</p>
          </div>
          {home.length > 0 && <p className="hc-small hc-muted">{timesNote}</p>}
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
        </Card>
        <h2 className="hc-large-bold hc-c49-confirmed-title">Confirmed</h2>
        <div>{confirmed}</div>
        {bookingDialog}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={jt.nav}>
      <div className="hc-web">
        {/* Review change: the breadcrumb follows the path here: My jobs / New job / Finding pros / <pro> / Estimate visits
            from the New job page (?from=jobs), otherwise Jobs / Finding pros / <pro> / Estimate visits (was the automatic
            Jobs / Estimate visits) */}
        <div className="hc-c49-web__title">
          <ConsoleBreadcrumb
            parent={fromJobs ? jt.parent : 'Quotes'}
            parentTo={fromJobs ? jt.parentTo : `${screenPath('C40')}?view=quotes`}
            trail={[
              ...(fromJobs ? jt.trail : []),
              { label: 'Finding pros', to: `${screenPath('C48')}${fromJobs ? `?${jt.search}` : ''}` },
              { label: pro.name, to: `${screenPath('C74')}${proSearch}` },
            ]}
            current="Estimate visits"
          />
          <h1 className="hc-h2">Estimate visits</h1>
        </div>
        <div className="hc-web__cols">
          <Card className="hc-c49-card--web hc-c49-web__main" gap={3}>
            <h2 className="hc-large-bold">Needs your answer</h2>
            <p className="hc-medium-semibold">{pro.name} · {job}</p>
            <div className="hc-c49-times">
              <p className="hc-small hc-muted">{timesNote}</p>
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
          </Card>
          <aside className="hc-c49-web__side">
            <Card className="hc-c49-card--web hc-c49-card--confirmed" gap={3}>
              <h2 className="hc-large-bold">Confirmed</h2>
              {confirmed}
            </Card>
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
