import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural } from '../../format';
import './C11-maintenance-calendar.css';

/** One thing on the calendar: its day, and its hours when it has them (a visit 8–10 AM); none: all day */
export type CalendarEntry = { id: string; title: string; date: Date; hour?: number; endHour?: number; tone?: string; hint?: string; dot?: ReactNode };

export type CalendarSpan = 'day' | 'week' | '2weeks' | 'month';
const SPANS: { id: CalendarSpan; label: string }[] = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: '2weeks', label: '2 Weeks' },
  { id: 'month', label: 'Month' },
];

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day0 = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const weekStart = (d: Date) => plusDays(day0(d), -d.getDay());
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 || h === 24 ? 'AM' : 'PM'}`;
/** "8–10 AM", "11 AM–1 PM", "9 AM" */
const timeLabel = (e: CalendarEntry) => {
  if (e.hour === undefined) return 'All day';
  if (e.endHour === undefined) return hourLabel(e.hour);
  const sameHalf = e.hour < 12 === e.endHour < 12;
  return `${sameHalf ? e.hour % 12 || 12 : hourLabel(e.hour)}–${hourLabel(e.endHour)}`;
};

/** "Nov 15 – 21, 2026", "Nov 29 – Dec 5, 2026", "Dec 27, 2026 – Jan 2, 2027" */
function rangeLabel(a: Date, b: Date) {
  if (a.getFullYear() !== b.getFullYear()) return `${MON[a.getMonth()]} ${a.getDate()}, ${a.getFullYear()} – ${MON[b.getMonth()]} ${b.getDate()}, ${b.getFullYear()}`;
  if (a.getMonth() !== b.getMonth()) return `${MON[a.getMonth()]} ${a.getDate()} – ${MON[b.getMonth()]} ${b.getDate()}, ${b.getFullYear()}`;
  return `${MON[a.getMonth()]} ${a.getDate()} – ${b.getDate()}, ${b.getFullYear()}`;
}

/**
 * Review change: one calendar (was a card per month on Tasks), shared by Tasks (C11, Calendar switch on) and the Calendar
 * page (_calendar.tsx). Day, Week, 2 Weeks or Month (kept in the address, ?span=), with Previous and Next (a day, a week,
 * two weeks or a month at a time) and Today. Week, 2 Weeks and Month are day grids: on the web each entry is a chip on its
 * day (red overdue, green reminder or follow-up) that opens it, and a day's number opens that Day; on the phone the busy
 * days are highlighted (a dot per entry) and tapping one lists its entries under the calendar (renderPicked). Day lists
 * the all-day entries first, then the day by the hour (7 AM to 8 PM, wider when something falls outside), each entry at
 * its hour with its times. Today (the prototype's today) is ringed; days before it are muted.
 */
export function CalendarView({
  entries,
  mobile,
  today,
  onOpen,
  renderPicked,
  noun = 'item',
}: {
  entries: CalendarEntry[];
  mobile: boolean;
  today: Date;
  onOpen: (id: string) => void;
  /** Phone: the picked day's entries, as rows */
  renderPicked: (ids: string[]) => ReactNode;
  /** What an entry is ("3 tasks", "Dec 3: 2 items") */
  noun?: string;
}) {
  const [params, setParams] = useSearchParams();
  const span: CalendarSpan = (SPANS.find((s) => s.id === params.get('span'))?.id ?? 'month') as CalendarSpan;
  const [anchor, setAnchor] = useState(() => day0(today));
  const [picked, setPicked] = useState<Date | null>(null);
  const setSpan = (s: CalendarSpan, at?: Date) => {
    setParams(
      (p) => {
        if (s === 'month') p.delete('span');
        else p.set('span', s);
        return p;
      },
      { replace: true },
    );
    if (at) setAnchor(at);
    setPicked(null);
  };
  const step = (by: number) => {
    setPicked(null);
    setAnchor((a) =>
      span === 'month' ? new Date(a.getFullYear(), a.getMonth() + by, 1) : plusDays(a, by * (span === 'day' ? 1 : span === 'week' ? 7 : 14)),
    );
  };

  // The days shown
  const first = span === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth(), 1) : span === 'day' ? anchor : weekStart(anchor);
  const count = span === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate() : span === 'day' ? 1 : span === 'week' ? 7 : 14;
  const days = Array.from({ length: count }, (_, i) => plusDays(first, i));
  const last = days[days.length - 1];
  const inRange = entries.filter((e) => day0(e.date) >= first && day0(e.date) <= last);
  const on = (d: Date) => entries.filter((e) => sameDay(e.date, d)).sort((a, b) => (a.hour ?? -1) - (b.hour ?? -1));
  const title =
    span === 'month'
      ? `${anchor.toLocaleString('en-US', { month: 'long' })} ${anchor.getFullYear()}`
      : span === 'day'
        ? anchor.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        : rangeLabel(first, last);
  const isPast = (d: Date) => d < day0(today);
  const label = (d: Date) => (d.getDate() === 1 && span !== 'month' ? `${MON[d.getMonth()]} 1` : String(d.getDate()));

  const head = (
    <header className="hc-cal-view__head">
      <div className="hc-cal-view__title">
        <h2 className="hc-large-bold" aria-live="polite">
          {title}
        </h2>
        <p className="hc-small hc-muted">{inRange.length ? plural(inRange.length, noun) : `No ${noun}s`}</p>
      </div>
      <div className="hc-cal-view__nav">
        <Button variant="secondary" size="small" icon="arrow-back" aria-label="Previous" title="Previous" onClick={() => step(-1)} />
        <Button variant="secondary" size="small" onClick={() => (setAnchor(day0(today)), setPicked(null))}>
          Today
        </Button>
        <Button variant="secondary" size="small" icon="arrow-back" className="hc-cal-view__next" aria-label="Next" title="Next" onClick={() => step(1)} />
      </div>
      <ChipGroup className="hc-cal-view__spans" role="radiogroup" aria-label="Calendar view">
        {SPANS.map((s) => (
          <Chip key={s.id} size="small" role="radio" aria-checked={span === s.id} selected={span === s.id} onClick={() => setSpan(s.id)}>
            {s.label}
          </Chip>
        ))}
      </ChipGroup>
    </header>
  );

  // Day: all day first, then by the hour
  if (span === 'day') {
    const list = on(anchor);
    const allDay = list.filter((e) => e.hour === undefined);
    const timed = list.filter((e) => e.hour !== undefined);
    const from = Math.min(7, ...timed.map((e) => e.hour!));
    const to = Math.max(20, ...timed.map((e) => e.hour!));
    const chip = (e: CalendarEntry, withTime: boolean) => (
      <button key={e.id} type="button" className={['hc-c11-cal__job', e.tone && `hc-c11-cal__job--${e.tone}`].filter(Boolean).join(' ')} title={e.hint ?? e.title} onClick={() => onOpen(e.id)}>
        {withTime && <span className="hc-cal-view__time">{timeLabel(e)}</span>}
        {e.dot}
        {e.title}
      </button>
    );
    return (
      <div className="hc-cal-view">
        {head}
        <div className={['hc-cal-day', sameDay(anchor, today) && 'is-today'].filter(Boolean).join(' ')} aria-label={`${title} by the hour`}>
          <div className="hc-cal-day__row hc-cal-day__row--allday">
            <span className="hc-cal-day__hour hc-small hc-muted">All day</span>
            <div className="hc-cal-day__slot">{allDay.length ? allDay.map((e) => chip(e, false)) : <span className="hc-small hc-muted">Nothing all day</span>}</div>
          </div>
          {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => (
            <div key={h} className="hc-cal-day__row">
              <span className="hc-cal-day__hour hc-small hc-muted">{hourLabel(h)}</span>
              <div className="hc-cal-day__slot">{timed.filter((e) => e.hour === h).map((e) => chip(e, true))}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const lead = span === 'month' ? first.getDay() : 0;
  const pads = Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} className="hc-c11-cal__pad" aria-hidden />);
  const tail = Array.from({ length: (7 - ((lead + count) % 7)) % 7 }, (_, i) => <span key={`end-${i}`} className="hc-c11-cal__pad" aria-hidden />);
  const dow = DOW.map((d) => (
    <span key={d} className="hc-c11-cal__dow" aria-hidden>
      {mobile ? d[0] : d}
    </span>
  ));
  const dayClass = (d: Date, extra?: string | false) => ['hc-c11-cal__day', sameDay(d, today) && 'is-today', isPast(d) && 'is-past', extra].filter(Boolean).join(' ');

  if (mobile) {
    const dayEntries = picked ? on(picked) : [];
    return (
      <div className="hc-cal-view">
        {head}
        <div className={['hc-c11-cal hc-c11-cal--compact', span !== 'month' && 'hc-c11-cal--weeks'].filter(Boolean).join(' ')} aria-label={`${title} calendar`}>
          {dow}
          {pads}
          {days.map((d) => {
            const list = on(d);
            if (!list.length)
              return (
                <span key={d.toISOString()} className={dayClass(d)}>
                  {label(d)}
                </span>
              );
            const isPicked = !!picked && sameDay(picked, d);
            return (
              <button
                key={d.toISOString()}
                type="button"
                className={dayClass(d, ['hc-c11-cal__day--jobs', list.some((e) => e.tone === 'danger') && 'hc-c11-cal__day--overdue', isPicked && 'is-picked'].filter(Boolean).join(' '))}
                aria-pressed={isPicked}
                aria-label={`${MON[d.getMonth()]} ${d.getDate()}: ${plural(list.length, noun)}`}
                onClick={() => setPicked(isPicked ? null : d)}
              >
                {label(d)}
                <span className="hc-c11-cal__dots" aria-hidden>
                  {list.slice(0, 3).map((e) => (
                    <span key={e.id} />
                  ))}
                </span>
              </button>
            );
          })}
          {tail}
        </div>
        {picked && dayEntries.length ? (
          <div className="hc-c11-cal__picked">{renderPicked(dayEntries.map((e) => e.id))}</div>
        ) : (
          <p className="hc-small hc-muted hc-c11-cal__hint">Tap a highlighted day to see what’s on it.</p>
        )}
      </div>
    );
  }

  return (
    <div className="hc-cal-view">
      {head}
      <div className={['hc-c11-cal', span !== 'month' && 'hc-c11-cal--weeks'].filter(Boolean).join(' ')} aria-label={`${title} calendar`}>
        {dow}
        {pads}
        {days.map((d) => (
          <div key={d.toISOString()} className={dayClass(d)}>
            <button type="button" className="hc-c11-cal__num" aria-label={`Open ${d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`} onClick={() => setSpan('day', d)}>
              {label(d)}
            </button>
            {on(d).map((e) => (
              <button key={e.id} type="button" className={['hc-c11-cal__job', e.tone && `hc-c11-cal__job--${e.tone}`].filter(Boolean).join(' ')} title={e.hint ?? e.title} onClick={() => onOpen(e.id)}>
                {e.hour !== undefined && <span className="hc-cal-view__time">{timeLabel(e)}</span>}
                {e.dot}
                {e.title}
              </button>
            ))}
          </div>
        ))}
        {tail}
      </div>
    </div>
  );
}
