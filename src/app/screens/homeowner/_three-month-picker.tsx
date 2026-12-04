import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { formatIsoDate, fromIsoDate, toIsoDate } from '../../../components/DatePicker/DatePicker';
import '../../../components/DatePicker/DatePicker.css';
import './_three-month-picker.css';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const monthStart = (d: Date, add = 0) => new Date(d.getFullYear(), d.getMonth() + add, 1);
const same = (a: Date | null, b: Date | null) => !!a && !!b && toIsoDate(a) === toIsoDate(b);

type Props = {
  label: ReactNode;
  /** The chosen day as YYYY-MM-DD, or '' for none */
  value: string;
  onValueChange: (value: string) => void;
  helper?: ReactNode;
  error?: ReactNode;
  /** "Today" for the marker and the first month shown (default: the real today) */
  today?: Date;
  /** Months shown at a time (default 3; review change: the phone shows 1) */
  count?: number;
  /** Keep the label for screen readers only (when a heading above already asks the question) */
  hideLabel?: boolean;
};

/**
 * Review change: the New job page's "When do you need it by?" (from Plan) shows three months of calendar at a time (one
 * on the phone, `count`) instead of a date field with a dropdown calendar. It starts with the current day: the first month is this month, days
 * before today are greyed out and can't be picked, and ‹ stops at this month. ‹ › move the months one month at a
 * time; the chosen day is filled and today ringed (the HC/Date Picker's day styles). Arrow keys move a day (↑↓ a week), Page Up / Down a month;
 * only one day is in the tab order.
 */
export function ThreeMonthPicker({ label, value, onValueChange, helper, error, today = new Date(), count = 3, hideLabel = false }: Props) {
  const id = useId();
  const labelId = `hc-3mp-${id}`;
  const helperId = helper ? `${labelId}-helper` : undefined;
  const errorId = error ? `${labelId}-error` : undefined;
  const chosen = fromIsoDate(value);
  const day0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const first = monthStart(day0);
  const isPast = (d: Date) => d < day0;
  const [start, setStart] = useState(first);
  const [focus, setFocus] = useState<Date>(chosen && !isPast(chosen) ? chosen : day0);
  const root = useRef<HTMLDivElement>(null);
  const byKey = useRef(false);

  const months = Array.from({ length: count }, (_, i) => monthStart(start, i));
  const end = monthStart(start, count);
  const inView = (d: Date) => d >= start && d < end;
  // The day in the tab order: the focused day when it's shown, else the first day that can be picked in view
  const tabDay = inView(focus) ? focus : start <= first ? day0 : start;

  // Move keyboard focus with the arrow keys (not when the page opens or a month button is clicked)
  useEffect(() => {
    if (!byKey.current) return;
    byKey.current = false;
    root.current?.querySelector<HTMLButtonElement>(`[data-day="${toIsoDate(focus)}"]`)?.focus();
  }, [focus, start]);

  const move = (days: number, months = 0) => {
    const moved = new Date(focus.getFullYear(), focus.getMonth() + months, focus.getDate() + days);
    const d = isPast(moved) ? day0 : moved;
    byKey.current = true;
    setFocus(d);
    // Scroll the view so the day stays in it: forward puts its month last, back puts it first (never before this month)
    if (d >= end) setStart(monthStart(d, 1 - count));
    else if (d < start) setStart(monthStart(d) < first ? first : monthStart(d));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (!(e.target as HTMLElement).dataset.day) return;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
      ArrowUp: () => move(-7),
      ArrowDown: () => move(7),
      PageUp: () => move(0, -1),
      PageDown: () => move(0, 1),
    };
    const run = keys[e.key];
    if (run) {
      e.preventDefault();
      run();
    }
  };

  const title = (m: Date) => `${MONTHS[m.getMonth()]} ${m.getFullYear()}`;
  const range = count === 1 ? title(months[0]) : `${title(months[0])} to ${title(months[count - 1])}`;
  return (
    <div className={['hc-input', 'hc-3mp', error && 'hc-input--error'].filter(Boolean).join(' ')}>
      <p id={labelId} className={hideLabel ? 'hc-c13-sr' : 'hc-input__label'}>
        {label}
      </p>
      <div
        className="hc-3mp__box"
        role="group"
        aria-labelledby={labelId}
        aria-describedby={[helperId, errorId].filter(Boolean).join(' ') || undefined}
        ref={root}
        onKeyDown={onKeyDown}
      >
        <div className="hc-3mp__head">
          <button
            type="button"
            className="hc-date-picker__nav hc-date-picker__nav--prev"
            aria-label="Previous month"
            disabled={start <= first}
            onClick={() => setStart((s) => (monthStart(s, -1) < first ? first : monthStart(s, -1)))}
          />
          <span className="hc-3mp__range" aria-live="polite">
            <span className="hc-c13-sr">{range}</span>
          </span>
          <button type="button" className="hc-date-picker__nav hc-date-picker__nav--next" aria-label="Next month" onClick={() => setStart((s) => monthStart(s, 1))} />
        </div>
        <div className="hc-3mp__months">
          {months.map((m) => {
            const lead = m.getDay();
            const daysIn = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
            const title = `${MONTHS[m.getMonth()]} ${m.getFullYear()}`;
            return (
              <div key={title} className="hc-3mp__month">
                <span className="hc-date-picker__month hc-3mp__title">{title}</span>
                <div className="hc-date-picker__grid" role="grid" aria-label={title}>
                  {DAYS.map((d) => (
                    <span key={d} className="hc-date-picker__dow" role="columnheader" aria-hidden>
                      {d}
                    </span>
                  ))}
                  {Array.from({ length: lead }, (_, i) => (
                    <span key={`pad-${i}`} aria-hidden />
                  ))}
                  {Array.from({ length: daysIn }, (_, i) => {
                    const d = new Date(m.getFullYear(), m.getMonth(), i + 1);
                    return (
                      <button
                        key={i}
                        type="button"
                        role="gridcell"
                        data-day={toIsoDate(d)}
                        tabIndex={same(d, tabDay) ? 0 : -1}
                        aria-selected={same(d, chosen)}
                        aria-label={formatIsoDate(toIsoDate(d))}
                        disabled={isPast(d)}
                        className={['hc-date-picker__day', same(d, chosen) && 'is-chosen', same(d, today) && 'is-today'].filter(Boolean).join(' ')}
                        onClick={() => {
                          setFocus(d);
                          onValueChange(toIsoDate(d));
                        }}
                      >
                        {i + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {helper && (
        <p id={helperId} className="hc-input__helper">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className="hc-input__error">
          {error}
        </p>
      )}
    </div>
  );
}
