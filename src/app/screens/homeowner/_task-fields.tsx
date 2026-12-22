import { useId, useState } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Segments } from './_repeat-picker';
import { addDays, ALERT_OPTIONS, dayLabel, REMIND_OPTIONS, TODAY, WEEKDAYS_SHORT, type TaskPriority } from './_tasks';
import './_task-fields.css';

/**
 * Review change: Add Task's own fields (and Change Schedule's date and reminder), for FormDialog's custom field kind:
 * - TitleField: the task as a large headline field at the top ("What needs doing?")
 * - TypeButtons: Task, Reminder or Follow-up as three buttons with their icons (was a drop-down); with Explainer mode on,
 *   a line about the one picked
 * - DueChips: quick picks, Today, This Weekend, Next Week, Next Month, Someday (no date), or Pick a Date… (the calendar);
 *   the day picked shows under them
 * - RemindChips: None, On the day, 1 day before, 3 days before, 1 week before
 * - NotesField: a few lines for notes
 * - PriorityButtons: High, Normal or Low, each with its coloured dot; compact for the task page's Schedule card
 * - PriorityMark: the dot, red for High, blue for Normal, dark grey for Low, on every task
 */

export function TitleField({ value, onChange, error }: { value: string; onChange: (v: string) => void; error?: string }) {
  const id = useId();
  return (
    <div className="hc-task-title">
      <label htmlFor={id} className="hc-visually-hidden">
        What needs doing
      </label>
      <input
        id={id}
        className="hc-task-title__input"
        placeholder="What needs doing?"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        autoComplete="off"
      />
      {error && (
        <p id={`${id}-error`} className="hc-small hc-task-title__error">
          Say what needs doing.
        </p>
      )}
    </div>
  );
}

export const TYPES = [
  { id: 'Task', label: 'Task', icon: 'tasks' as const, help: 'Something to do: upkeep, a fix, a job around the home.' },
  { id: 'Reminder', label: 'Reminder', icon: 'notification' as const, help: 'A date to remember: a renewal, a deadline, a warranty ending.' },
  { id: 'Follow-up', label: 'Follow-up', icon: 'chat' as const, help: 'Checking back on a project with a pro.' },
];
/** Review change (simpler Add Task): `chips`: small chips like Due's, each with its icon (was a row of large buttons) */
export function TypeButtons({ value, onChange, explain, chips }: { value: string; onChange: (v: string) => void; explain: boolean; chips?: boolean }) {
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Type</span>
      {chips ? (
        <ChipGroup role="radiogroup" aria-label="Type" className="hc-task-chips">
          {TYPES.map((t) => (
            <Chip key={t.id} size="small" role="radio" aria-checked={value === t.id} selected={value === t.id} className="hc-task-chip-lead" onClick={() => onChange(t.id)}>
              <Icon name={t.icon} size={16} />
              {t.label}
            </Chip>
          ))}
        </ChipGroup>
      ) : (
        <Segments label="Type" options={TYPES} isOn={(x) => value === x} onPick={onChange} className="hc-repeat__segments--fill hc-task-type" />
      )}
      {explain && <p className="hc-small hc-muted">{TYPES.find((t) => t.id === value)?.help}</p>}
    </div>
  );
}

const PRIORITY_OPTIONS = (['High', 'Normal', 'Low'] as TaskPriority[]).map((p) => ({ id: p, label: p, lead: <PriorityMark priority={p} decorative /> }));
/** Review change (simpler Add Task): `chips`: small chips like Due's, each with its dot */
export function PriorityButtons({ value, onChange, help, compact, chips }: { value: string; onChange: (v: TaskPriority) => void; help?: string; compact?: boolean; chips?: boolean }) {
  const buttons = chips ? (
    <ChipGroup role="radiogroup" aria-label="Priority" className="hc-task-chips">
      {PRIORITY_OPTIONS.map((p) => (
        <Chip key={p.id} size="small" role="radio" aria-checked={value === p.id} selected={value === p.id} className="hc-task-chip-lead" onClick={() => onChange(p.id)}>
          {p.lead}
          {p.label}
        </Chip>
      ))}
    </ChipGroup>
  ) : (
    <Segments
      label="Priority"
      options={PRIORITY_OPTIONS}
      isOn={(x) => value === x}
      onPick={onChange}
      className={compact ? 'hc-task-priority hc-task-priority--compact' : 'hc-repeat__segments--fill hc-task-priority'}
    />
  );
  if (compact) return buttons;
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Priority</span>
      {buttons}
      {help && <p className="hc-small hc-muted">{help}</p>}
    </div>
  );
}

/** Review change (priority as colour): every task's priority as a dot, red for High, blue for Normal, dark grey for Low,
 *  named on hover and for screen readers (decorative next to its word, e.g. in the buttons) */
export function PriorityMark({ priority, decorative, large }: { priority: TaskPriority; decorative?: boolean; large?: boolean }) {
  const label = `${priority} priority`;
  const cls = ['hc-priority-dot', `hc-priority-dot--${priority.toLowerCase()}`, large && 'hc-priority-dot--large'].filter(Boolean).join(' ');
  return decorative ? <span className={cls} aria-hidden /> : <span className={cls} title={label} aria-label={label} role="img" />;
}

/** The quick picks' days from today: this weekend (Saturday, or today at the weekend), next Monday, a month on */
function quickDays() {
  const wd = new Date(`${TODAY}T12:00`).getDay();
  return [
    { id: 'today', label: 'Today', day: TODAY },
    { id: 'weekend', label: 'This Weekend', day: wd === 6 || wd === 0 ? TODAY : addDays(TODAY, 6 - wd) },
    { id: 'week', label: 'Next Week', day: addDays(TODAY, ((8 - wd) % 7) || 7) },
    { id: 'month', label: 'Next Month', day: (() => {
      const d = new Date(`${TODAY}T12:00`);
      d.setMonth(d.getMonth() + 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    })() },
  ];
}
const longDay = (day: string) => `${WEEKDAYS_SHORT[new Date(`${day}T12:00`).getDay()]}, ${dayLabel(day, true)}`;

/** Review change (simpler Add Task): `short`: Today, This Weekend, Next Week and Pick a Date… only (Next Month is in the
 *  calendar); no date is Someday, and tapping the chosen one again clears it; the line under it shows only once there's a date */
export function DueChips({ value, onChange, helper, short, label = 'Due' }: { value: string; onChange: (v: string) => void; helper?: string; short?: boolean; /** Review change: "Needed By" on Edit Project */ label?: string }) {
  const word = label.charAt(0) + label.slice(1).toLowerCase();
  const quick = short ? quickDays().filter((q) => q.id !== 'month') : quickDays();
  const matched = quick.find((q) => q.day === value);
  const [picking, setPicking] = useState(!!value && !matched);
  // Review change: each tap on Pick a Date… opens the calendar (a task opened with its own date shows the date, closed)
  const [asked, setAsked] = useState(0);
  const pick = (day: string) => {
    setPicking(false);
    onChange(day);
  };
  const on = (id: string) => (id === 'pick' ? picking : id === 'someday' ? !picking && !value : !picking && matched?.id === id);
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">{label}</span>
      <ChipGroup role="radiogroup" aria-label={label} className="hc-task-chips">
        {quick.map((q) => (
          <Chip key={q.id} size="small" role="radio" aria-checked={on(q.id)} selected={on(q.id)} title={longDay(q.day)} onClick={() => pick(short && on(q.id) ? '' : q.day)}>
            {q.label}
          </Chip>
        ))}
        {!short && (
          <Chip size="small" role="radio" aria-checked={on('someday')} selected={on('someday')} title="No date: it waits at the end of your list" onClick={() => pick('')}>
            Someday
          </Chip>
        )}
        <Chip size="small" role="radio" aria-checked={on('pick')} selected={on('pick')} onClick={() => (setPicking(true), setAsked((n) => n + 1))}>
          Pick a Date…
        </Chip>
      </ChipGroup>
      {picking && <DatePicker key={asked} label={`${label} date`} hideLabel inline value={value} onValueChange={onChange} defaultOpen={asked > 0 || !value} today={new Date(`${TODAY}T12:00`)} />}
      {(value || !short) && <p className="hc-small hc-muted">{value ? `${word} ${longDay(value)}` : 'No due date (Someday).'}</p>}
      {helper && <p className="hc-small hc-muted">{helper}</p>}
    </div>
  );
}

export function RemindChips({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Remind Me</span>
      <ChipGroup role="radiogroup" aria-label="Remind me" className="hc-task-chips">
        {REMIND_OPTIONS.map((o) => (
          <Chip key={o.label} size="small" role="radio" aria-checked={value === o.label} selected={value === o.label} onClick={() => onChange(o.label)}>
            {o.label}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );
}

export function NotesField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Input label="Notes" type="multiline" rows={3} placeholder="Anything to remember: sizes, part numbers, who to call" value={value} onValueChange={onChange} />;
}

/** Review change: one of a few words, as small chips (a follow-up's Waiting On, a reminder's About); tap again to clear */
export function ChoiceChips({ label, options, value, onChange, helper }: { label: string; options: readonly string[]; value: string; onChange: (v: string) => void; helper?: string }) {
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">{label}</span>
      <ChipGroup role="radiogroup" aria-label={label} className="hc-task-chips">
        {options.map((o) => (
          <Chip key={o} size="small" role="radio" aria-checked={value === o} selected={value === o} onClick={() => onChange(value === o ? '' : o)}>
            {o}
          </Chip>
        ))}
      </ChipGroup>
      {helper && <p className="hc-small hc-muted">{helper}</p>}
    </div>
  );
}

/** Review change: a reminder's alerts, several at once (value: days before, comma separated, e.g. "30,7") */
export const readAlerts = (v: string | undefined) =>
  (v ?? '')
    .split(',')
    .filter((x) => x !== '')
    .map(Number)
    .filter((n) => !Number.isNaN(n));
export function AlertChips({ value, onChange, hasDate }: { value: string; onChange: (v: string) => void; hasDate: boolean }) {
  const on = readAlerts(value);
  const toggle = (d: number) => onChange((on.includes(d) ? on.filter((x) => x !== d) : [...on, d]).sort((a, b) => b - a).join(','));
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Alerts</span>
      <ChipGroup role="group" aria-label="Alerts" className="hc-task-chips">
        {ALERT_OPTIONS.map((o) => (
          <Chip key={o.days} size="small" aria-pressed={on.includes(o.days)} selected={on.includes(o.days)} onClick={() => toggle(o.days)}>
            {o.label}
          </Chip>
        ))}
      </ChipGroup>
      <p className="hc-small hc-muted">{hasDate ? 'Pick as many as you like.' : 'Pick its date above; each alert comes that long before.'}</p>
    </div>
  );
}
