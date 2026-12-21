import { useEffect, useRef, type ReactNode } from 'react';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Switch } from '../../../components/Switch/Switch';
import { addRepeat, dayLabel, endsLabel, monthDayLabel, monthWeekdayLabel, repeatLong, TODAY, WEEKDAYS_SHORT, type Repeat, type RepeatUnit } from './_tasks';
import './_repeat-picker.css';

/**
 * Review change: how a task repeats, in Add Task and Change Schedule (was a Repeats drop-down with presets, then Every and
 * Unit for Custom, then Count the Next One From). A Repeats switch; when on:
 * - **Based On** the due date (a fixed schedule) or the completed date (counted from when it's done)
 * - **Every** (on the due date) or **After** (on the completed date) a number and Day / Week / Month / Year
 * - on the due date only: for a weekly repeat **On** which weekdays (any number; the due date's by default); for a
 *   monthly one **On the** same date ("18th") or the same weekday of the month ("3rd Friday", "last Friday")
 * - **Ends**: Never, On a Date (none after it) or After a number of times (done or skipped)
 * A line under them says it in words and, with a due date, when the next one is due. Kept in the form as one value
 * (JSON; readRepeat / repeatValue).
 */
type Ends = 'never' | 'date' | 'times';
type Draft = { on: boolean; from: Repeat['from']; every: string; unit: RepeatUnit; days: number[]; monthBy: 'date' | 'weekday'; ends: Ends; until: string; times: string };

const EMPTY: Draft = { on: false, from: 'done', every: '1', unit: 'month', days: [], monthBy: 'date', ends: 'never', until: '', times: '6' };
const UNITS: { id: RepeatUnit; one: string; many: string }[] = [
  { id: 'day', one: 'Day', many: 'Days' },
  { id: 'week', one: 'Week', many: 'Weeks' },
  { id: 'month', one: 'Month', many: 'Months' },
  { id: 'year', one: 'Year', many: 'Years' },
];
const FROM: { id: Repeat['from']; label: string }[] = [
  { id: 'fixed', label: 'Due Date' },
  { id: 'done', label: 'Completed Date' },
];
const ENDS: { id: Ends; label: string }[] = [
  { id: 'never', label: 'Never' },
  { id: 'date', label: 'On a Date' },
  { id: 'times', label: 'After' },
];
const DAY_LETTERS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const weekdayOf = (day: string) => new Date(`${day}T12:00`).getDay();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const parse = (v: string): Draft => {
  try {
    return { ...EMPTY, ...JSON.parse(v) };
  } catch {
    return EMPTY;
  }
};
const count = (n: string, max = 365) => Math.min(max, Math.max(1, Math.round(Number(n)) || 1));

/** The form value for a task's repeat (none: the switch off) */
export const repeatValue = (r: Repeat | null): string =>
  JSON.stringify(
    r
      ? {
          on: true,
          from: r.from,
          every: String(r.every),
          unit: r.unit,
          days: r.days ?? [],
          monthBy: r.monthBy ?? 'date',
          ends: r.until ? 'date' : r.times ? 'times' : 'never',
          until: r.until ?? '',
          times: String(r.times ?? 6),
        }
      : EMPTY,
  );

/** The repeat the form value stands for (null: once) */
/** Review change (simpler Add Task): the same settings with Repeats turned on (opening Repeats from the task's details) */
export const repeatTurnedOn = (v: string): string => JSON.stringify({ ...parse(v), on: true });

export const readRepeat = (v: string): Repeat | null => {
  const d = parse(v);
  if (!d.on) return null;
  const fixed = d.from === 'fixed';
  return {
    every: count(d.every),
    unit: d.unit,
    from: d.from,
    ...(fixed && d.unit === 'week' && d.days.length ? { days: [...d.days].sort((a, b) => a - b) } : {}),
    ...(fixed && d.unit === 'month' && d.monthBy === 'weekday' ? { monthBy: 'weekday' as const } : {}),
    ...(d.ends === 'date' && d.until ? { until: d.until } : {}),
    ...(d.ends === 'times' ? { times: count(d.times, 999), since: TODAY } : {}),
  };
};

/** A row of buttons, one picked (radio) or any number (`multi`); each may have an icon (shared with Add Task's Type) */
export function Segments<T extends string | number>({
  label,
  options,
  isOn,
  onPick,
  multi = false,
  className,
}: {
  label: string;
  options: { id: T; label: string; title?: string; icon?: IconName; lead?: ReactNode }[];
  isOn: (id: T) => boolean;
  onPick: (id: T) => void;
  multi?: boolean;
  className?: string;
}) {
  return (
    <div className={['hc-repeat__segments', className].filter(Boolean).join(' ')} role={multi ? 'group' : 'radiogroup'} aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={isOn(o.id) ? 'is-on' : undefined}
          title={o.title}
          aria-label={o.title}
          {...(multi ? { 'aria-pressed': isOn(o.id) } : { role: 'radio', 'aria-checked': isOn(o.id) })}
          onClick={() => onPick(o.id)}
        >
          {o.lead}
          {o.icon && <Icon name={o.icon} size={20} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RepeatPicker({ value, onChange, due, fromHelp, noSwitch }: { value: string; onChange: (v: string) => void; due?: string; fromHelp?: string; noSwitch?: boolean }) {
  const d = parse(value);
  const set = (patch: Partial<Draft>) => onChange(JSON.stringify({ ...d, ...patch }));
  // Review change: turning Repeats on scrolls the form so its settings come into view (not when it opens already on)
  const box = useRef<HTMLFieldSetElement>(null);
  const justOn = useRef(false);
  useEffect(() => {
    if (!d.on || !justOn.current) return;
    justOn.current = false;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.current?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }, [d.on]);
  const n = count(d.every);
  const start = due || TODAY;
  const fixed = d.from === 'fixed';
  const pickUnit = (unit: RepeatUnit) => set({ unit, days: unit === 'week' && !d.days.length ? [weekdayOf(start)] : d.days });
  const toggleDay = (x: number) => set({ days: d.days.includes(x) ? d.days.filter((y) => y !== x) : [...d.days, x] });
  const repeat = readRepeat(value);
  const next = repeat && due ? addRepeat(due, repeat) : null;
  const nextDay = (day: string) => `${WEEKDAYS_SHORT[weekdayOf(day)]}, ${dayLabel(day)}`;
  const unitWord = (n === 1 ? UNITS.find((u) => u.id === d.unit)!.one : UNITS.find((u) => u.id === d.unit)!.many).toLowerCase();
  const endsWords = repeat ? endsLabel(repeat) : '';
  const summary = !repeat
    ? ''
    : fixed
      ? `${repeatLong({ ...repeat, until: undefined, times: undefined }, start)}, counted from the due date${endsWords ? `, ${endsWords}` : ''}.${next && due ? ` After ${nextDay(due)}, the next is due ${nextDay(next)}.` : ''}`
      : `${n === 1 ? `A ${unitWord}` : `${n} ${unitWord}`} after it’s done${endsWords ? `, ${endsWords}` : ''}.${next && due ? ` If it’s done ${nextDay(due)}, the next is due ${nextDay(next)}.` : ''}`;

  return (
    <fieldset className="hc-repeat" ref={box}>
      <legend className="hc-visually-hidden">Repeats</legend>
      {noSwitch ? (
        <span className="hc-input__label">Repeats</span>
      ) : (
      <div className="hc-repeat__box hc-repeat__box--switch">
        <Switch label="Repeats" switchPosition="end" checked={d.on} onCheckedChange={(on) => ((justOn.current = on), set({ on, days: on && d.unit === 'week' && !d.days.length ? [weekdayOf(start)] : d.days }))} />
      </div>
      )}
      {d.on && (
        <>
          {/* Review change (design pass): what it comes to first, in words, then the settings under it */}
          <p className="hc-small hc-repeat__summary" aria-live="polite">
            {summary}
          </p>
          <div className="hc-repeat__box">
            <span className="hc-input__label">Based On</span>
            <Segments label="Based on" options={FROM} isOn={(x) => d.from === x} onPick={(from) => set({ from })} className="hc-repeat__segments--fill" />
            {fromHelp && <p className="hc-small hc-muted hc-repeat__help">{fromHelp}</p>}
          </div>
          <div className="hc-repeat__box">
            {/* Review change: After on the completed date (the next one comes that long after it's done) */}
            <span className="hc-input__label">{fixed ? 'Every' : 'After'}</span>
            <div className="hc-repeat__every">
              <div className="hc-repeat__count">
                <Input label="How many" hideLabel type="number" min={1} max={365} value={d.every} onValueChange={(every) => set({ every })} />
              </div>
              <Segments
                label="Unit"
                options={UNITS.map((u) => ({ id: u.id, label: n === 1 ? u.one : u.many }))}
                isOn={(x) => d.unit === x}
                onPick={pickUnit}
                className="hc-repeat__segments--fill"
              />
            </div>
          </div>
          {fixed && d.unit === 'week' && (
            <div className="hc-repeat__box">
              <span className="hc-input__label">On</span>
              <Segments
                label="On these days"
                multi
                options={DAY_LETTERS.map((l, i) => ({ id: i, label: l, title: WEEKDAYS_SHORT[i] }))}
                isOn={(x) => d.days.includes(x)}
                onPick={toggleDay}
                className="hc-repeat__segments--fill hc-repeat__segments--days"
              />
            </div>
          )}
          {fixed && d.unit === 'month' && (
            <div className="hc-repeat__box">
              <span className="hc-input__label">On the</span>
              <Segments
                label="On the"
                options={[
                  { id: 'date' as const, label: monthDayLabel(start) },
                  { id: 'weekday' as const, label: cap(monthWeekdayLabel(start)) },
                ]}
                isOn={(x) => d.monthBy === x}
                onPick={(monthBy) => set({ monthBy })}
                className="hc-repeat__segments--fill"
              />
              {!due && <p className="hc-small hc-muted hc-repeat__help">From today’s date until you pick a due date.</p>}
            </div>
          )}
          <div className="hc-repeat__box">
            <span className="hc-input__label">Ends</span>
            <Segments label="Ends" options={ENDS} isOn={(x) => d.ends === x} onPick={(ends) => set({ ends })} className="hc-repeat__segments--fill" />
            {d.ends === 'date' && <DatePicker label="End date" hideLabel value={d.until} onValueChange={(until) => set({ until })} placeholder="Choose the last day" />}
            {d.ends === 'times' && (
              <div className="hc-repeat__times">
                <div className="hc-repeat__count">
                  <Input label="How many times" hideLabel type="number" min={1} max={999} value={d.times} onValueChange={(times) => set({ times })} />
                </div>
                <span className="hc-small">{count(d.times, 999) === 1 ? 'time' : 'times'} (done or skipped)</span>
              </div>
            )}
          </div>
        </>
      )}
    </fieldset>
  );
}
