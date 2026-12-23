import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker, toIsoDate } from '../../../components/DatePicker/DatePicker';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { Select } from '../../../components/Select/Select';
import { listJoin, plural } from '../../format';
import { CALENDAR_HOURS, CALENDAR_PROVIDER, CALENDARS, SAMPLE_BUSY, setCalendarLink, setUsualTimes, useCalendarLink, useUsualTimes, type HomeSlot, type HomeTimes, type WeekSlot } from '../../prototype/availability';
import { AccountConfirmDialog } from '../../shells/AccountConfirmDialog';
import { FormDialog } from '../../shells/EditDialog';
import { useBookedVisits, type BookedVisit } from './_calendar';
import { DAY_NAMES, homeTimesText, hoursText, hourText } from './_owner-jobs';
import { dayLabel, TODAY, WEEKDAYS_SHORT } from './_tasks';
import './_request-quotes.css';

/**
 * Review change (When You're Home): two ways to say it. Days and Times: days of the week with hours, as many sets as you
 * need (Mon and Fri mornings, Tue and Thu afternoons), and exact dates for one-offs; a day you leave out isn't offered. Use
 * My Calendar: HouseCue offers what's free on it, inside the hours you're fine with, and keeps up as it changes.
 * A new quote starts with your usual times (Settings, Availability; prototype/availability.ts). Used by Request
 * Quotes, Edit Request and Edit Project, Settings (C34) and Agent Preferences (C42).
 */

const BLANK_WEEK: WeekSlot = { days: [], from: 9, to: 12 };
const BLANK: HomeTimes = { mode: 'times', weekly: [BLANK_WEEK], dates: [], hours: CALENDAR_HOURS };

export const writeHomeTimes = (t?: HomeTimes | null) => (t ? JSON.stringify(t) : '');
export const readHomeTimes = (v?: string): HomeTimes => {
  try {
    return v ? { ...BLANK, ...(JSON.parse(v) as Partial<HomeTimes>) } : BLANK;
  } catch {
    return BLANK;
  }
};
/** What's kept: sets with a day and dates picked, dates soonest first; nothing when neither is filled in */
export function sentHomeTimes(t: HomeTimes): HomeTimes | undefined {
  const clean = { ...t, weekly: t.weekly.filter((s) => s.days.length), dates: t.dates.filter((s) => s.day).sort((a, b) => a.day.localeCompare(b.day) || a.from - b.from) };
  if (t.mode === 'calendar') return t.hours.days.length ? clean : { ...clean, hours: CALENDAR_HOURS };
  return clean.weekly.length || clean.dates.length ? clean : undefined;
}
/** Requests saved with the old four choices */
const WORDS: Record<string, WeekSlot> = { mornings: { days: [1, 2, 3, 4, 5], from: 8, to: 12 }, afternoons: { days: [1, 2, 3, 4, 5], from: 12, to: 17 }, evenings: { days: [1, 2, 3, 4, 5], from: 17, to: 20 }, weekends: { days: [6, 7], from: 9, to: 17 } };
export const homeTimesFromWords = (words: string[]): HomeTimes | undefined => (words.length ? { ...BLANK, weekly: words.map((w) => WORDS[w]).filter(Boolean) } : undefined);

const FIRST = 6;
const LAST = 22;
const HOURS = Array.from({ length: (LAST - FIRST) * 2 + 1 }, (_, i) => FIRST + i / 2);
const options = (list: number[]) => list.map((h) => ({ value: String(h), label: hourText(h) }));
const weekday = (iso: string) => new Date(`${iso}T12:00`).getDay() || 7;
const dateText = (iso: string) => `${WEEKDAYS_SHORT[new Date(`${iso}T12:00`).getDay()]}, ${dayLabel(iso)}`;
/** A start after the end moves the end along */
const withHours = <T extends { from: number; to: number }>(s: T, patch: Partial<T>): T => {
  const next = { ...s, ...patch };
  return next.to > next.from ? next : { ...next, to: Math.min(LAST, next.from + 2) };
};
const overlaps = (x: { from: number; to: number }, s: { from: number; to: number }) => x.from < s.to && x.to > s.from;
const visitName = (x: BookedVisit) => `${x.title}${x.vendor ? ` with ${x.vendor}` : ''}`;

function DayChips({ value, onChange, label }: { value: number[]; onChange: (days: number[]) => void; label: string }) {
  return (
    <div className="hc-ht-days" role="group" aria-label={label}>
      {DAY_NAMES.map((name, i) => {
        const on = value.includes(i + 1);
        return (
          <Chip key={name} size="small" aria-pressed={on} selected={on} onClick={() => onChange(on ? value.filter((x) => x !== i + 1) : [...value, i + 1].sort((a, b) => a - b))}>
            {name}
          </Chip>
        );
      })}
    </div>
  );
}

function FromTo({ slot, onChange }: { slot: { from: number; to: number }; onChange: (patch: { from?: number; to?: number }) => void }) {
  return (
    <>
      <Select label="From" placeholder="" value={String(slot.from)} options={options(HOURS.slice(0, -1))} onValueChange={(x) => onChange({ from: Number(x) })} />
      <Select label="To" placeholder="" value={String(slot.to)} options={options(HOURS.filter((h) => h > slot.from))} onValueChange={(x) => onChange({ to: Number(x) })} />
    </>
  );
}

const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <Button variant="tertiary" size="small" className="hc-ht-remove" aria-label={label} onClick={onClick}>
    Remove
  </Button>
);

/** Days of the week and the hours on them */
function WeekRow({ slot, n, visits, onChange, onRemove }: { slot: WeekSlot; n: number; visits: BookedVisit[]; onChange: (s: WeekSlot) => void; onRemove?: () => void }) {
  const booked = visits.filter((x) => slot.days.includes(weekday(x.day)) && overlaps(x, slot));
  return (
    <div className="hc-rq-slot hc-ht-week" role="group" aria-label={`Days and times ${n}`}>
      <DayChips label="Days" value={slot.days} onChange={(days) => onChange({ ...slot, days })} />
      <FromTo slot={slot} onChange={(patch) => onChange(withHours(slot, patch))} />
      {(onRemove || !slot.days.length || booked.length > 0) && (
        <div className="hc-rq-slot__foot">
          {!slot.days.length ? (
            <p className="hc-small hc-muted">Pick the days these hours are for.</p>
          ) : booked.length ? (
            <p className="hc-small hc-muted hc-ht-booked">
              <Icon name="calendar" size={16} />
              <span>
                {visitName(booked[0])} is already booked {dateText(booked[0].day)}, {hoursText(booked[0].from, booked[0].to)}
                {booked.length > 1 && `, and ${plural(booked.length - 1, 'more visit')}`}. {booked.length > 1 ? 'Those times aren’t' : 'That time isn’t'} offered.
              </span>
            </p>
          ) : (
            <span />
          )}
          {onRemove && <Remove label={`Remove days and times ${n}`} onClick={onRemove} />}
        </div>
      )}
    </div>
  );
}

/** One date and the hours on it, checked against the visits on your HouseCue calendar */
function DateRow({ slot, n, visits, onChange, onRemove }: { slot: HomeSlot; n: number; visits: BookedVisit[]; onChange: (s: HomeSlot) => void; onRemove: () => void }) {
  const clash = slot.day ? visits.find((x) => x.day === slot.day && overlaps(x, slot)) : undefined;
  return (
    <div className="hc-rq-slot" role="group" aria-label={`Date ${n}`}>
      <DatePicker className="hc-rq-slot__day" label="Date" inline value={slot.day} onValueChange={(day) => onChange({ ...slot, day: day && day < TODAY ? TODAY : day })} today={new Date(`${TODAY}T12:00`)} />
      <FromTo slot={slot} onChange={(patch) => onChange(withHours(slot, patch))} />
      <div className="hc-rq-slot__foot">
        {!slot.day ? (
          <p className="hc-small hc-muted">Pick a date to include this time.</p>
        ) : clash ? (
          <p className="hc-small hc-rq-slot__check hc-rq-slot__check--clash">
            <Icon name="warning" size={16} />
            <span>
              {visitName(clash)} is on your calendar then, {hoursText(clash.from, clash.to)}.
            </span>
          </p>
        ) : (
          <p className="hc-small hc-rq-slot__check">
            <Icon name="check" size={16} />
            No visits on your HouseCue calendar then.
          </p>
        )}
        <Remove label={`Remove date ${n}`} onClick={onRemove} />
      </div>
    </div>
  );
}

/** Hours free on a day: the ones you're fine with, less what's busy (an hour or more) */
function freeHours(hours: WeekSlot, busy: [number, number][]) {
  const free: [number, number][] = [];
  let at = hours.from;
  for (const [from, to] of [...busy].sort((a, b) => a[0] - b[0])) {
    if (Math.min(from, hours.to) - at >= 1) free.push([at, Math.min(from, hours.to)]);
    at = Math.max(at, to);
  }
  if (hours.to - at >= 1) free.push([at, hours.to]);
  return free;
}
/** When a visit could start on a day of the week (1 = Monday): each set of hours, or the first free time on your calendar */
export function visitStarts(t: HomeTimes, dow: number, connected: boolean): number[] {
  if (t.mode === 'times') return t.weekly.filter((s) => s.days.includes(dow)).map((s) => s.from);
  return t.hours.days.includes(dow) ? freeHours(t.hours, connected ? (SAMPLE_BUSY[dow] ?? []) : []).slice(0, 1).map(([from]) => from) : [];
}

/** What's free in the next two weeks, from tomorrow: the hours you're fine with, less what's on the calendar (an hour or more) */
function openTimes(hours: WeekSlot, visits: BookedVisit[], connected: boolean) {
  const out: { day: string; free: [number, number][] }[] = [];
  for (let i = 1; i <= 14; i++) {
    const date = new Date(`${TODAY}T12:00`);
    date.setDate(date.getDate() + i);
    const day = toIsoDate(date);
    const dow = weekday(day);
    if (!hours.days.includes(dow)) continue;
    out.push({ day, free: freeHours(hours, [...(connected ? (SAMPLE_BUSY[dow] ?? []) : []), ...visits.filter((x) => x.day === day).map((x): [number, number] => [x.from, x.to])]) });
  }
  return out;
}

const SHOWN = 5;
function CalendarTimes({ hours, visits, onChange }: { hours: WeekSlot; visits: BookedVisit[]; onChange: (s: WeekSlot) => void }) {
  const link = useCalendarLink();
  const [signingIn, setSigningIn] = useState('');
  const [more, setMore] = useState(false);
  const days = openTimes(hours, visits, !!link);
  return (
    <div className="hc-rq-slots">
      {link ? (
        <p className="hc-small hc-rq-slot__check">
          <Icon name="check" size={16} />
          <span>
            {link.calendar} is connected ({link.account}). HouseCue sees busy and free times only.
          </span>
        </p>
      ) : (
        <div className="hc-rq-slot hc-ht-connect">
          <p className="hc-small">
            <strong>Connect your calendar</strong> so your own appointments count. Until then, HouseCue goes by the visits booked here.
          </p>
          <div className="hc-rq-media">
            {CALENDARS.map((c) => (
              <Button key={c} variant="secondary" size="small" aria-label={`Connect ${c}`} onClick={() => setSigningIn(c)}>
                {CALENDAR_PROVIDER[c] === 'Microsoft' ? 'Outlook' : CALENDAR_PROVIDER[c]}
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="hc-rq-slot hc-ht-week" role="group" aria-label="Hours you're fine with">
        <span className="hc-input__label hc-ht-full">Only Offer Times Between</span>
        <DayChips label="Days" value={hours.days} onChange={(d) => onChange({ ...hours, days: d })} />
        <FromTo slot={hours} onChange={(patch) => onChange(withHours(hours, patch))} />
      </div>
      <div className="hc-task-field">
        <span className="hc-input__label">What Vendors Can Pick</span>
        {days.length ? (
          <dl className="hc-ht-open" aria-live="polite">
            {(more ? days : days.slice(0, SHOWN)).map((x) => (
              <div key={x.day}>
                <dt>{dateText(x.day)}</dt>
                <dd className={`hc-small${x.free.length ? '' : ' hc-muted'}`}>{x.free.length ? x.free.map(([a, b]) => hoursText(a, b)).join(', ') : 'Busy all day'}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="hc-small hc-muted">Pick at least one day.</p>
        )}
        {days.length > SHOWN && (
          <Button variant="link" size="small" className="hc-rq-more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Show Less' : 'Show Two Weeks'}
          </Button>
        )}
        <p className="hc-small hc-muted">This keeps up as your calendar changes. Vendors see these times, never what’s on your calendar.</p>
      </div>
      {signingIn && (
        <AccountConfirmDialog
          provider={CALENDAR_PROVIDER[signingIn]}
          service={signingIn}
          sees="Busy and free times"
          never="Event titles, people, locations or notes"
          onConfirm={(account) => (setCalendarLink({ calendar: signingIn, account }), setSigningIn(''))}
          onCancel={() => setSigningIn('')}
        />
      )}
    </div>
  );
}

/** Two sets of times are the same, dates aside */
const same = (a?: HomeTimes | null, b?: HomeTimes | null) => {
  const text = (t?: HomeTimes | null) => (t ? homeTimesText({ ...t, dates: [] }).join('|') : '');
  return text(a) === text(b);
};

export function HomeTimesField({ value, onChange, settings = false }: { value: string; onChange: (v: string) => void; /** Editing the usual times themselves: no dates, nothing about Settings */ settings?: boolean }) {
  const visits = useBookedVisits();
  const usual = useUsualTimes();
  const t = readHomeTimes(value);
  const set = (patch: Partial<HomeTimes>) => onChange(writeHomeTimes({ ...t, ...patch }));
  const weekly = t.weekly.length || t.dates.length ? t.weekly : [BLANK_WEEK];
  const setWeek = (i: number, s: WeekSlot) => set({ weekly: weekly.map((x, n) => (n === i ? s : x)) });
  const covered = new Set(weekly.flatMap((s) => s.days));
  const missing = DAY_NAMES.filter((_, i) => !covered.has(i + 1));
  const sent = sentHomeTimes(t);
  const canSave = !!sent && (t.mode === 'calendar' || sent.weekly.length > 0);
  return (
    <div className="hc-task-field hc-ht">
      <span className="hc-input__label">When You’re Home</span>
      <ChipGroup role="radiogroup" aria-label="How to say when you're home" className="hc-task-chips">
        {(
          [
            ['times', 'Days and Times', 'clock'],
            ['calendar', 'Use My Calendar', 'calendar'],
          ] as const
        ).map(([mode, label, icon]) => (
          <Chip key={mode} size="small" role="radio" aria-checked={t.mode === mode} selected={t.mode === mode} className="hc-task-chip-lead" onClick={() => set({ mode })}>
            <Icon name={icon} size={16} />
            {label}
          </Chip>
        ))}
      </ChipGroup>
      {t.mode === 'calendar' ? (
        <CalendarTimes hours={t.hours} visits={visits} onChange={(hours) => set({ hours })} />
      ) : (
        <div className="hc-rq-slots">
          {weekly.map((s, i) => (
            <WeekRow key={i} slot={s} n={i + 1} visits={visits} onChange={(x) => setWeek(i, x)} onRemove={weekly.length > 1 || t.dates.length > 0 ? () => set({ weekly: weekly.filter((_, n) => n !== i) }) : undefined} />
          ))}
          {t.dates.map((s, i) => (
            <DateRow key={`date-${i}`} slot={s} n={i + 1} visits={visits} onChange={(x) => set({ dates: t.dates.map((y, n) => (n === i ? x : y)) })} onRemove={() => set({ dates: t.dates.filter((_, n) => n !== i) })} />
          ))}
          <div className="hc-ht-add">
            <Button variant="link" size="small" onClick={() => set({ weekly: [...weekly, BLANK_WEEK] })}>
              Add Other Days
            </Button>
            {!settings && (
              <Button variant="link" size="small" onClick={() => set({ weekly: weekly.filter((s) => s.days.length), dates: [...t.dates, { day: '', from: 9, to: 12 }] })}>
                Add a Date
              </Button>
            )}
          </div>
          {covered.size > 0 && missing.length > 0 && (
            <p className="hc-small hc-muted" aria-live="polite">
              Not offered: {listJoin(missing)}.
            </p>
          )}
        </div>
      )}
      {!settings &&
        canSave &&
        (same(t, usual) ? (
          <p className="hc-small hc-muted">These are your usual times from Settings. Changes here are for this one only.</p>
        ) : (
          <Button variant="link" size="small" className="hc-rq-more" onClick={() => setUsualTimes(sent)}>
            Save as My Usual Times
          </Button>
        ))}
    </div>
  );
}

/** Your usual times on a settings page (C34 Availability, C42 Agent Preferences, C43 Connect Calendar): what they are, and Edit */
export function UsualTimesRow({ label = 'When you’re home' }: { label?: string }) {
  const usual = useUsualTimes();
  const [editing, setEditing] = useState(false);
  const lines = homeTimesText(usual);
  return (
    <>
      <DetailRow label={label} value={lines.length ? lines.map((x) => <span key={x} className="hc-rq-home">{x}</span>) : 'Not set'} actionLabel={lines.length ? 'Edit' : 'Add'} onAction={() => setEditing(true)} />
      {editing && (
        <FormDialog
          title="Your Usual Times"
          description="Every new quote starts with these. You can change them on any quote."
          width="wide"
          fields={[{ key: 'home', label: 'When You’re Home', optional: true, field: { kind: 'custom', render: (value, onChange) => <HomeTimesField settings value={value} onChange={onChange} /> } }]}
          values={{ home: writeHomeTimes(usual?.weekly.length || usual?.mode === 'calendar' ? usual : undefined) }}
          onSave={(v) => (setUsualTimes(sentHomeTimes(readHomeTimes(v.home))), setEditing(false))}
          onCancel={() => setEditing(false)}
        />
      )}
    </>
  );
}
