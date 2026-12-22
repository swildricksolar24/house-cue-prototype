import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { openList } from './_form-details';
import { repeatValue } from './_repeat-picker';
import { addDays, dayLabel, linkKey, repeatLabel, shownDue, TODAY, useTasks, WEEKDAYS_SHORT, type Repeat, type Task, type TaskLink } from './_tasks';
import './_task-smart.css';

/**
 * Review change (Add Task, docs/tasks-and-projects.md): the form reads what you type and what you link, and offers to fill
 * in the rest. Nothing changes until you tap:
 * - Dates in your words ("Jan 15", "tomorrow", "next week", "in 30 days", "Friday", "end of month") give the due date,
 *   and the words come out of the name
 * - Words like renew, expires, deadline or bill suggest a Reminder; follow up, check back or chase suggest a Follow-up
 * - Common home tasks (gutters, smoke alarms, the water heater, the dryer vent…) come with their steps, how often they
 *   repeat, the appliance and an amount; picking an appliance in Links with no name yet suggests its common tasks
 * - A task you already have (same words) is pointed out, with Open It
 * - Safety words (smoke, carbon monoxide, gas, dryer vent, GFCI…) make it High priority until you pick one yourself
 * - Linking a project to a follow-up fills in what you're waiting on (from the project's stage), a name and a day 3 days on
 * Not a screen.
 */

/* ---------- links' value in the form (the links' keys, as JSON) ---------- */

export const readLinks = (v: string | undefined): string[] => {
  try {
    return v ? (JSON.parse(v) as string[]) : [];
  } catch {
    return [];
  }
};
export const writeLinks = (keys: string[]) => (keys.length ? JSON.stringify(keys) : '');

/* ---------- dates in your words ---------- */

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const NUMBER: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };
const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (day: string) => new Date(`${day}T12:00`);
const addMonths = (day: string, n: number) => {
  const d = at(day);
  const want = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return iso(d);
};
/** A month and day: this year's, or next year's once it's passed */
const nextMonthDay = (m: number, d: number, y?: number) => {
  if (m < 0 || m > 11 || d < 1 || d > 31) return undefined;
  const year = y ?? at(TODAY).getFullYear();
  const day = iso(new Date(year, m, d, 12));
  return y || day >= TODAY ? day : iso(new Date(year + 1, m, d, 12));
};
const LEAD = String.raw`(?:(?:on|by|before|due|until)\s+)?`;
const DATE_WORDS: [RegExp, (m: RegExpMatchArray) => string | undefined][] = [
  [new RegExp(String.raw`\b${LEAD}(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?\b`, 'i'), (m) => nextMonthDay(MONTHS.indexOf(m[1].toLowerCase()), Number(m[2]), m[3] ? Number(m[3]) : undefined)],
  [new RegExp(String.raw`\b${LEAD}(\d{1,2})/(\d{1,2})(?:/(\d{4}|\d{2}))?\b`, 'i'), (m) => nextMonthDay(Number(m[1]) - 1, Number(m[2]), m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : undefined)],
  [/\b(?:in|within)\s+(\d{1,3}|an?|one|two|three|four|five|six|ten)\s+(day|week|month|year)s?\b/i, (m) => {
    const n = NUMBER[m[1].toLowerCase()] ?? Number(m[1]);
    const unit = m[2].toLowerCase();
    return unit === 'day' ? addDays(TODAY, n) : unit === 'week' ? addDays(TODAY, 7 * n) : addMonths(TODAY, unit === 'month' ? n : 12 * n);
  }],
  [new RegExp(String.raw`\b${LEAD}(today|tonight|tomorrow)\b`, 'i'), (m) => (m[1].toLowerCase() === 'tomorrow' ? addDays(TODAY, 1) : TODAY)],
  [new RegExp(String.raw`\b${LEAD}next\s+(week|month)\b`, 'i'), (m) => (m[1].toLowerCase() === 'week' ? addDays(TODAY, 7) : addMonths(TODAY, 1))],
  [new RegExp(String.raw`\b${LEAD}(?:the\s+)?end\s+of\s+(?:the\s+)?month\b`, 'i'), () => iso(new Date(at(TODAY).getFullYear(), at(TODAY).getMonth() + 1, 0, 12))],
  [new RegExp(String.raw`\b${LEAD}(?:this\s+|next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b`, 'i'), (m) => {
    const want = DAYS.indexOf(m[1].toLowerCase());
    const now = at(TODAY).getDay();
    return addDays(TODAY, ((want - now + 7) % 7) || 7);
  }],
];

const FOLLOW_WORDS = /\b(follow(?:[- ]?up)?|check\s+(?:back|in)|chase|hear\s+back|call\s+back|nudge)\b/i;
const REMIND_WORDS = /\b(renew(?:al|s)?|expires?|expiry|expiring|deadline|pay|payment|bill|registration|appointment)\b/i;

export type TitleHint = { due?: string; dueWords?: string; rest?: string; type?: 'Reminder' | 'Follow-up' };
/** What the name says: a date (and the name without it) and a type */
export function readTitle(title: string): TitleHint {
  const out: TitleHint = {};
  for (const [re, read] of DATE_WORDS) {
    const m = title.match(re);
    const day = m && read(m);
    if (m && day) {
      out.due = day;
      out.dueWords = m[0].trim();
      out.rest = (title.slice(0, m.index) + title.slice(m.index! + m[0].length))
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s,–-]+$/, '')
        .trim();
      break;
    }
  }
  if (FOLLOW_WORDS.test(title)) out.type = 'Follow-up';
  else if (REMIND_WORDS.test(title)) out.type = 'Reminder';
  return out;
}
const dayText = (day: string) => `${WEEKDAYS_SHORT[at(day).getDay()]}, ${dayLabel(day)}`;

/* ---------- common home tasks ---------- */

export type TaskTemplate = { title: string; words: RegExp; appliance?: RegExp; steps: string[]; repeat: Repeat; safety?: boolean; cost?: number };
export const TEMPLATES: TaskTemplate[] = [
  {
    title: 'Clean the gutters',
    words: /gutter|downspout/i,
    steps: ['Set the ladder on firm ground, with someone to hold it.', 'Scoop out leaves and debris into a bucket.', 'Flush each gutter with a hose and check the water runs out of the downspouts.', 'Look for loose brackets or leaks at the joints.'],
    repeat: { every: 6, unit: 'month', from: 'fixed' },
    cost: 180,
  },
  {
    title: 'Test smoke and CO alarms',
    words: /smoke|carbon|\bco\b|alarm/i,
    steps: ['Press and hold the test button on each alarm until it sounds.', 'Change the battery in any that chirp or sound weak.', 'Note any alarm over 10 years old: it needs replacing.'],
    repeat: { every: 1, unit: 'month', from: 'fixed' },
    safety: true,
  },
  {
    title: 'Flush the water heater',
    words: /water\s*heater|flush|sediment/i,
    appliance: /water heater/i,
    steps: ['Turn the water heater off (the gas to Pilot, or the power at the breaker).', 'Attach a hose to the drain valve and run it outside.', 'Open the drain valve and a hot tap, and let it run until the water is clear.', 'Close the valve, refill the tank, then turn it back on.'],
    repeat: { every: 1, unit: 'year', from: 'done' },
    safety: true,
  },
  {
    title: 'Replace the HVAC filter',
    words: /hvac|air\s*filter|ac\s*filter|furnace\s*filter|return\s*vent/i,
    appliance: /\bac\b|heat pump|furnace|hvac/i,
    steps: ['Turn the system off at the thermostat.', 'Slide out the old filter and note its size.', 'Put in the new one with the arrow pointing toward the unit.', 'Turn the system back on.'],
    repeat: { every: 3, unit: 'month', from: 'done' },
    cost: 14,
  },
  {
    title: 'Clean the dryer vent',
    words: /dryer|lint/i,
    appliance: /dryer/i,
    steps: ['Unplug the dryer, and turn off the gas if it’s a gas dryer.', 'Disconnect the vent hose and brush out the hose and wall duct.', 'Clean the outside vent flap so it opens freely.', 'Reconnect it and run the dryer for 10 minutes to check the airflow.'],
    repeat: { every: 1, unit: 'year', from: 'done' },
    safety: true,
    cost: 18,
  },
  {
    title: 'Clean the dishwasher filter',
    words: /dishwasher/i,
    appliance: /dishwasher/i,
    steps: ['Pull out the bottom rack.', 'Twist out the filter and rinse it under warm water.', 'Scrub it with a soft brush, then twist it back in.'],
    repeat: { every: 1, unit: 'month', from: 'done' },
  },
  {
    title: 'Clean the range hood filter',
    words: /range\s*hood|hood\s*filter|stove|oven|grease/i,
    appliance: /range|oven|stove|hood/i,
    steps: ['Pop the filter out of the hood.', 'Soak it in hot water with dish soap and baking soda for 15 minutes.', 'Scrub, rinse and let it dry before putting it back.'],
    repeat: { every: 3, unit: 'month', from: 'done' },
  },
  {
    title: 'Clean the fridge coils',
    words: /fridge|refrigerator|coils?\b/i,
    appliance: /fridge|refrigerator/i,
    steps: ['Unplug the fridge.', 'Take off the grille at the bottom, or pull the fridge out to reach the back.', 'Vacuum the coils with a brush attachment.', 'Put the grille back and plug it in.'],
    repeat: { every: 1, unit: 'year', from: 'done' },
  },
  {
    title: 'Check the fire extinguisher',
    words: /extinguisher/i,
    steps: ['Check the gauge needle is in the green.', 'Look for dents, rust or a cracked hose.', 'Turn it upside down and shake it so the powder doesn’t pack.'],
    repeat: { every: 1, unit: 'year', from: 'fixed' },
    safety: true,
  },
  {
    title: 'Reseal the shower grout',
    words: /grout|caulk|shower|tub\b/i,
    steps: ['Clean the grout and let it dry for a day.', 'Brush on the sealer, a small area at a time.', 'Wipe off any extra from the tiles, and don’t use the shower for 24 hours.'],
    repeat: { every: 1, unit: 'year', from: 'done' },
    cost: 25,
  },
  {
    title: 'Test the GFCI outlets',
    words: /gfci|outlet/i,
    steps: ['Plug in a night light or phone charger.', 'Press TEST: the power should cut off.', 'Press RESET to turn it back on. Call an electrician for any that don’t trip.'],
    repeat: { every: 1, unit: 'month', from: 'fixed' },
    safety: true,
  },
  {
    title: 'Winterize the irrigation',
    words: /irrigation|sprinkler|drip/i,
    steps: ['Turn off the water to the system.', 'Set the controller to Off or Rain mode.', 'Wrap the backflow preventer and any pipes above ground.'],
    repeat: { every: 1, unit: 'year', from: 'fixed' },
  },
  {
    title: 'Service the pool pump',
    words: /pool|pump/i,
    appliance: /pool/i,
    steps: ['Turn the pump off at the breaker.', 'Empty the pump basket and the skimmer baskets.', 'Check the lid’s O-ring and wipe on lube if it’s dry.', 'Turn it back on and check for leaks.'],
    repeat: { every: 6, unit: 'month', from: 'done' },
  },
  {
    title: 'Lube the garage door',
    words: /garage/i,
    appliance: /garage/i,
    steps: ['Close the door and unplug the opener.', 'Spray garage door lube on the rollers, hinges and springs.', 'Open and close it a few times to spread it, and wipe off any drips.'],
    repeat: { every: 6, unit: 'month', from: 'done' },
    cost: 12,
  },
];

/* ---------- a task you already have ---------- */

const STOP = new Set(['the', 'a', 'an', 'my', 'our', 'on', 'of', 'to', 'and', 'for', 'in', 'at', 'up', 'out', 'is', 'it']);
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => w.replace(/ies$/, 'y').replace(/(?<!s)s$/, ''));
/** Two names for the same job: every word of the shorter is in the longer, and they're near the same length */
export function sameTask(a: string, b: string) {
  const x = new Set(words(a));
  const y = new Set(words(b));
  if (!x.size || !y.size) return false;
  const both = [...x].filter((w) => y.has(w)).length;
  const small = Math.min(x.size, y.size);
  return both === small && small / Math.max(x.size, y.size) >= 0.6 && (small >= 2 || x.size === y.size);
}
export const findDuplicate = (title: string, tasks: Task[], except?: string) => (title.trim().length < 4 ? undefined : tasks.find((t) => t.id !== except && !t.done && sameTask(title, t.title)));

/* ---------- safety, and what a project's stage says you're waiting on ---------- */

export const SAFETY_WORDS = /smoke|carbon monoxide|\bco\s+(?:alarm|detector)|dryer\s+vent|\bgas\b|relief\s+valve|gfci|extinguisher|breaker|electrical\s+panel|chimney|furnace/i;
/** "Copperwick Pipe Co. · Quote sent" → Quote; "Visit booked" → Visit date; "Paid" → Invoice */
export const waitingFromProject = (l: TaskLink) => {
  const s = `${l.detail ?? ''}`;
  if (/quote/i.test(s)) return 'Quote';
  if (/visit|schedul|booked|on the way/i.test(s)) return 'Visit date';
  if (/done|paid|complete|invoice/i.test(s)) return 'Invoice';
  return undefined;
};

/* ---------- the suggestions under the name ---------- */

type Setter = ((k: string, v: string) => void) | undefined;
/**
 * Under the name, as you type: what your words say (type and date, Use These), a common task that matches (Use It, with
 * its steps, repeat, appliance and amount), and a task you already have (Open It). Each goes once it's used or no longer
 * matches; the duplicate stays while the name matches.
 */
export function TitleHints({ values, set, linkOptions, except, onOpenTask }: { values: Record<string, string>; set: Setter; linkOptions: TaskLink[]; except?: string; onOpenTask?: (t: Task) => void }) {
  const { tasks } = useTasks();
  const title = values.title ?? '';
  const hint = readTitle(title);
  const wantType = hint.type && hint.type !== values.type ? hint.type : undefined;
  const wantDue = hint.due && hint.due !== values.due ? hint.due : undefined;
  const dup = findDuplicate(title, tasks, except);
  // A common task: by its words, or (no name yet) by the appliance linked; not one you already have, nor one just used
  const linkedApps = readLinks(values.links)
    .map((k) => linkOptions.find((l) => linkKey(l) === k))
    .filter((l): l is TaskLink => l?.kind === 'Appliance');
  const matches = values.type !== 'Follow-up' && values.template !== title
    ? (title.trim().length >= 3 ? TEMPLATES.filter((tp) => tp.words.test(title) && tp.title.toLowerCase() !== title.trim().toLowerCase()) : title.trim() ? [] : TEMPLATES.filter((tp) => tp.appliance && linkedApps.some((a) => tp.appliance!.test(a.title))))
        .filter((tp) => !findDuplicate(tp.title, tasks, except))
        .slice(0, 2)
    : [];
  if (!wantType && !wantDue && !matches.length && !dup) return null;

  const useWords = () => {
    if (wantType) set?.('type', wantType);
    if (wantDue) {
      set?.('due', wantDue);
      set?.('dueFrom', '');
      if (hint.rest) set?.('title', hint.rest);
    }
  };
  const useTemplate = (tp: TaskTemplate) => {
    set?.('title', tp.title);
    set?.('template', tp.title);
    set?.('type', 'Task');
    const app = tp.appliance && linkOptions.find((l) => l.kind === 'Appliance' && tp.appliance!.test(l.title));
    const keys = readLinks(values.links);
    if (app && !keys.includes(linkKey(app))) set?.('links', writeLinks([...keys, linkKey(app)]));
    set?.('repeat', repeatValue(tp.repeat));
    set?.('steps', JSON.stringify(tp.steps));
    if (tp.safety && !values.priorityPicked) (set?.('priority', 'High'), set?.('safetyAuto', '1'));
    if (tp.cost && !values.amount) set?.('amount', String(tp.cost));
    if (tp.cost) set?.('more', [...new Set([...openList(values), 'amount'])].join(','));
  };
  const what = [wantType, wantDue && `${values.type === 'Follow-up' || wantType === 'Follow-up' ? 'Follow up' : 'Due'} ${dayText(wantDue)}`].filter(Boolean).join(' · ');
  return (
    <div className="hc-task-hints" aria-live="polite">
      {dup && (
        <div className="hc-task-hint hc-task-hint--warning">
          <Icon name="warning" size={20} />
          <p className="hc-small">
            You already have <strong>{dup.title}</strong>
            {shownDue(dup) ? `, due ${dayText(shownDue(dup)!)}` : ', with no date'}.
          </p>
          {onOpenTask && (
            <Button variant="tertiary" size="small" onClick={() => onOpenTask(dup)}>
              Open It
            </Button>
          )}
        </div>
      )}
      {(wantType || wantDue) && (
        <div className="hc-task-hint">
          <Icon name="sparkle" size={20} />
          <p className="hc-small">
            From what you typed: <strong>{what}</strong>
            {wantDue && hint.rest && hint.rest !== title && <span className="hc-muted"> (takes “{hint.dueWords}” out of the name)</span>}
          </p>
          <Button variant="secondary" size="small" onClick={useWords}>
            {wantType && wantDue ? 'Use These' : 'Use It'}
          </Button>
        </div>
      )}
      {matches.map((tp) => (
        <div key={tp.title} className="hc-task-hint">
          <Icon name="tasks" size={20} />
          <p className="hc-small">
            <strong>{tp.title}</strong>
            <span className="hc-muted">
              {' '}
              · {repeatLabel(tp.repeat)} · {tp.steps.length} steps{tp.safety ? ' · Safety' : ''}
              {tp.cost ? ` · about $${tp.cost}` : ''}
            </span>
          </p>
          <Button variant="secondary" size="small" onClick={() => useTemplate(tp)}>
            Use It
          </Button>
        </div>
      ))}
    </div>
  );
}

/** "Filled in from PR-2214: Waiting On Quote, Follow Up On Mon, Nov 21." under Links */
export const filledNote = (v: Record<string, string>) => {
  try {
    const f = JSON.parse(v.filled || 'null') as { ref: string; what: string[] } | null;
    return f && f.what.length ? `Filled in from ${f.ref}: ${f.what.join(', ')}.` : undefined;
  } catch {
    return undefined;
  }
};
export const followUpDay = () => addDays(TODAY, 3);
export const dayWords = dayText;
