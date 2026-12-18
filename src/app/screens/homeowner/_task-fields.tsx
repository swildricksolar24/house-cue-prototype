import { useId, useState } from 'react';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DatePicker } from '../../../components/DatePicker/DatePicker';
import { Input } from '../../../components/Input/Input';
import { Segments } from './_repeat-picker';
import { addDays, dayLabel, REMIND_OPTIONS, TODAY, WEEKDAYS_SHORT, type TaskPriority } from './_tasks';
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

const TYPES = [
  { id: 'Task', label: 'Task', icon: 'tasks' as const, help: 'Something to do: upkeep, a fix, a job around the home.' },
  { id: 'Reminder', label: 'Reminder', icon: 'notification' as const, help: 'A date to remember: a renewal, a deadline, a warranty ending.' },
  { id: 'Follow-up', label: 'Follow-up', icon: 'chat' as const, help: 'Checking back on a project with a pro.' },
];
export function TypeButtons({ value, onChange, explain }: { value: string; onChange: (v: string) => void; explain: boolean }) {
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Type</span>
      <Segments label="Type" options={TYPES} isOn={(x) => value === x} onPick={onChange} className="hc-repeat__segments--fill hc-task-type" />
      {explain && <p className="hc-small hc-muted">{TYPES.find((t) => t.id === value)?.help}</p>}
    </div>
  );
}

const PRIORITY_OPTIONS = (['High', 'Normal', 'Low'] as TaskPriority[]).map((p) => ({ id: p, label: p, lead: <PriorityMark priority={p} decorative /> }));
export function PriorityButtons({ value, onChange, help, compact }: { value: string; onChange: (v: TaskPriority) => void; help?: string; compact?: boolean }) {
  const buttons = (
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

export function DueChips({ value, onChange, helper }: { value: string; onChange: (v: string) => void; helper?: string }) {
  const quick = quickDays();
  const matched = quick.find((q) => q.day === value);
  const [picking, setPicking] = useState(!!value && !matched);
  const pick = (day: string) => {
    setPicking(false);
    onChange(day);
  };
  const on = (id: string) => (id === 'pick' ? picking : id === 'someday' ? !picking && !value : !picking && matched?.id === id);
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">Due</span>
      <ChipGroup role="radiogroup" aria-label="Due" className="hc-task-chips">
        {quick.map((q) => (
          <Chip key={q.id} size="small" role="radio" aria-checked={on(q.id)} selected={on(q.id)} title={longDay(q.day)} onClick={() => pick(q.day)}>
            {q.label}
          </Chip>
        ))}
        <Chip size="small" role="radio" aria-checked={on('someday')} selected={on('someday')} title="No date: it waits at the end of your list" onClick={() => pick('')}>
          Someday
        </Chip>
        <Chip size="small" role="radio" aria-checked={on('pick')} selected={on('pick')} onClick={() => setPicking(true)}>
          Pick a Date…
        </Chip>
      </ChipGroup>
      {picking && <DatePicker label="Due date" hideLabel value={value} onValueChange={onChange} defaultOpen={!value} today={new Date(`${TODAY}T12:00`)} />}
      <p className="hc-small hc-muted">{value ? `Due ${longDay(value)}` : 'No due date (Someday).'}</p>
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
