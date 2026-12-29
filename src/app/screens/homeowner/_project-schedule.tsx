import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon } from '../../../components/Icon/Icon';
import { Select } from '../../../components/Select/Select';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { useBookedVisits, type BookedVisit } from './_calendar';
import { downloadIcs } from './_ics';
import { homeTimesText } from './_owner-jobs';
import type { Project } from './_project-data';
import { effectOf } from './_project-watch';
import { agree, askTime, askVisits, cancelVisit, describeVisit, refuse, takeBack, type Side } from './_visit-actions';
import { canVisit, dayLabelOf, dayOf, hoursOf, isHome, isoOf, TODAY_AT, timesThatFit, toCome, visitCount, visitsOf, whenLabel, WINDOWS, type Visit } from './_visits';
import './_project-schedule.css';

/**
 * Review change (the schedule on Plan): every visit in date order, with your deadline, the same for the homeowner and the
 * pro (V12, vendor/_pro-live-job.tsx). A small week strip shows once there are two visits or more. All of it is on the
 * main Calendar too (_calendar.tsx). There's no dragging a visit to another day: it only moves when the other side agrees.
 */
type Pad = 'medium' | 'large';
type Props = { p: Project; side: Side; onSay: (m: string) => void };

const DAY = 86_400_000;
const TONE: Record<Visit['status'], StatusTone> = { Asked: 'warning', Booked: 'info', 'On the Way': 'info', 'On Site': 'info', Done: 'success', Missed: 'warning' };
const who = (p: Project, side: Side) => (side === 'you' ? (p.pro?.name ?? 'the pro') : 'the homeowner');
/** "You said you're home Mon–Fri, 8–11 AM" */
const homeText = (p: Project, side: Side) => `${side === 'you' ? 'You' : 'They'} said ${side === 'you' ? 'you’re' : 'they’re'} home ${homeTimesText(p.home).join(' · ').replace(/^When your calendar/, 'when the calendar')}`;
/** The pro only sees times that went out with the request */
const homeFor = (p: Project, side: Side) => (side === 'you' || p.homeTimes.length ? p.home : undefined);
const isAway = (p: Project, side: Side, when: string) => isHome(homeFor(p, side), dayOf(when), hoursOf(when)) === false;

/* ---------------- The form ---------------- */

const NO_SECTION = 'The Whole Job';
const slotValue = (day: string, from: number, to: number) => `${day}|${from}|${to}`;
const readSlot = (v: string) => {
  const [day, from, to] = v.split('|');
  return { day, from: Number(from), to: Number(to) };
};

/** A day and a time, with the ones that fit first, checked against when the homeowner is home and what's booked */
function SlotField({ p, side, visitId, value, onChange, error, booked }: { p: Project; side: Side; visitId?: string; value: string; onChange: (v: string) => void; error?: string; booked: BookedVisit[] }) {
  const { day, from, to } = readSlot(value);
  const at = day ? dayOf(dayLabelOf(Date.parse(`${day}T00:00Z`))) : undefined;
  const mine = visitsOf(p).filter((v) => v.id !== visitId && v.status !== 'Done');
  // Not the time it has now, either
  const now = visitsOf(p).find((v) => v.id === visitId)?.day;
  const taken = (d: number, a: number, b: number) =>
    d === now || mine.some((v) => v.day === d) || booked.some((x) => x.title !== p.title && x.day === isoOf(d) && a < x.to && b > x.from);
  const fits = timesThatFit(homeFor(p, side), visitId ? TODAY_AT : Math.max(TODAY_AT, ...mine.map((v) => v.day ?? 0)), taken);
  const when = at === undefined ? '' : whenLabel(at, from, to);
  const clash = at === undefined ? undefined : booked.find((x) => x.title !== p.title && x.day === day && from < x.to && to > x.from);
  const same = at === undefined ? undefined : mine.find((v) => v.day === at);
  const away = !!when && isAway(p, side, when);
  const late = at !== undefined && !!p.needBy && at > Date.parse(`${p.needBy}T00:00Z`);
  const warn = away || late || !!clash || !!same;
  return (
    <div className="hc-sched-slot">
      <div className="hc-task-field" role="group" aria-label="Times that fit">
        <span className="hc-input__label">{homeFor(p, side) ? (side === 'you' ? 'Times You’re Home' : 'Times They’re Home') : 'Next Open Times'}</span>
        <div className="hc-sched-slot__fits">
          {fits.map((f) => {
            const v = slotValue(isoOf(f.day), f.from, f.to);
            return (
              <Chip key={v} size="small" aria-pressed={v === value} selected={v === value} onClick={() => onChange(v)}>
                {whenLabel(f.day, f.from, f.to)}
              </Chip>
            );
          })}
        </div>
      </div>
      <div className="hc-sched-slot__pick">
        <DatePicker label="Day" required inline value={day} onValueChange={(d) => onChange(slotValue(d, from, to))} today={new Date(`${isoOf(TODAY_AT)}T12:00`)} error={error} />
        <Select label="Time" required value={`${from}|${to}`} options={[...WINDOWS, ...(WINDOWS.some(([a, b]) => a === from && b === to) ? [] : [[from, to] as [number, number]])].map(([a, b]) => ({ value: `${a}|${b}`, label: a === 8 && b === 17 ? 'All day, 8 AM–5 PM' : whenLabel(TODAY_AT, a, b).replace(/^.*?\d, /, '') }))} onValueChange={(t) => onChange(`${day}|${t}`)} />
      </div>
      {when && (
        <p className={`hc-small hc-sched-check${warn ? ' hc-sched-check--warn' : ''}`} aria-live="polite">
          <Icon name={warn ? 'warning' : 'check'} size={16} />
          <span>
            {clash ? `${clash.title}${clash.vendor ? ` with ${clash.vendor}` : ''} is on your calendar then. ` : ''}
            {same ? `“${same.what}” is the same day. ` : ''}
            {away ? `${homeText(p, side)}, so this is outside those times. ` : ''}
            {p.needBy ? (side === 'you' ? effectOf(p, when, visitId ?? 'new') : dayOf(when)! > Date.parse(`${p.needBy}T00:00Z`) ? `They’d like it done by ${dayLabelOf(Date.parse(`${p.needBy}T00:00Z`))}.` : clash || same || away ? '' : 'It’s before the day they want it done by.') : clash || same || away ? '' : homeFor(p, side) ? 'This fits.' : 'Nothing else is booked then.'}
          </span>
        </p>
      )}
    </div>
  );
}

/** Ask for a visit, or a new time for one. With no visit booked yet (`first`), it sets the first */
export function VisitDialog({ p, side, visit, first, fix, onSay, onCancel }: Props & { visit?: Visit; first?: boolean; fix?: boolean; onCancel: () => void }) {
  const booked = useBookedVisits();
  const set = p.outside || first;
  const extra = !first && visit?.id !== 'first';
  const names = p.sections.map((s) => s.name);
  const now = visit ? hoursOf(visit.ask?.when ?? visit.when) : {};
  const sectionId = (name: string) => p.sections.find((s) => s.name === name)?.id;
  const why: FormDialogField[] = visit && !set ? [{ key: 'why', label: side === 'pro' ? 'Why' : 'Anything they should know', optional: side === 'you', missingText: 'Say why, so they can decide.', field: { kind: 'text', placeholder: side === 'pro' ? 'e.g. The part comes tomorrow' : 'e.g. I have to be at work that morning' } }] : [];
  return (
    <FormDialog
      title={first ? 'Set the Visit Time' : visit ? (visit.ask && visit.ask.by !== side ? 'Offer Another Time' : 'Change the Visit') : fix ? 'Set a Return Visit' : p.outside || side === 'pro' ? 'Add a Visit' : 'Ask for a Visit'}
      description={set ? (p.outside ? `Agree the time with ${who(p, side)} yourself. This keeps track of it.` : undefined) : visit && !visit.isNew ? `It stays as it is until ${who(p, side)} says yes.` : `It’s booked once ${who(p, side)} says yes.`}
      fields={[
        ...(extra
          ? ([
              { key: 'what', label: 'What it’s for', missingText: 'Say what the visit is for.', field: { kind: 'text', placeholder: 'e.g. Second coat of paint' } },
              ...(names.length && !visit?.fix && !fix ? [{ key: 'section', label: 'Part of the work', otherField: false, field: { kind: 'select', options: [...names, NO_SECTION] } }] : []),
            ] as FormDialogField[])
          : []),
        {
          key: 'slot',
          label: 'When',
          validate: (v) => (!readSlot(v).day ? 'Choose a day.' : Date.parse(`${readSlot(v).day}T00:00Z`) < TODAY_AT ? 'Choose today or later.' : undefined),
          field: { kind: 'custom', render: (v, change, _all, error) => <SlotField p={p} side={side} visitId={visit?.id ?? (first ? 'first' : undefined)} value={v} onChange={change} error={error} booked={side === 'you' ? booked : []} /> },
        },
        ...why,
      ]}
      values={{ what: visit?.what ?? (fix ? 'Come Back and Fix It' : ''), section: visit?.section ?? NO_SECTION, slot: visit?.day !== undefined && now.from !== undefined ? slotValue(isoOf(dayOf(visit.ask?.when ?? visit.when)!), now.from, now.to ?? now.from + 2) : slotValue('', 8, 10), why: '' }}
      submitLabel={set ? 'Save the Time' : visit ? 'Ask for This Time' : 'Ask for This Visit'}
      onSave={(v) => {
        const s = readSlot(v.slot);
        const when = whenLabel(Date.parse(`${s.day}T00:00Z`), s.from, s.to);
        const section = sectionId(v.section ?? '');
        if (!visit) return onSay(first ? askTime(p, undefined, side, when) : askVisits(p, side, [{ what: v.what.trim(), when, section, fix }]));
        const changed = extra && (v.what.trim() !== visit.what || section !== sectionId(visit.section ?? ''));
        if (changed) describeVisit(p, visit, side, v.what.trim(), section);
        // The same time: nothing to ask
        if (when === (visit.ask?.when ?? visit.when)) return onSay(changed ? 'Visit changed.' : 'Nothing changed.');
        onSay(askTime(p, { ...visit, what: v.what?.trim() || visit.what }, side, when, v.why));
      }}
      onCancel={onCancel}
    />
  );
}

/* ---------------- The week strip ---------------- */

const LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
/** The weeks with something in them, a row each: visits, your deadline and today */
function Weeks({ p, side, visits }: { p: Project; side: Side; visits: Visit[] }) {
  const need = p.needBy ? Date.parse(`${p.needBy}T00:00Z`) : undefined;
  const sunday = (d: number) => d - new Date(d).getUTCDay() * DAY;
  const dated = visits.flatMap((v) => (v.day === undefined ? [] : [{ ...v, day: v.day }]));
  const weeks = [...new Set([...dated.map((v) => v.day), ...(need === undefined ? [] : [need])].map(sunday))].sort((a, b) => a - b);
  const away = dated.some((v) => v.status !== 'Done' && isAway(p, side, v.when));
  return (
    <div className="hc-sched-weeks">
      <div className="hc-sched-week hc-sched-week--head" aria-hidden>
        <span />
        {LETTERS.map((l, i) => (
          <span key={i} className="hc-small hc-muted">
            {l}
          </span>
        ))}
      </div>
      {weeks.map((w) => (
        <ul key={w} className="hc-sched-week" aria-label={`Week of ${dayLabelOf(w)}`}>
          <li className="hc-small hc-muted hc-sched-week__month" aria-hidden>
            {dayLabelOf(w).slice(5, 8)}
          </li>
          {LETTERS.map((_, i) => {
            const day = w + i * DAY;
            const here = dated.filter((v) => v.day === day);
            const due = day === need;
            const out = here.some((v) => v.status !== 'Done' && isAway(p, side, v.when));
            const label = [dayLabelOf(day), day === TODAY_AT && 'today', ...here.map((v) => `${v.what}, ${v.status}${out ? ', outside the times at home' : ''}`), due && 'deadline'].filter(Boolean).join(': ');
            const kind = !here.length ? '' : here.every((v) => v.status === 'Done') ? ' hc-sched-day--done' : here.some((v) => v.isNew) ? ' hc-sched-day--asked' : ' hc-sched-day--visit';
            return (
              <li key={day} className={`hc-sched-day${kind}${day === TODAY_AT ? ' hc-sched-day--today' : ''}`} title={here.length || due || day === TODAY_AT ? label : undefined}>
                <span className="hc-visually-hidden">{label}</span>
                <span aria-hidden>{new Date(day).getUTCDate()}</span>
                {due && <Icon name="flag" size={16} />}
                {out && !due && <Icon name="warning" size={16} />}
              </li>
            );
          })}
        </ul>
      ))}
      <p className="hc-small hc-muted hc-sched-key" aria-hidden>
        <span>
          <i className="hc-sched-day--visit" /> Visit
        </span>
        {dated.some((v) => v.isNew) && (
          <span>
            <i className="hc-sched-day--asked" /> Not Agreed Yet
          </span>
        )}
        {need !== undefined && (
          <span>
            <Icon name="flag" size={16} /> {side === 'you' ? 'Your Deadline' : 'Their Deadline'}
          </span>
        )}
        {away && (
          <span>
            <Icon name="warning" size={16} /> {side === 'you' ? 'You’re Not Home' : 'They’re Not Home'}
          </span>
        )}
      </p>
    </div>
  );
}

/* ---------------- The card ---------------- */

/** Yes, another time, or no, to what the other side asked for */
/** What to know before you answer: why they asked, when you're home, and your deadline */
export const visitAskText = (p: Project, side: Side, v: Visit) =>
  [v.ask!.why && `“${v.ask!.why}”`, isAway(p, side, v.ask!.when) && `${homeText(p, side)}, so this is outside those times.`, side === 'you' && !v.fix && effectOf(p, v.ask!.when, v.id)].filter(Boolean).join(' ');

export function VisitAnswer({ p, side, v, onSay, onOther }: Props & { v: Visit; onOther: () => void }) {
  const ask = v.ask!;
  return (
    <div className="hc-pa-note" role="group" aria-label={v.isNew ? 'New visit' : 'New time'}>
      <Icon name="schedule" size={20} />
      <div>
        <p className="hc-medium-semibold">
          {side === 'you' ? p.pro?.name : 'They'} asked {v.isNew ? 'for this visit' : `to ${side === 'you' ? 'come' : 'move it to'} ${ask.when}${side === 'you' ? ' instead' : ''}`}
        </p>
        <p className="hc-small">{visitAskText(p, side, v)}</p>
        <div className="hc-proj-row">
          <Button size="small" onClick={() => onSay(agree(p, v, side))}>
            {side === 'you' ? 'That Works' : 'Yes, We’ll Be There'}
          </Button>
          <Button size="small" variant="secondary" onClick={onOther}>
            {side === 'you' ? 'Pick Another Time' : 'Offer Another Time'}
          </Button>
          <Button size="small" variant="secondary" onClick={() => onSay(refuse(p, v, side))}>
            {v.isNew ? (side === 'you' ? 'Not Needed' : 'Can’t Come') : 'Keep the Time'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** A visit that would book over the deadline, or leave days before it */
function deadlineLine(p: Project, need: number, side: Side) {
  const last = Math.max(...toCome(p).flatMap((v) => (v.day === undefined || v.fix ? [] : [v.day])));
  if (!Number.isFinite(last)) return side === 'you' ? 'When you want it done' : 'When they want it done';
  const n = Math.round((need - last) / DAY);
  return n < 0 ? `The last visit is ${plural(-n, 'day')} after it` : n ? `${plural(n, 'day')} after the last visit` : 'The same day as the last visit';
}

export function ScheduleCard({ p, side, padding, onSay }: Props & { padding: Pad }) {
  const [form, setForm] = useState<'new' | 'first' | Visit | null>(null);
  const [off, setOff] = useState<Visit | null>(null);
  const visits = visitsOf(p);
  const agreed = visits.filter((v) => !v.isNew);
  const can = canVisit(p);
  const need = p.needBy && !p.closed ? Date.parse(`${p.needBy}T00:00Z`) : undefined;
  if (!visits.length && !can) return null;
  const done = (m: string) => (setForm(null), setOff(null), onSay(m));
  const rows: { at: number; el: React.ReactNode }[] = visits.map((v) => {
    const open = v.status !== 'Done' && v.status !== 'On Site';
    // Theirs to move until they set off
    const move = can && open && !v.ask && v.status !== 'On the Way' && v.day !== undefined;
    const away = open && !v.ask && isAway(p, side, v.when);
    return {
      at: v.day ?? Infinity,
      el: (
        <li key={v.id} className={`hc-sched-row${v.status === 'Done' ? ' hc-sched-row--done' : ''}`}>
          <DayTile day={v.day} />
          <div className="hc-sched-row__text">
            <p className="hc-medium-semibold">{v.what}</p>
            <p className="hc-small">
              {v.when}
              {v.was && v.was !== v.when && <span className="hc-muted"> · was {v.was}</span>}
            </p>
            <p className="hc-small hc-muted">{[visitCount(p, v), side === 'you' ? p.pro?.name : '', v.section].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="hc-sched-row__side">
            <StatusPill label={v.isNew ? (v.ask!.by === side ? 'Waiting for a Yes' : 'Needs Your Answer') : v.status} tone={TONE[v.status]} />
            {move && (
              <span className="hc-plan-tools">
                <Button variant="tertiary" size="small" icon="edit" aria-label={`Change: ${v.what}, ${v.when}`} title="Change the Visit" onClick={() => setForm(v)} />
                {v.id !== 'first' && <Button variant="tertiary" size="small" icon="delete" aria-label={`Cancel: ${v.what}, ${v.when}`} title="Cancel the Visit" onClick={() => setOff(v)} />}
              </span>
            )}
          </div>
          {away && (
            <p className="hc-small hc-sched-check hc-sched-check--warn hc-sched-row__wide">
              <Icon name="warning" size={16} />
              <span>{homeText(p, side)}, so this one is outside those times.</span>
            </p>
          )}
          {v.ask && (
            <div className="hc-sched-row__wide">
              {v.ask.by !== side ? (
                <VisitAnswer p={p} side={side} v={v} onSay={onSay} onOther={() => setForm(v)} />
              ) : (
                <div className="hc-sched-wait">
                  <p className="hc-small">
                    {v.isNew ? `Waiting for ${who(p, side)} to say yes.` : `You asked to move it to ${v.ask.when}. Waiting for ${who(p, side)}.`}
                  </p>
                  <Button size="small" variant="secondary" onClick={() => onSay(takeBack(p, v, side))}>
                    Take It Back
                  </Button>
                </div>
              )}
            </div>
          )}
          {v.status === 'Booked' && !v.ask && v.day !== undefined && v.day >= TODAY_AT && (
            <div className="hc-sched-row__wide">
              <Button
                size="small"
                variant="secondary"
                leadingIcon="calendar"
                aria-label={`Add to My Calendar: ${v.what}, ${v.when}`}
                onClick={() => (downloadIcs({ id: `${p.id}-${v.id}`, title: `${p.title}: ${v.what}`, day: isoOf(v.day!), ...hoursOf(v.when), note: side === 'you' ? `${p.pro?.name} · ${p.ref}` : p.ref }), onSay('The calendar file is in your downloads. Open it to add the visit.'))}
              >
                Add to My Calendar
              </Button>
            </div>
          )}
        </li>
      ),
    };
  });
  if (need !== undefined)
    rows.push({
      at: need + DAY / 2,
      el: (
        <li key="deadline" className="hc-sched-row">
          <DayTile day={need} />
          <div className="hc-sched-row__text">
            <p className="hc-medium-semibold">{side === 'you' ? 'Your Deadline' : 'Their Deadline'}</p>
            <p className="hc-small">{dayLabelOf(need)}</p>
            <p className="hc-small hc-muted">{deadlineLine(p, need, side)}</p>
          </div>
          <div className="hc-sched-row__side">
            <Icon name="flag" size={20} />
          </div>
        </li>
      ),
    });
  rows.sort((a, b) => a.at - b.at);
  const none = !agreed.length && !p.visit;
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-sched" className="hc-sched">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="project-schedule">
          <h2 id="hc-sched" className="hc-large-bold">
            Schedule
          </h2>
        </ExplainedTitle>
        {can && (
          <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setForm(none ? 'first' : 'new')}>
            {none ? 'Set the Visit Time' : side === 'pro' || p.outside ? 'Add a Visit' : 'Ask for a Visit'}
          </Button>
        )}
      </div>
      {visits.length > 1 && <Weeks p={p} side={side} visits={visits} />}
      {!visits.length && <p className="hc-medium">No visit is booked yet.</p>}
      {rows.length > 0 && <ol className="hc-sched-rows">{rows.map((r) => r.el)}</ol>}
      {form && <VisitDialog p={p} side={side} first={form === 'first'} fix={form === 'new' && (p.stage === 'disputed' || p.stage === 'done')} visit={typeof form === 'object' ? form : undefined} onSay={done} onCancel={() => setForm(null)} />}
      {off && (
        <FormDialog title="Cancel This Visit?" description={`${off.what}, ${off.when}. ${p.outside ? `Let ${who(p, side)} know yourself.` : `We’ll tell ${who(p, side)}.`} The rest of the project stays as it is.`} fields={[]} values={{}} submitLabel="Cancel the Visit" submitVariant="destructive" cancelLabel="Keep It" onSave={() => done(cancelVisit(p, off, side))} onCancel={() => setOff(null)} />
      )}
    </Card>
  );
}

const DayTile = ({ day }: { day?: number }) => (
  <span className="hc-sched-tile" aria-hidden>
    {day === undefined ? (
      <Icon name="calendar" size={20} />
    ) : (
      <>
        <span className="hc-small">{dayLabelOf(day).slice(5, 8)}</span>
        <span className="hc-large-bold">{new Date(day).getUTCDate()}</span>
      </>
    )}
  </span>
);
