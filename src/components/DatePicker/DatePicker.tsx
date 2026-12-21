import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../Icon/Icon';
import { RequiredMark } from '../Input/Input';
import '../Input/Input.css';
import './DatePicker.css';

export type DatePickerProps = {
  label: ReactNode;
  hideLabel?: boolean;
  /** Review change: must be filled: a red asterisk after the label (Input's RequiredMark) and aria-required */
  required?: boolean;
  /** The chosen day as YYYY-MM-DD, or '' for none */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Shown (muted) while no day is chosen */
  placeholder?: string;
  helper?: ReactNode;
  /** Error text; switches to the Error state */
  error?: ReactNode;
  disabled?: boolean;
  /** "Today" for the calendar's marker and the month it opens on (default: the real today) */
  today?: Date;
  /** Review change: the month the calendar opens on while no day is chosen (default: today's) */
  openTo?: Date;
  /** Review change: a year dropdown in the calendar's head, from the first year to the last (e.g. an install date years back) */
  years?: [number, number];
  /** Review change: open the calendar as soon as the field shows (a row tapped to edit) */
  defaultOpen?: boolean;
  /** Review change: called when the calendar closes (a day picked, Esc or a click outside) */
  onClose?: () => void;
  /** Review change: the calendar opens in the page's flow, under the field, pushing what follows down (in a pop-up, so
   *  the pop-up grows to fit it instead of the calendar being cut off), and scrolls into view */
  inline?: boolean;
  className?: string;
};

/** Month names, January first; MONTHS_SHORT is Jan, Feb … */
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Date → "2026-12-01" */
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** "2026-12-01" → a local Date (or null) */
export const fromIsoDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};
/** "2026-12-01" → "Dec 1, 2026" */
export const formatIsoDate = (iso: string) => {
  const d = fromIsoDate(iso);
  return d ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
};
/** "Dec 1, 2026" (or "December 1, 2026") → "2026-12-01"; '' if it isn't a date */
export const parseDisplayDate = (text: string) => {
  const d = new Date(text);
  return Number.isNaN(d.getTime()) || !/\d{4}/.test(text) ? '' : toIsoDate(d);
};

/**
 * HC/Date Picker (review change, no Figma frame yet) — the HC/Input field as a button showing the chosen day ("Dec 1,
 * 2026") with a calendar icon; it opens a month calendar under it: ‹ › for the month, today ringed, the chosen day
 * filled. Arrow keys move a day (↑↓ a week), Page Up / Down a month, Enter or Space picks, Esc or a click outside closes.
 */
export function DatePicker({ label, hideLabel = false, required = false, value = '', onValueChange, placeholder = 'Choose a date', helper, error, disabled, today = new Date(), openTo, years, defaultOpen = false, onClose, inline = false, className }: DatePickerProps) {
  const id = useId();
  const fieldId = `hc-date-${id}`;
  const helperId = helper ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const chosen = fromIsoDate(value);
  const [open, setOpen] = useState(defaultOpen);
  const [focus, setFocus] = useState<Date>(chosen ?? openTo ?? today);
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  // Inline: bring the whole calendar into view when it opens
  useEffect(() => {
    if (!inline || !open) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    pop.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [inline, open]);

  // Close on a click outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        setOpen(false);
        onClose?.();
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open, onClose]);
  // Keep keyboard focus on the focused day while open
  useEffect(() => {
    if (open) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${toIsoDate(focus)}"]`)?.focus();
  }, [open, focus]);

  const openCalendar = () => {
    setFocus(chosen ?? openTo ?? today);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
    onClose?.();
  };
  const pick = (d: Date) => {
    onValueChange?.(toIsoDate(d));
    close();
  };
  const move = (days: number, months = 0) => {
    const d = new Date(focus.getFullYear(), focus.getMonth() + months, focus.getDate() + days);
    setFocus(d);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(-1),
      ArrowRight: () => move(1),
      ArrowUp: () => move(-7),
      ArrowDown: () => move(7),
      PageUp: () => move(0, -1),
      PageDown: () => move(0, 1),
      Escape: close,
    };
    const run = keys[e.key];
    if (run) {
      e.preventDefault();
      // Esc closes the calendar only, not a dialog it sits in
      e.stopPropagation();
      run();
    }
  };

  const year = focus.getFullYear();
  const month = focus.getMonth();
  const first = new Date(year, month, 1).getDay();
  const daysIn = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: daysIn }, (_, i) => new Date(year, month, i + 1))];
  const same = (a: Date | null, b: Date | null) => !!a && !!b && toIsoDate(a) === toIsoDate(b);

  const classes = ['hc-input', 'hc-date-picker', inline && 'hc-date-picker--inline', error && 'hc-input--error', disabled && 'hc-input--disabled', className].filter(Boolean).join(' ');
  return (
    <div className={classes} ref={root}>
      <label htmlFor={fieldId} className={hideLabel ? 'hc-input__label hc-input__label--hidden' : 'hc-input__label'}>
        {label}
        {required && <RequiredMark />}
      </label>
      <button
        ref={trigger}
        id={fieldId}
        type="button"
        className="hc-input__field hc-date-picker__field"
        aria-haspopup="dialog"
        aria-required={required || undefined}
        aria-expanded={open}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helperId, errorId].filter(Boolean).join(' ') || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openCalendar())}
      >
        <span className={chosen ? 'hc-date-picker__value' : 'hc-date-picker__value hc-date-picker__value--placeholder'}>{chosen ? formatIsoDate(value) : placeholder}</span>
        <Icon name="calendar" size={20} className="hc-input__icon" />
      </button>
      {open && (
        <div ref={pop} className="hc-date-picker__popover" role="dialog" aria-label="Choose a date" onKeyDown={onKeyDown}>
          <div className="hc-date-picker__head">
            <button type="button" className="hc-date-picker__nav hc-date-picker__nav--prev" aria-label="Previous month" onClick={() => move(0, -1)} />
            {years ? (
              <span className="hc-date-picker__month" aria-live="polite">
                {MONTHS[month]}{' '}
                <select
                  className="hc-date-picker__year"
                  aria-label="Year"
                  value={year}
                  onChange={(e) => setFocus(new Date(Number(e.target.value), month, 1))}
                >
                  {Array.from({ length: years[1] - years[0] + 1 }, (_, i) => years[1] - i).map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </span>
            ) : (
              <span className="hc-date-picker__month" aria-live="polite">
                {MONTHS[month]} {year}
              </span>
            )}
            <button type="button" className="hc-date-picker__nav hc-date-picker__nav--next" aria-label="Next month" onClick={() => move(0, 1)} />
          </div>
          <div className="hc-date-picker__grid" role="grid" ref={grid}>
            {DAYS.map((d) => (
              <span key={d} className="hc-date-picker__dow" role="columnheader" aria-hidden>
                {d}
              </span>
            ))}
            {cells.map((d, i) =>
              d ? (
                <button
                  key={i}
                  type="button"
                  role="gridcell"
                  data-day={toIsoDate(d)}
                  tabIndex={same(d, focus) ? 0 : -1}
                  aria-selected={same(d, chosen)}
                  aria-label={formatIsoDate(toIsoDate(d))}
                  className={['hc-date-picker__day', same(d, chosen) && 'is-chosen', same(d, today) && 'is-today'].filter(Boolean).join(' ')}
                  onClick={() => pick(d)}
                >
                  {d.getDate()}
                </button>
              ) : (
                <span key={i} aria-hidden />
              ),
            )}
          </div>
          <div className="hc-date-picker__foot">
            <button type="button" className="hc-date-picker__link hc-focus-ring" onClick={() => pick(today)}>
              Today
            </button>
            {chosen && (
              <button
                type="button"
                className="hc-date-picker__link hc-focus-ring"
                onClick={() => {
                  onValueChange?.('');
                  close();
                }}
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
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

/**
 * Review change: any date kept as text, read into "2026-12-01": "Nov 4, 2026", "11/04/2026", "2026-11-04", and the
 * month or year typed into older free-text fields ("Mar 2019" is Mar 1, "2019" is Jan 1); '' when it isn't a date
 */
export function textToIsoDate(text: string) {
  const t = text.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const iso = (y: number, m: number, d: number) => (m >= 0 && m < 12 && d >= 1 && d <= 31 ? `${y}-${pad(m + 1)}-${pad(d)}` : '');
  const month = (name: string) => MONTHS_SHORT.findIndex((m) => m.toLowerCase() === name.slice(0, 3).toLowerCase());
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) return iso(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
  m = /^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t);
  if (m) return iso(Number(m[3]), month(m[1]), Number(m[2]));
  m = /^([A-Za-z]{3,})\.?,?\s+(\d{4})$/.exec(t);
  if (m) return iso(Number(m[2]), month(m[1]), 1);
  m = /^(\d{4})$/.exec(t);
  return m ? iso(Number(m[1]), 0, 1) : '';
}

/** "2026-11-04" → "11/04/2026" */
export const formatNumericDate = (isoDate: string) => {
  const d = fromIsoDate(isoDate);
  return d ? `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}` : '';
};

export type TextDatePickerProps = Omit<DatePickerProps, 'value' | 'onValueChange'> & {
  /** The date as the screen keeps it (see textToIsoDate) */
  value: string;
  /** The chosen date as text: "Nov 4, 2026" (format 'short') or "11/04/2026" ('numeric') */
  onValueChange: (text: string) => void;
  format?: 'short' | 'numeric';
};

/**
 * Review change: every date in the prototype is chosen on a calendar, never typed. TextDatePicker is HC/Date Picker
 * for a screen that keeps its date as text ("Nov 4, 2026" or "11/04/2026"), so a text box becomes a date picker without
 * changing what the screen saves.
 */
export function TextDatePicker({ value, onValueChange, format = 'short', ...rest }: TextDatePickerProps) {
  return (
    <DatePicker
      {...rest}
      value={textToIsoDate(value)}
      onValueChange={(v) => onValueChange(v ? (format === 'numeric' ? formatNumericDate(v) : formatIsoDate(v)) : '')}
    />
  );
}
