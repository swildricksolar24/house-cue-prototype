import { useState } from 'react';
import { FormDialog } from '../../shells/EditDialog';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAYS = DAYS.slice(0, 5);
const WEEKEND = DAYS.slice(5);
const PRESETS: { label: string; days: string[] }[] = [
  { label: 'Weekdays', days: WEEKDAYS },
  { label: 'Weekends', days: WEEKEND },
  { label: 'Every day', days: DAYS },
];

/** 6 AM … 10 PM, on the hour */
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6);
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`;
const HOUR_OPTIONS = HOURS.map(hourLabel);
const toHour = (label: string) => HOURS[HOUR_OPTIONS.indexOf(label)];

/** "Weekdays", "Weekends", "Every day" or "Tue, Thu" */
function daysLabel(days: string[]) {
  const sorted = DAYS.filter((d) => days.includes(d));
  const same = (set: string[]) => sorted.length === set.length && set.every((d) => sorted.includes(d));
  if (same(DAYS)) return 'Every day';
  if (same(WEEKDAYS)) return 'Weekdays';
  if (same(WEEKEND)) return 'Weekends';
  return sorted.join(', ');
}

/** "7–9 AM" or "11 AM–1 PM" */
function timeLabel(from: number, to: number) {
  const [f, t] = [hourLabel(from), hourLabel(to)];
  const fm = f.split(' ')[1];
  const tm = t.split(' ')[1];
  return fm === tm ? `${f.split(' ')[0]}–${t}` : `${f}–${t}`;
}

/**
 * Review change: "+ Add a time" on Access time and entry notice (C85) asks which days and times to add: day toggles
 * (Mon–Sun, or Weekdays / Weekends / Every day) and From / To, then adds e.g. "Weekdays 7–9 AM" or "Tue, Thu 5–8 PM".
 * The shared FormDialog: a centred dialog on web, a bottom sheet on the phone.
 */
export function AddAccessTimeDialog({ onAdd, onCancel }: { onAdd: (window: string) => void; onCancel: () => void }) {
  const [days, setDays] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const toggle = (d: string) => {
    setError(null);
    setDays((s) => (s.includes(d) ? s.filter((x) => x !== d) : [...s, d]));
  };
  const pick = (set: string[]) => {
    setError(null);
    setDays(set);
  };

  return (
    <FormDialog
      title="Add an access time"
      description="When can a pro visit? Pick the days and a time range."
      countsAsEdit={false}
      submitLabel="Add"
      fields={[
        { key: 'from', label: 'From', field: { kind: 'select', options: HOUR_OPTIONS } },
        {
          key: 'to',
          label: 'To',
          field: { kind: 'select', options: HOUR_OPTIONS },
        },
      ]}
      values={{ from: '9 AM', to: '12 PM' }}
      beforeSave={() => {
        if (!days.length) {
          setError('Choose at least one day.');
          return false;
        }
        return true;
      }}
      onSave={(v) => {
        const from = toHour(v.from);
        const to = toHour(v.to);
        if (!(to > from)) {
          setError('The end time must be after the start time.');
          return;
        }
        onAdd(`${daysLabel(days)} ${timeLabel(from, to)}`);
      }}
      onCancel={onCancel}
    >
      <div className="hc-c85-days">
        <p className="hc-medium-semibold" id="hc-c85-days-label">
          Days
        </p>
        <div className="hc-c85-days__presets">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="hc-c85-day hc-c85-day--preset" onClick={() => pick(p.days)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="hc-c85-days__list" role="group" aria-labelledby="hc-c85-days-label">
          {DAYS.map((d) => (
            <button key={d} type="button" className="hc-c85-day" aria-pressed={days.includes(d)} onClick={() => toggle(d)}>
              {d}
            </button>
          ))}
        </div>
        {error && (
          <p className="hc-small hc-c85-days__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </FormDialog>
  );
}
