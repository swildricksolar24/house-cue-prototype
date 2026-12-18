import { useState, type ReactNode } from 'react';
import { plural } from '../../format';
import './C11-maintenance-calendar.css';

/** One thing on a calendar day */
export type CalendarEntry = { id: string; title: string; day: number; tone?: string; hint?: string };

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Review change: a month as a calendar, shared by Plan (C11, a card per month) and the Calendar page (_calendar.tsx, a
 * month at a time). Web: a full month grid with each entry as a chip on its day (red overdue, green check-up); a chip
 * opens it. Phone: a compact month with the busy days highlighted (a dot per entry); tapping a day lists its entries
 * under the calendar (renderPicked). Today is ringed, days before today are muted.
 */
export function MonthCalendar({
  year,
  month,
  entries,
  mobile,
  onOpen,
  renderPicked,
  noun = 'item',
}: {
  year: number;
  /** 0–11 */
  month: number;
  entries: CalendarEntry[];
  mobile: boolean;
  onOpen: (id: string) => void;
  /** Phone: the picked day's entries, as rows */
  renderPicked: (ids: string[]) => ReactNode;
  /** What an entry is, for the day's label ("Dec 3: 2 projects") */
  noun?: string;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const now = new Date();
  const name = new Date(year, month, 1).toLocaleString('en-US', { month: 'long' });
  const lead = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const on = (day: number) => entries.filter((e) => e.day === day);
  const isToday = (day: number) => now.getFullYear() === year && now.getMonth() === month && now.getDate() === day;
  const isPast = (day: number) => new Date(year, month, day) < new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayClass = (day: number, extra: string | false) => ['hc-c11-cal__day', isToday(day) && 'is-today', isPast(day) && 'is-past', extra].filter(Boolean).join(' ');
  const head = DOW.map((d) => (
    <span key={d} className="hc-c11-cal__dow" aria-hidden>
      {mobile ? d[0] : d}
    </span>
  ));
  const pads = Array.from({ length: lead }, (_, i) => <span key={`pad-${i}`} className="hc-c11-cal__pad" aria-hidden />);
  if (mobile) {
    const dayEntries = picked ? on(picked) : [];
    return (
      <>
        <div className="hc-c11-cal hc-c11-cal--compact" aria-label={`${name} ${year} calendar`}>
          {head}
          {pads}
          {Array.from({ length: days }, (_, i) => {
            const day = i + 1;
            const list = on(day);
            if (!list.length)
              return (
                <span key={day} className={dayClass(day, false)}>
                  {day}
                </span>
              );
            return (
              <button
                key={day}
                type="button"
                className={dayClass(day, ['hc-c11-cal__day--jobs', list.some((e) => e.tone === 'danger') && 'hc-c11-cal__day--overdue', picked === day && 'is-picked'].filter(Boolean).join(' '))}
                aria-pressed={picked === day}
                aria-label={`${name} ${day}: ${plural(list.length, noun)}`}
                onClick={() => setPicked(picked === day ? null : day)}
              >
                {day}
                <span className="hc-c11-cal__dots" aria-hidden>
                  {list.slice(0, 3).map((e) => (
                    <span key={e.id} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        {picked && dayEntries.length ? (
          <div className="hc-c11-cal__picked">{renderPicked(dayEntries.map((e) => e.id))}</div>
        ) : (
          <p className="hc-small hc-muted hc-c11-cal__hint">Tap a highlighted day to see what’s due.</p>
        )}
      </>
    );
  }
  return (
    <div className="hc-c11-cal" aria-label={`${name} ${year} calendar`}>
      {head}
      {pads}
      {Array.from({ length: days }, (_, i) => {
        const day = i + 1;
        return (
          <div key={day} className={dayClass(day, false)}>
            <span className="hc-c11-cal__num">{day}</span>
            {on(day).map((e) => (
              <button key={e.id} type="button" className={['hc-c11-cal__job', e.tone && `hc-c11-cal__job--${e.tone}`].filter(Boolean).join(' ')} title={e.hint ?? e.title} onClick={() => onOpen(e.id)}>
                {e.title}
              </button>
            ))}
          </div>
        );
      })}
      {/* Blank days after the month, so the last week's row is closed */}
      {Array.from({ length: (7 - ((lead + days) % 7)) % 7 }, (_, i) => (
        <span key={`end-${i}`} className="hc-c11-cal__pad" aria-hidden />
      ))}
    </div>
  );
}
