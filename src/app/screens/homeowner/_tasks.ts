import { QUOTE_REQUESTS } from '../../data/quotes';
import { homeItems, planTaskDetails } from '../../data/sample';
import { screenPath } from '../../prototype/journeys';
import { isNewUser, useNewUser } from '../../prototype/newUser';
import { markTaskDone, useOwnerJobs, type OwnerJob } from '../../prototype/ownerJobs';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { homeTab, itemPath, roomPath } from './_home-links';
import { homeItemsFor } from './_items';
import { OWNER_STAGE_LABEL, ownerJobHref } from './_owner-jobs';
import { MONTH_INDEX, usePlanTasks, yearOf, type PlanTask } from './_plan-tasks';
import { getProjectState } from './_project-state';
import { projectRefOf, quoteRefOf } from './_record-refs';
import { findPlanTask } from './_saved-tasks';
import { itemsInRoomOf, loadRooms, type Room } from './_rooms';
import { OWNER_PAST_JOBS } from './_tenant-jobs';
import type { TaskIconKind } from './_task-icon';

/**
 * Review change: Tasks (replaces Plan; docs/tasks-and-projects.md). Every task: the maintenance plan's (from the home and
 * its appliances), the ones you add, reminders and follow-ups. Each has a reference number (T-####), a due date or none
 * (Someday), a repeat (counted from when it's done, or kept to a fixed schedule), a status, its links (appliance,
 * project, service plan, document, budget item) and its history (done, skipped, snoozed). Skip, snooze, turn off, change
 * the schedule and link are saved for the visit (sessionStorage, prototype only). Not a screen.
 */

/** The prototype's today (the homeowner's sample data is set in mid-November 2026) */
export const TODAY = '2026-11-18';

export type RepeatUnit = 'day' | 'week' | 'month' | 'year';
/** Review change: `days`: for a weekly repeat, the weekdays it falls on (0 Sunday … 6 Saturday); `monthBy`: a monthly repeat
 *  falls on the same date (default) or the same weekday of the month as the due date ("3rd Friday", "last Friday");
 *  `until` / `times`: it ends after that day, or after that many (done or skipped) counted from `since` (the day it was set) */
export type Repeat = { every: number; unit: RepeatUnit; from: 'done' | 'fixed'; days?: number[]; monthBy?: 'date' | 'weekday'; until?: string; times?: number; since?: string };
export type TaskType = 'Upkeep' | 'Your task' | 'Reminder' | 'Follow-up';
/** Review change: what a type is called on screen: Task, Reminder or Follow-up, the three Add Task offers (a maintenance plan
 * task, Upkeep, is a Task too) */
export const typeLabel = (type: TaskType) => (type === 'Upkeep' || type === 'Your task' ? 'Task' : type);
/** Review change: how much a task matters, apart from when it's due (status). Normal unless set; safety tasks start High.
 *  No Urgent: something urgent is an emergency (Report Emergency, a high-priority project). */
export type TaskPriority = 'High' | 'Normal' | 'Low';
export const PRIORITIES: TaskPriority[] = ['High', 'Normal', 'Low'];
export const PRIORITY_RANK: Record<TaskPriority, number> = { High: 0, Normal: 1, Low: 2 };
/** Review change: what's attached to a task: photos (a small preview kept), other files (name and size) and web links */
export type TaskAttachment = {
  id: string;
  kind: 'image' | 'file' | 'link';
  name: string;
  size?: number;
  url?: string;
  /** Review change: a line in place of the size, for a file kept elsewhere (a warranty's "210 KB", "Sample document") */
  sizeText?: string;
};
export type TaskSource = 'Maintenance plan' | 'Added by you' | 'Suggested by a pro' | 'Suggested by the Agent' | 'From a project' | 'From a quote';
/** Review change: where a task came from, in a word (the Tasks list's From column and filter), and its icon */
export const SOURCE_SHORT: Record<TaskSource, string> = {
  'Maintenance plan': 'HouseCue',
  'Added by you': 'You',
  'Suggested by a pro': 'A pro',
  'Suggested by the Agent': 'Agent',
  'From a project': 'Project',
  'From a quote': 'Quote',
};
export const SOURCE_ICON: Record<TaskSource, 'house' | 'account' | 'service' | 'agent' | 'tasks' | 'quote'> = {
  'Maintenance plan': 'house',
  'Added by you': 'account',
  'Suggested by a pro': 'service',
  'Suggested by the Agent': 'agent',
  'From a project': 'tasks',
  'From a quote': 'quote',
};
/** Review change: what a follow-up waits for from the pro; it says what "done" means */
/** Review change: what a follow-up waits for: one of these, or your own word (Other), kept for next time (ownChoices) */
export type WaitingOn = string;
export const WAITING_ON: WaitingOn[] = ['Quote', 'Visit date', 'Invoice', 'Warranty papers', 'Call back'];
/** Review change: how a follow-up reaches the pro, and who does it (you, or the Agent for you) */
export type FollowBy = 'Text' | 'Call' | 'Email' | 'Portal message';
export const FOLLOW_BY: FollowBy[] = ['Text', 'Call', 'Email', 'Portal message'];
export type FollowWho = 'Me' | 'The Agent';
/** Review change: how you're reminded (a task's Remind Me, a reminder's Alerts), several at once */
export const REMIND_BY = ['In the App', 'Text', 'Email'];
export const FOLLOW_WHO: FollowWho[] = ['Me', 'The Agent'];
/** Review change: what a reminder is about; it picks the reminder's buttons for the day */
/** Review change: what a reminder is about (it picks the reminder's buttons for the day), or your own word (Other) */
export type ReminderAbout = string;
export const REMINDER_ABOUT: ReminderAbout[] = ['Renewal', 'Deadline', 'Expiry', 'Payment', 'Appointment'];

/** Review change: the words you gave under Other (About, Waiting On), offered as choices from then on */
type OwnChoices = { about: string[]; waitingOn: string[] };
const choicesKey = (fresh: boolean) => `hc-task-own-choices${fresh ? '-new' : ''}`;
export const ownChoices = (fresh: boolean): OwnChoices => ({ about: [], waitingOn: [], ...loadJson<Partial<OwnChoices>>('session', choicesKey(fresh), {}) });
export function addOwnChoice(fresh: boolean, k: keyof OwnChoices, word: string) {
  const all = ownChoices(fresh);
  const builtIn = k === 'about' ? REMINDER_ABOUT : WAITING_ON;
  if ([...builtIn, ...all[k]].some((x) => x.toLowerCase() === word.toLowerCase())) return;
  saveJson('session', choicesKey(fresh), { ...all, [k]: [...all[k], word] });
}

/**
 * Review change: a reminder's alerts, several at once. Each is a code: how many and a unit (h hours, d days, w weeks,
 * m months) before the day: "0d" on the day, "1d", "3d", "1w"; Other gives your own ("12h", "2w", "1m"). An older
 * saved alert (a number of days) reads as days.
 */
export type AlertUnit = 'h' | 'd' | 'w' | 'm';
export const STANDARD_ALERTS = ['0d', '1d', '3d', '1w'];
export const ALERT_UNITS: { id: AlertUnit; label: string }[] = [
  { id: 'h', label: 'Hours' },
  { id: 'd', label: 'Days' },
  { id: 'w', label: 'Weeks' },
  { id: 'm', label: 'Months' },
];
const ALERT_UNIT_WORD: Record<AlertUnit, string> = { h: 'hour', d: 'day', w: 'week', m: 'month' };
const UNIT_HOURS: Record<AlertUnit, number> = { h: 1, d: 24, w: 168, m: 720 };
export const alertCode = (x: string | number) => (typeof x === 'number' ? `${x}d` : x);
const parseAlert = (code: string) => {
  const m = /^(\d+)([hdwm])$/.exec(code);
  return m ? { n: Number(m[1]), unit: m[2] as AlertUnit } : { n: 0, unit: 'd' as AlertUnit };
};
const alertHours = (code: string) => {
  const { n, unit } = parseAlert(code);
  return n * UNIT_HOURS[unit];
};
/** "On the day", "1 day before", "12 hours before", "2 weeks before" */
export function alertText(code: string) {
  const { n, unit } = parseAlert(code);
  return n === 0 ? 'On the day' : `${n} ${ALERT_UNIT_WORD[unit]}${n === 1 ? '' : 's'} before`;
}
/** The day an alert comes, for a due day (hours before: the day before, or earlier) */
export function alertDay(due: string, code: string) {
  const { n, unit } = parseAlert(code);
  if (unit === 'm') {
    const d = parse(due);
    d.setMonth(d.getMonth() - n);
    return iso(d);
  }
  return addDays(due, -(unit === 'h' ? Math.ceil(n / 24) : unit === 'w' ? n * 7 : n));
}
/** Longest first: "1 month, 1 week before" / "On the day" / "1 week before and on the day" */
export function alertsLabel(list: string[] | undefined) {
  const codes = [...new Set(list ?? [])].sort((a, b) => alertHours(b) - alertHours(a));
  if (!codes.length) return 'No alerts';
  const before = codes.filter((c) => alertHours(c) > 0).map((c) => alertText(c).replace(' before', ''));
  const onDay = codes.some((c) => alertHours(c) === 0);
  return before.length ? `${before.join(', ')} before${onDay ? ' and on the day' : ''}` : 'On the day';
}
export const money = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
export type TaskStatus = 'To do' | 'Due soon' | 'Overdue' | 'Snoozed' | 'Getting quotes' | 'With a pro' | 'Someday' | 'Turned off';
/** Review change: 'Task': another task (shown on both); 'Quote': a quote request (Q-####), until its vendor is chosen;
 *  'Room': a room of the home */
export type LinkKind = 'Appliance' | 'Room' | 'Quote' | 'Project' | 'Service plan' | 'Document' | 'Budget item' | 'Task';
/** `type`: what the record is, in a word, when the kind alone says too little (a Document is a Manual, Warranty…) */
export type TaskLink = { kind: LinkKind; id: string; ref?: string; title: string; detail?: string; to: string; added?: boolean; type?: string };
/** Review change (task page): edits, notes, files and links are logged too, so History is the task's whole story */
export type HistoryWhat =
  | 'Done'
  | 'Skipped'
  | 'Snoozed'
  | 'Turned off'
  | 'Turned on'
  | 'Schedule changed'
  | 'Priority changed'
  | 'Added'
  | 'Edited'
  | 'Notes changed'
  | 'Files changed'
  | 'Linked'
  | 'Unlinked'
  | 'Messaged the pro'
  | 'Steps changed'
  | 'Subtask added'
  | 'Subtask deleted'
  | 'Reopened';
/** Review change: History's filter: what was done to the task, and what was changed about it */
export const HISTORY_DONE: HistoryWhat[] = ['Done', 'Skipped', 'Snoozed', 'Turned off', 'Turned on', 'Added'];
/** Review change: `cost`: what it really cost, asked when it's marked done (a task with an amount) */
export type HistoryEntry = { date: string; what: HistoryWhat; by?: string; note?: string; project?: TaskLink; stamp?: string; cost?: number };

export type Task = {
  id: string;
  ref: string;
  title: string;
  /** The task's own drawing (_task-icon.tsx), or an HC icon for reminders and follow-ups */
  icon: TaskIconKind;
  glyph?: 'chat' | 'notification' | 'tasks';
  type: TaskType;
  source: TaskSource;
  /** The appliance or system, e.g. "AC / Heat Pump" ('' when none) */
  system: string;
  /** DIY / Pro / Check-up: who usually does it (upkeep only) */
  kind?: 'DIY' | 'Pro' | 'Check-up';
  /** The due date (YYYY-MM-DD) before any snooze; null is Someday */
  due: string | null;
  /** Snoozed to (YYYY-MM-DD), while that's after today */
  snoozed?: string;
  repeat: Repeat | null;
  off: boolean;
  /** A one-time task that's done (off the list) */
  done: boolean;
  status: TaskStatus;
  tone: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
  /** Warn before skipping it or snoozing it long (smoke alarms, dryer vent…) */
  safety: boolean;
  links: TaskLink[];
  history: HistoryEntry[];
  /** The project it's with now (a pro hired for it), if any */
  project?: TaskLink;
  /** Any note the person added */
  notes?: string;
  /** Review change: an older reminder setting (days before); read into `alerts`, which every type uses now */
  remind?: number | null;
  /** Review change (follow-ups): what you're waiting for from the pro, and when you last messaged them (YYYY-MM-DD) */
  waitingOn?: WaitingOn;
  followBy?: FollowBy;
  followWho?: FollowWho;
  nudged?: string;
  /** Review change: what a reminder's about; the reminders before it's due (every type: alert codes, several); what it
   *  costs (dollars, any type) */
  about?: ReminderAbout;
  alerts?: string[];
  amount?: number;
  /** Review change (Add Task): the property it's for (home id), who does it ('Me', a person's name, "Tenant · Name",
   *  'A Pro') and how you're reminded (REMIND_BY, several) */
  property?: string;
  assignee?: string;
  remindBy?: string[];
  /** Its repeat has ended (past its end date or count) */
  ended?: boolean;
  priority: TaskPriority;
  attachments: TaskAttachment[];
  /** Review change (subtasks): the task it's a subtask of (one level: a subtask has none of its own); its subtasks'
   *  ids, oldest first, and how many of them are still open (the task can't be marked done until that's 0) */
  parent?: string;
  subtasks: string[];
  subtasksOpen: number;
};

/* ---------- dates ---------- */

const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const toDate = parse;
export const addDays = (day: string, n: number) => {
  const d = parse(day);
  d.setDate(d.getDate() + n);
  return iso(d);
};
/** Which weekday of its month a day is: n 1–4, or 5 for the last one (the 29th–31st) (e.g. the 3rd Friday, the last Friday) */
export const weekdayOfMonth = (day: string) => {
  const d = parse(day);
  const n = Math.ceil(d.getDate() / 7);
  return { n: Math.min(n, 5), weekday: d.getDay() };
};
const nthWeekday = (y: number, m: number, weekday: number, n: number) => {
  if (n >= 5) {
    const last = new Date(y, m + 1, 0);
    last.setDate(last.getDate() - ((last.getDay() - weekday + 7) % 7));
    return last;
  }
  const first = new Date(y, m, 1);
  return new Date(y, m, 1 + ((weekday - first.getDay() + 7) % 7) + 7 * (n - 1));
};
const ORD = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "18th" / "3rd Friday" / "last Friday" for a day */
export const monthDayLabel = (day: string) => ORD(parse(day).getDate());
export const monthWeekdayLabel = (day: string) => {
  const { n, weekday } = weekdayOfMonth(day);
  return `${n >= 5 ? 'last' : ORD(n)} ${WEEKDAYS_LONG[weekday]}`;
};
export const addRepeat = (day: string, r: Pick<Repeat, 'every' | 'unit' | 'days' | 'monthBy'>) => {
  const d = parse(day);
  // Weekly on set days: the next of those days this week, else the first of them N weeks on
  if (r.unit === 'week' && r.days?.length) {
    const days = [...r.days].sort((a, b) => a - b);
    const wd = d.getDay();
    const later = days.find((x) => x > wd);
    d.setDate(d.getDate() + (later !== undefined ? later - wd : 7 * r.every - wd + days[0]));
    return iso(d);
  }
  if (r.unit === 'day') d.setDate(d.getDate() + r.every);
  if (r.unit === 'week') d.setDate(d.getDate() + 7 * r.every);
  if (r.unit === 'month' && r.monthBy === 'weekday') {
    const { n, weekday } = weekdayOfMonth(day);
    return iso(nthWeekday(d.getFullYear(), d.getMonth() + r.every, weekday, n));
  }
  if (r.unit === 'month') d.setMonth(d.getMonth() + r.every);
  if (r.unit === 'year') d.setFullYear(d.getFullYear() + r.every);
  return iso(d);
};
/** "Nov 28"; with the year when it isn't 2026 ("Jan 6, 2027") or when asked */
export const dayLabel = (day: string, withYear?: boolean) => {
  const d = parse(day);
  const y = d.getFullYear();
  return `${MONTHS3[d.getMonth()]} ${d.getDate()}${withYear || y !== 2026 ? `, ${y}` : ''}`;
};
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);

/**
 * Review change: how soon a task is due, from today: "17 days overdue", "Today", "Tomorrow", "In 10 days" (a snoozed task
 * counts from the day it comes back). None for a task that's off, has no date, or isn't waiting on a date (with a pro).
 */
export function dueSoonText(t: { due: string | null; snoozed?: string | null; off?: boolean; status?: string }): { text: string; late: boolean } | null {
  const day = t.snoozed ?? t.due;
  if (!day || t.off || (t.status && !['To do', 'Due soon', 'Overdue', 'Snoozed'].includes(t.status))) return null;
  const n = daysBetween(TODAY, day);
  return { text: n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`, late: n < 0 };
}

const UNIT_WORD: Record<RepeatUnit, string> = { day: 'day', week: 'week', month: 'month', year: 'year' };
export const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "Every 3 months" / "Every year" / "Every 2 weeks on Mon, Fri" / "Once" */
export const repeatLabel = (r: Repeat | null) => {
  if (!r) return 'Once';
  const base = r.every === 1 ? `Every ${UNIT_WORD[r.unit]}` : `Every ${r.every} ${UNIT_WORD[r.unit]}s`;
  return r.unit === 'week' && r.days?.length ? `${base} on ${[...r.days].sort((a, b) => a - b).map((x) => WEEKDAYS_SHORT[x]).join(', ')}` : base;
};
/** "until Jan 31, 2027" / "6 times" / '' (review change) */
export const endsLabel = (r: Repeat | null) => (!r ? '' : r.until ? `until ${dayLabel(r.until, true)}` : r.times ? `${r.times} ${r.times === 1 ? 'time' : 'times'}` : '');
/** The repeat with how a monthly one falls and when it ends: "Every month on the 3rd Friday · until Jan 31, 2027" */
export const repeatLong = (r: Repeat | null, due: string | null) => {
  if (!r) return 'Once';
  const on = r.unit === 'month' && due && r.from === 'fixed' ? ` on the ${r.monthBy === 'weekday' ? monthWeekdayLabel(due) : monthDayLabel(due)}` : '';
  return [`${repeatLabel(r)}${on}`, endsLabel(r)].filter(Boolean).join(' · ');
};
export const countedLabel = (r: Repeat) => (r.from === 'done' ? 'Counted from when it’s done' : 'On a fixed schedule');

/** The repeat in a Care Library due line: "every 90 days", "every 2 weeks", "every month", "twice a year" */
function parseRepeat(text: string, from: Repeat['from']): Repeat | null {
  if (/twice a year/i.test(text)) return { every: 6, unit: 'month', from };
  const m = text.match(/every\s+(\d+\s+)?(day|week|month|year)s?/i);
  if (!m) return null;
  const every = m[1] ? Number(m[1]) : 1;
  const unit = m[2].toLowerCase() as RepeatUnit;
  // 12 months reads as a year; 90 days as 3 months
  if (unit === 'month' && every === 12) return { every: 1, unit: 'year', from };
  if (unit === 'day' && every === 90) return { every: 3, unit: 'month', from };
  return { every, unit, from };
}

/* ---------- reference numbers ---------- */

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A short, steady number for an item: "T-4821" */
export const refNumber = (prefix: 'T' | 'PR' | 'SP' | 'A' | 'D' | 'B', id: string) => `${prefix}-${1000 + (hash(id) % 9000)}`;

/* ---------- what can be linked ---------- */

const plans = () => screenPath('C70', 'homeowner');
const jobPage = (id: string) => `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(id)}&from=jobs`;

/** The project a sample follow-up is about (a service plan's visit) */
const SAMPLE_PROJECTS: TaskLink[] = [
  { kind: 'Project', id: 'pr-hvac-visit', ref: 'PR-2231', title: 'HVAC care · Visit 1 of 2', detail: 'Desert Air · SP-1042', to: plans() },
];
/** Review change (quotes and projects are separate): a sample quote request as a link; a project once you've chosen */
const requestLink = (id: string): TaskLink => {
  const r = QUOTE_REQUESTS.find((x) => x.id === id)!;
  const { chosen, booked, cancelled } = getProjectState(id);
  if (chosen) return { kind: 'Project', id, ref: projectRefOf(id), title: r.title, detail: cancelled ? `${chosen} · Cancelled` : `${chosen} · Visit booked${booked ? ` · ${booked.when}` : ''}`, to: jobPage(id) };
  const detail = r.quotes.length === 1 ? `${r.quotes[0].pro} · Quote sent` : r.quotes.length ? `Getting quotes · ${r.quotes.length} of ${r.asked} in` : `Getting quotes · ${r.asked} pros asked`;
  return { kind: 'Quote', id, ref: id, title: r.title, detail, to: `${jobPage(id)}&via=quotes&view=quote` };
};
const SERVICE_PLANS: TaskLink[] = [
  { kind: 'Service plan', id: 'desert-air', ref: 'SP-1042', title: 'Desert Air · HVAC care', detail: 'Twice a year · $15/mo', to: plans() },
  { kind: 'Service plan', id: 'glasswing', ref: 'SP-1043', title: 'Glasswing Pools · Monthly', detail: 'Paused · $95/mo', to: plans() },
];
/** Each opens itself in Documents (_documents.ts knows them by these ids) */
const DOCUMENTS: TaskLink[] = [
  { kind: 'Document', type: 'Warranty', id: 'wh-warranty', title: 'Rheem water heater warranty', detail: 'Water Heater · ended Jun 2026', to: '' },
  { kind: 'Document', type: 'Manual', id: 'manual', title: 'Trane XR14 owner’s manual', detail: 'AC / Heat Pump', to: '' },
  { kind: 'Document', type: 'Policy', id: 'insurance', title: 'Home insurance policy', detail: 'Ends Jan 15, 2027', to: '' },
  { kind: 'Document', type: 'Warranty', id: 'dishwasher-warranty', title: 'Bosch dishwasher warranty', detail: 'Dishwasher · ends Feb 2027', to: '' },
  { kind: 'Document', type: 'Invoice', id: 'ac-invoice', title: 'AC tune-up invoice', detail: 'Zephyrline HVAC · Mar 12, 2025', to: '' },
  { kind: 'Document', type: 'Report', id: 'inspection', title: 'Home inspection report', detail: 'Mar 2023', to: '' },
].map((d): TaskLink => ({ ...d, kind: 'Document', ref: refNumber('D', d.id), to: homeTab('documents', `&open=${d.id}`) }));
const BUDGET_ITEMS: TaskLink[] = [
  { kind: 'Budget item', type: 'Rebate', id: 'srp-rebate', title: 'SRP AC rebate', detail: '$400 · needs the AHRI certificate', to: homeTab('budget', '&open=est:ac') },
  { kind: 'Budget item', type: 'Rebate', id: 'rheem-rebate', title: 'Rheem water heater rebate', detail: '$150 · needs proof of purchase', to: homeTab('budget', '&open=est:water-heater') },
  { kind: 'Budget item', type: 'Replacement', id: 'replace-water-heater', title: 'Water heater replacement', detail: 'Coming replacement · about 2028', to: homeTab('budget', '&open=est:water-heater') },
].map((b): TaskLink => ({ ...b, kind: 'Budget item', ref: refNumber('B', b.id) }));

export const applianceLink = (name: string, fresh: boolean): TaskLink | undefined => {
  const item = homeItemsFor(fresh).find((i) => i.name.toLowerCase() === name.toLowerCase());
  return item && { kind: 'Appliance', id: item.id, ref: refNumber('A', item.id), title: item.name, detail: item.model === 'Not added' ? undefined : item.model, to: itemPath(item.id) };
};
/** Review change (rooms): a room, with how many appliances are in it */
const roomLink = (r: Room, fresh: boolean): TaskLink => {
  const n = itemsInRoomOf(r, fresh).length;
  return { kind: 'Room', id: r.id, title: r.name, detail: n ? `${n} ${n === 1 ? 'appliance' : 'appliances'}` : undefined, to: roomPath(r.id) };
};
/** Review change (rooms): where a linked appliance is ("Garage"), read as it is now, so it follows the appliance if it moves */
export const linkPlace = (l: Pick<TaskLink, 'kind' | 'id'>) => (l.kind === 'Appliance' ? homeItemsFor(isNewUser('homeowner')).find((i) => i.id === l.id)?.where || undefined : undefined);
const pastProject = (id: string): TaskLink | undefined => {
  const j = OWNER_PAST_JOBS.find((x) => x.id === id);
  return j && { kind: 'Project', id: j.id, ref: projectRefOf(j.id), title: j.title, detail: j.vendor, to: jobPage(j.id) };
};
/** A saved request: a quote until its vendor is chosen, then a project */
const ownerProject = (j: OwnerJob): TaskLink => ({
  kind: j.stage === 'booked' ? 'Project' : 'Quote',
  id: j.id,
  ref: j.stage === 'booked' ? projectRefOf(j.id) : quoteRefOf(j.id),
  title: j.title,
  detail: [j.proName, getProjectState(j.id).cancelled ? 'Cancelled' : OWNER_STAGE_LABEL[j.stage]].filter(Boolean).join(' · '),
  to: ownerJobHref(j, 'plan'),
});

/** Review change: another task, as a link: "T-4821 · Flush water heater", with its type and when it's due */
export const taskLinkOf = (t: Pick<Task, 'id' | 'ref' | 'title' | 'type' | 'due' | 'snoozed' | 'done' | 'off'>): TaskLink => ({
  kind: 'Task',
  id: t.id,
  ref: t.ref,
  title: t.title,
  detail: [typeLabel(t.type), t.done ? 'Done' : t.off ? 'Turned off' : shownDue(t as Task) ? `Due ${dayLabel(shownDue(t as Task)!)}` : 'Someday'].join(' · '),
  to: `${screenPath('C12', 'homeowner')}?task=${encodeURIComponent(t.id)}`,
});
/** Everything a task can be linked to, by kind (Link to…, and Add task's project); `except`: the task itself, left out
 *  of Tasks */
export function useLinkables(except?: string): Record<LinkKind, TaskLink[]> {
  const fresh = useNewUser() === 'homeowner';
  const { jobs } = useOwnerJobs();
  const { tasks } = useTasks();
  const mine = jobs.map(ownerProject);
  const requests = [...mine, ...(fresh ? [] : QUOTE_REQUESTS.map((r) => requestLink(r.id)))];
  return {
    Task: tasks.filter((t) => t.id !== except).map(taskLinkOf),
    Appliance: homeItemsFor(fresh).map((i) => applianceLink(i.name, fresh)!).filter(Boolean),
    Room: loadRooms(fresh).map((r) => roomLink(r, fresh)),
    Quote: requests.filter((l) => l.kind === 'Quote'),
    Project: [
      ...requests.filter((l) => l.kind === 'Project'),
      ...(fresh ? [] : [...SAMPLE_PROJECTS, ...OWNER_PAST_JOBS.filter((j) => j.vendor).map((j) => pastProject(j.id)!)]),
    ],
    'Service plan': fresh ? [] : SERVICE_PLANS,
    Document: fresh ? [] : DOCUMENTS,
    'Budget item': fresh ? [] : BUDGET_ITEMS,
  };
}
export const linkKey = (l: Pick<TaskLink, 'kind' | 'id'>) => `${l.kind}:${l.id}`;
/** Review change: what a link is, in a word: Project, Service Plan, Appliance, or the document's or budget item's type */
export const linkType = (l: TaskLink) => l.type ?? (l.kind === 'Service plan' ? 'Service Plan' : l.kind === 'Budget item' ? 'Budget' : l.kind);
export const linkLabel = (l: TaskLink) => [l.ref, l.title].filter(Boolean).join(' · ');
/** A link on one line, an appliance with its room: "A-8342 · Water Heater (Garage)" */
export const linkLine = (l: TaskLink) => `${linkLabel(l)}${linkPlace(l) ? ` (${linkPlace(l)})` : ''}`;

/* ---------- the sample tasks' extra facts ---------- */

type Sample = { from?: Repeat['from']; safety?: boolean; source?: TaskSource; history?: HistoryEntry[]; links?: TaskLink[] };
const you = 'You';
const SAMPLE: Record<string, Sample> = {
  'dryer-vent': { safety: true, history: [{ date: '2024-10-14', what: 'Done', by: 'Cactus Duct Pros', project: pastProject('past-dryer-vent') }] },
  'hvac-filter': {
    history: [
      { date: '2026-08-28', what: 'Done', by: you },
      { date: '2026-05-30', what: 'Done', by: you },
      { date: '2026-03-01', what: 'Skipped', by: you, note: 'Changed it early, with the tune-up' },
    ],
    links: [DOCUMENTS[1]],
  },
  'pool-basket': { history: [{ date: '2026-11-02', what: 'Done', by: you }, { date: '2026-10-19', what: 'Snoozed', by: you, note: '3 days' }] },
  gfci: { from: 'fixed', safety: true, history: [{ date: '2025-11-30', what: 'Done', by: you }] },
  'flush-wh': { from: 'fixed', safety: true, history: [{ date: '2024-12-02', what: 'Done', by: 'Ironwood Plumbing', project: pastProject('past-water-heater-flush') }], links: [DOCUMENTS[0]] },
  coils: { from: 'fixed', history: [{ date: '2025-03-12', what: 'Done', by: 'Zephyrline HVAC', project: pastProject('past-ac-tuneup') }], links: [SERVICE_PLANS[0]] },
  'roof-check': { from: 'fixed', history: [{ date: '2026-06-12', what: 'Done', by: you }] },
  'smoke-test': { from: 'fixed', safety: true, history: [{ date: '2026-11-01', what: 'Done', by: you }, { date: '2026-10-12', what: 'Done', by: you, note: 'New batteries in all four alarms, then tested each one', cost: 14 }, { date: '2026-10-01', what: 'Done', by: you }] },
  'fan-direction': { from: 'fixed', history: [{ date: '2026-06-01', what: 'Done', by: you }] },
  'irrigation-winter': { from: 'fixed', source: 'Suggested by the Agent' },
  'softener-salt': { history: [{ date: '2026-10-29', what: 'Done', by: you }, { date: '2025-11-10', what: 'Done', by: you, note: 'Two bags of salt', cost: 12 }] },
  'washer-filter': { history: [{ date: '2026-10-12', what: 'Done', by: you }] },
  'dishwasher-filter': { history: [{ date: '2026-09-20', what: 'Skipped', by: you, note: 'Ran a cleaning cycle instead' }, { date: '2025-09-22', what: 'Done', by: you, note: 'Rinsed the filter and cleared the drain' }] },
  'fridge-filter': { history: [{ date: '2026-08-03', what: 'Done', by: you }, { date: '2025-08-03', what: 'Done', by: you, note: 'Ran two gallons through the new filter', cost: 45 }] },
  gutters: { from: 'fixed', source: 'Suggested by the Agent' },
  'garage-rollers': { from: 'fixed', source: 'Suggested by a pro', history: [{ date: '2025-04-22', what: 'Done', by: 'Ocotillo Garage Doors', project: pastProject('past-garage-tuneup') }] },
};

/** Reminders and follow-ups for the sample homeowner */
type Extra = Omit<CustomTask, 'created'> & { history?: HistoryEntry[] };
const SAMPLE_EXTRAS: Extra[] = [
  { id: 'fu-water-heater', title: 'Follow up on the water heater quote', type: 'Follow-up', source: 'From a quote', system: 'Water Heater', icon: 'water-heater', due: '2026-12-19', repeat: null, links: [requestLink('Q-3098')], waitingOn: 'Quote' },
  { id: 'fu-ac-tuneup', title: 'Check in after the AC tune-up', type: 'Follow-up', source: 'From a project', system: 'AC / Heat Pump', icon: 'ac-unit', due: '2026-12-22', repeat: null, links: [SAMPLE_PROJECTS[0], SERVICE_PLANS[0]], waitingOn: 'Invoice' },
  { id: 'fu-roof-quote', title: 'Ask for a second roof coating quote', type: 'Follow-up', source: 'Suggested by the Agent', system: 'Roof', icon: 'roof', due: '2027-01-06', repeat: null, links: [requestLink('Q-3115')], waitingOn: 'Quote' },
  { id: 'rm-insurance', title: 'Renew home insurance', type: 'Reminder', source: 'Added by you', system: '', icon: 'alert', due: '2027-01-08', repeat: { every: 1, unit: 'year', from: 'fixed' }, links: [DOCUMENTS[2]], about: 'Renewal', alerts: ['1m', '1w'], amount: 1840, history: [{ date: '2026-01-09', what: 'Done', by: you, cost: 1765 }] },
  { id: 'rm-dishwasher-warranty', title: 'Dishwasher warranty ends', type: 'Reminder', source: 'Suggested by the Agent', system: 'Dishwasher', icon: 'dishwasher', due: '2027-02-10', repeat: null, links: [DOCUMENTS[3]], notes: 'Claim anything that’s wrong before it ends.', about: 'Expiry', alerts: ['1m', '1w'] },
  { id: 'rm-srp-rebate', title: 'SRP AC rebate deadline', type: 'Reminder', source: 'Suggested by the Agent', system: 'AC / Heat Pump', icon: 'ac-unit', due: '2027-03-31', repeat: null, links: [BUDGET_ITEMS[0]], about: 'Deadline', alerts: ['2w', '1d'] },
  { id: 'rm-rheem-rebate', title: 'Rheem water heater rebate deadline', type: 'Reminder', source: 'Suggested by the Agent', system: 'Water Heater', icon: 'water-heater', due: '2027-06-30', repeat: null, links: [BUDGET_ITEMS[1]], about: 'Deadline', alerts: ['2w', '1d'] },
];

/* ---------- what's saved for the visit ---------- */

type TaskState = {
  /** Review change: Edit Task changes these too (a maintenance plan task's name and notes are yours to change) */
  title?: string;
  type?: TaskType;
  system?: string;
  icon?: TaskIconKind;
  notes?: string;
  due?: string | null;
  repeat?: Repeat | null;
  snoozed?: string;
  off?: boolean;
  doneOnce?: boolean;
  ended?: boolean;
  remind?: number | null;
  waitingOn?: WaitingOn;
  followBy?: FollowBy;
  followWho?: FollowWho;
  nudged?: string;
  about?: ReminderAbout;
  alerts?: string[];
  amount?: number | null;
  /** Review change (Add Task): the property it's for (home id), who does it ('Me', a person's name, "Tenant · Name",
   *  'A Pro') and how you're reminded (REMIND_BY, several) */
  property?: string;
  assignee?: string;
  remindBy?: string[];
  priority?: TaskPriority;
  attachments?: TaskAttachment[];
  history?: HistoryEntry[];
  links?: TaskLink[];
  unlinked?: string[];
};
export type CustomTask = {
  id: string;
  title: string;
  type: TaskType;
  source: TaskSource;
  system: string;
  icon: TaskIconKind;
  due: string | null;
  repeat: Repeat | null;
  links: TaskLink[];
  notes?: string;
  remind?: number | null;
  waitingOn?: WaitingOn;
  followBy?: FollowBy;
  followWho?: FollowWho;
  about?: ReminderAbout;
  alerts?: string[];
  amount?: number;
  /** Review change (Add Task): the property it's for (home id), who does it ('Me', a person's name, "Tenant · Name",
   *  'A Pro') and how you're reminded (REMIND_BY, several) */
  property?: string;
  assignee?: string;
  remindBy?: string[];
  /** Review change: a safety task (smoke alarms, dryer vent…): warns before it's skipped or put off */
  safety?: boolean;
  priority?: TaskPriority;
  attachments?: TaskAttachment[];
  /** Review change (subtasks): the task it's a subtask of */
  parent?: string;
  created: string;
};

const signal = createSignal();
const stateKey = (fresh: boolean) => `hc-task-state${fresh ? '-new' : ''}`;
const customKey = (fresh: boolean) => `hc-custom-tasks${fresh ? '-new' : ''}`;
const allState = (fresh: boolean) => loadJson<Record<string, TaskState>>('session', stateKey(fresh), {});
const customTasks = (fresh: boolean) => loadJson<CustomTask[]>('session', customKey(fresh), []);
function patch(fresh: boolean, id: string, change: (s: TaskState) => TaskState) {
  const all = allState(fresh);
  saveJson('session', stateKey(fresh), { ...all, [id]: change(all[id] ?? {}) });
  signal.emit();
}
const withEntry = (s: TaskState, e: HistoryEntry): TaskState => ({ ...s, history: [e, ...(s.history ?? [])] });

/** Whether a repeat is over once this one is done or skipped: the next falls after its end date, or that makes its count */
const repeatEnds = (t: Task, next: string) => {
  const r = t.repeat;
  if (!r) return false;
  if (r.until && next > r.until) return true;
  return !!r.times && t.history.filter((h) => (h.what === 'Done' || h.what === 'Skipped') && h.date >= (r.since ?? '')).length + 1 >= r.times;
};
/** Mark done: a repeating task gets its next date (from today, or from its due date on a fixed schedule); a one-time task leaves the list */
export function completeTask(fresh: boolean, t: Task, stamp?: string, cost?: number) {
  if (stamp && (allState(fresh)[t.id]?.history ?? []).some((h) => h.stamp === stamp)) return;
  // Review change (subtasks): not while any of its subtasks is still open; a subtask is done once (it comes back with
  // its parent's next round, not on a repeat of its own)
  if (t.subtasksOpen > 0) return;
  if (t.parent && t.repeat) t = { ...t, repeat: null };
  markTaskDone(t.id);
  // Review change: the next time starts with no steps ticked
  const steps = allSteps(fresh);
  if (steps[t.id]) saveJson('session', stepsKey(fresh), { ...steps, [t.id]: [] });
  patch(fresh, t.id, (s) => {
    const next = t.repeat ? addRepeat(t.repeat.from === 'done' || !t.due ? TODAY : t.due, t.repeat) : s.due;
    // Review change: a repeat with an end stops once the next one would fall after it, or it's been done or skipped enough times
    const ended = !!t.repeat && repeatEnds(t, next as string);
    return withEntry({ ...s, due: ended ? t.due : next, snoozed: undefined, doneOnce: !t.repeat || ended, ended }, { date: TODAY, what: 'Done', by: you, stamp, project: t.project, cost, note: [cost != null && `Cost ${money(cost)}${t.amount != null && t.amount !== cost ? ` (expected ${money(t.amount)})` : ''}`, ended && 'Last one: the repeat has ended'].filter(Boolean).join(' · ') || undefined });
  });
  reopenRound(fresh, t);
}
/** Review change (subtasks): a repeating task's subtasks repeat with it: once it's done or skipped, they're open again,
 *  due on its next date (not when its repeat has just ended) */
function reopenRound(fresh: boolean, t: Task) {
  if (!t.repeat || !t.subtasks.length) return;
  const s = allState(fresh)[t.id] ?? {};
  if (s.ended || !s.due) return;
  for (const id of t.subtasks) patch(fresh, id, (x) => withEntry({ ...x, doneOnce: false, ended: false, due: s.due }, { date: TODAY, what: 'Reopened', by: 'HouseCue', note: `For the next ${t.title}` }));
}
/** Review change (subtasks): open a done subtask again (its tick on the parent's Subtasks taken off) */
export function reopenTask(fresh: boolean, t: Task) {
  patch(fresh, t.id, (s) => withEntry({ ...s, doneOnce: false, ended: false }, { date: TODAY, what: 'Reopened', by: you }));
}
/** Review change (subtasks): a subtask, from Add Subtask (the Add Task form); the parent's History notes it */
export function addSubtask(fresh: boolean, parent: Task, t: Omit<CustomTask, 'id' | 'created' | 'parent'>) {
  const id = addTask(fresh, { ...t, parent: parent.id });
  patch(fresh, parent.id, (s) => withEntry(s, { date: TODAY, what: 'Subtask added', by: you, note: `${refNumber('T', id)} · ${t.title}` }));
  return id;
}
/** Review change (subtasks): delete a subtask that's no longer needed, with what was saved for it; the parent's History
 *  notes it (links to it from other tasks drop off by themselves) */
export function deleteSubtask(fresh: boolean, parent: Task, t: Task) {
  const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== t.id));
  saveJson('session', customKey(fresh), customTasks(fresh).filter((x) => x.id !== t.id));
  saveJson('session', stateKey(fresh), without(allState(fresh)));
  saveJson('session', stepsKey(fresh), without(allSteps(fresh)));
  saveJson('session', stepFilesKey(fresh), without(allStepFiles(fresh)));
  saveJson('session', ownStepsKey(fresh), without(allOwnSteps(fresh)));
  patch(fresh, parent.id, (s) => withEntry(s, { date: TODAY, what: 'Subtask deleted', by: you, note: `${t.ref} · ${t.title}` }));
}
/** Skip this time: the next one follows the repeat */
export function skipTask(fresh: boolean, t: Task) {
  if (!t.repeat || !t.due) return;
  const repeat = t.repeat;
  const next = addRepeat(t.due!, repeat);
  const ended = repeatEnds(t, next);
  patch(fresh, t.id, (s) => withEntry({ ...s, due: ended ? t.due : next, snoozed: undefined, doneOnce: ended || s.doneOnce, ended }, { date: t.due!, what: 'Skipped', by: you, note: ended ? 'Last one: the repeat has ended' : undefined }));
  reopenRound(fresh, t);
}
/** Snooze this time by n days (from its due date, or from today when it's already due) */
export function snoozeTask(fresh: boolean, t: Task, days: number) {
  const base = t.snoozed ?? (t.due && t.due > TODAY ? t.due : TODAY);
  const until = addDays(base, days);
  patch(fresh, t.id, (s) => withEntry({ ...s, snoozed: until }, { date: TODAY, what: 'Snoozed', by: you, note: `${days === 1 ? '1 day' : `${days} days`}, to ${dayLabel(until)}` }));
  return until;
}
export function setSchedule(fresh: boolean, t: Task, due: string | null, repeat: Repeat | null, alerts?: string[]) {
  patch(fresh, t.id, (s) => withEntry({ ...s, due, repeat, snoozed: undefined, ended: false, doneOnce: false, ...(alerts !== undefined ? { alerts, remind: null } : {}) }, { date: TODAY, what: 'Schedule changed', by: you, note: `${due ? `Due ${dayLabel(due)}` : 'No due date'} · ${repeatLong(repeat, due)}` }));
}
export function setPriority(fresh: boolean, t: Task, priority: TaskPriority) {
  if (priority === t.priority) return;
  patch(fresh, t.id, (s) => withEntry({ ...s, priority }, { date: TODAY, what: 'Priority changed', by: you, note: `${t.priority} to ${priority}` }));
}
/** "Added manual.pdf" / "Removed 2 files" / "Replaced photo.jpg" (review change: logged in History) */
const filesNote = (before: TaskAttachment[], after: TaskAttachment[]) => {
  const added = after.filter((a) => !before.some((b) => b.id === a.id));
  const removed = before.filter((b) => !after.some((a) => a.id === b.id));
  const replaced = after.filter((a) => before.some((b) => b.id === a.id && (b.name !== a.name || b.url !== a.url)));
  const say = (verb: string, list: TaskAttachment[]) => (list.length === 1 ? `${verb} ${list[0].name}` : `${verb} ${list.length} files`);
  return [added.length && say('Added', added), removed.length && say('Removed', removed), replaced.length && say('Replaced', replaced)].filter(Boolean).join(' · ');
};
export function setAttachments(fresh: boolean, t: Task, attachments: TaskAttachment[]) {
  const note = filesNote(t.attachments, attachments);
  patch(fresh, t.id, (s) => (note ? withEntry({ ...s, attachments }, { date: TODAY, what: 'Files changed', by: you, note }) : { ...s, attachments }));
}
/** Review change: the task's notes, changed on its Notes & Files tab */
export function setNotes(fresh: boolean, t: Task, notes: string) {
  const next = notes.trim();
  if (next === (t.notes ?? '')) return;
  patch(fresh, t.id, (s) => withEntry({ ...s, notes: next }, { date: TODAY, what: 'Notes changed', by: you, note: next ? undefined : 'Cleared' }));
}
/** Review change: Edit Task (the Add Task pop-up, filled in): one save, each kind of change logged */
export type TaskEdit = {
  title: string;
  type: TaskType;
  system: string;
  icon: TaskIconKind;
  notes: string;
  attachments: TaskAttachment[];
  due: string | null;
  repeat: Repeat | null;
  remind?: number | null;
  priority: TaskPriority;
  /** Review change: a follow-up's and a reminder's own facts */
  waitingOn?: WaitingOn;
  followBy?: FollowBy;
  followWho?: FollowWho;
  about?: ReminderAbout;
  alerts?: string[];
  amount?: number | null;
  property?: string;
  assignee?: string;
  remindBy?: string[];
};
export function editTask(fresh: boolean, t: Task, e: TaskEdit) {
  const changed = [
    e.title !== t.title && 'name',
    e.type !== t.type && 'type',
    e.system !== t.system && 'appliance',
    e.waitingOn !== undefined && e.waitingOn !== t.waitingOn && 'what you’re waiting on',
    e.followBy !== undefined && e.followBy !== t.followBy && 'how to follow up',
    e.followWho !== undefined && e.followWho !== t.followWho && 'who follows up',
    e.about !== undefined && e.about !== t.about && 'what it’s about',
    e.alerts !== undefined && JSON.stringify([...e.alerts].sort()) !== JSON.stringify([...(t.alerts ?? [])].sort()) && (t.type === 'Reminder' ? 'alerts' : 'reminders'),
    e.amount !== undefined && (e.amount ?? undefined) !== t.amount && 'amount',
    e.property !== undefined && e.property !== t.property && 'property',
    e.assignee !== undefined && e.assignee !== (t.assignee ?? 'Me') && 'who does it',
    e.remindBy !== undefined && JSON.stringify(e.remindBy) !== JSON.stringify(t.remindBy ?? ['In the App']) && 'how you’re reminded',
  ].filter(Boolean) as string[];
  const notesChanged = e.notes.trim() !== (t.notes ?? '');
  const scheduleChanged = e.due !== t.due || JSON.stringify(e.repeat) !== JSON.stringify(t.repeat);
  const files = filesNote(t.attachments, e.attachments);
  patch(fresh, t.id, (s) => {
    let next: TaskState = { ...s, title: e.title, type: e.type, system: e.system, icon: e.icon, notes: e.notes.trim(), attachments: e.attachments, priority: e.priority };
    if (e.waitingOn !== undefined) next.waitingOn = e.waitingOn;
    if (e.followBy !== undefined) next.followBy = e.followBy;
    if (e.followWho !== undefined) next.followWho = e.followWho;
    if (e.about !== undefined) next.about = e.about;
    if (e.alerts !== undefined) next = { ...next, alerts: e.alerts, remind: null };
    if (e.amount !== undefined) next.amount = e.amount;
    if (e.property !== undefined) next.property = e.property;
    if (e.assignee !== undefined) next.assignee = e.assignee;
    if (e.remindBy !== undefined) next.remindBy = e.remindBy;
    if (scheduleChanged) next = { ...next, due: e.due, repeat: e.repeat, remind: e.remind, snoozed: undefined, ended: false, doneOnce: false };
    const entries: HistoryEntry[] = [
      changed.length > 0 && { date: TODAY, what: 'Edited' as const, by: you, note: `Changed the ${changed.join(', ')}` },
      notesChanged && { date: TODAY, what: 'Notes changed' as const, by: you, note: e.notes.trim() ? undefined : 'Cleared' },
      files && { date: TODAY, what: 'Files changed' as const, by: you, note: files },
      scheduleChanged && { date: TODAY, what: 'Schedule changed' as const, by: you, note: `${e.due ? `Due ${dayLabel(e.due)}` : 'No due date'} · ${repeatLong(e.repeat, e.due)}` },
      e.priority !== t.priority && { date: TODAY, what: 'Priority changed' as const, by: you, note: `${t.priority} to ${e.priority}` },
    ].filter(Boolean) as HistoryEntry[];
    return entries.reduce(withEntry, next);
  });
}

/* ---------- a task's steps, ticked off as you go (review change; saved for the visit, cleared when it's done) ---------- */

const stepsKey = (fresh: boolean) => `hc-task-steps${fresh ? '-new' : ''}`;
const allSteps = (fresh: boolean) => loadJson<Record<string, number[]>>('session', stepsKey(fresh), {});
export function useStepsDone(id: string) {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const done = allSteps(fresh)[id] ?? [];
  const save = (list: number[]) => {
    saveJson('session', stepsKey(fresh), { ...allSteps(fresh), [id]: list });
    signal.emit();
  };
  return { done, toggle: (i: number) => save(done.includes(i) ? done.filter((x) => x !== i) : [...done, i]), reset: () => save([]) };
}
/** Review change (task page): a photo, video or file on each step (e.g. the vent before and after), saved for the visit */
const stepFilesKey = (fresh: boolean) => `hc-task-step-files${fresh ? '-new' : ''}`;
const allStepFiles = (fresh: boolean) => loadJson<Record<string, Record<number, TaskAttachment[]>>>('session', stepFilesKey(fresh), {});
export function useStepFiles(id: string) {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const mine = allStepFiles(fresh)[id] ?? {};
  const set = (i: number, list: TaskAttachment[]) => {
    saveJson('session', stepFilesKey(fresh), { ...allStepFiles(fresh), [id]: { ...mine, [i]: list } });
    signal.emit();
  };
  const all = Object.entries(mine).flatMap(([i, list]) => list.map((a) => ({ step: Number(i), a })));
  return { of: (i: number) => mine[i] ?? [], set, all };
}
/**
 * Review change (follow-ups): a message sent to the pro from the task. It's logged, and the follow-up moves to 3 days on
 * (when to check back if there's no answer), unless it's already later
 */
export function nudgeTask(fresh: boolean, t: Task, pro: string) {
  const back = addDays(TODAY, 3);
  patch(fresh, t.id, (s) =>
    withEntry({ ...s, nudged: TODAY, ...(!t.due || t.due < back ? { due: back, snoozed: undefined } : {}) }, { date: TODAY, what: 'Messaged the pro', by: you, note: `Messaged ${pro}${!t.due || t.due < back ? ` · check back ${dayLabel(back)}` : ''}` }),
  );
}

/* ---------- your own steps (review change: any task can have them; a plan task's can be changed) ---------- */

const ownStepsKey = (fresh: boolean) => `hc-task-own-steps${fresh ? '-new' : ''}`;
const allOwnSteps = (fresh: boolean) => loadJson<Record<string, string[]>>('session', ownStepsKey(fresh), {});
/** A task's steps: yours when you've written or changed them, else the maintenance plan's */
export const taskSteps = (fresh: boolean, id: string): string[] => allOwnSteps(fresh)[id] ?? findPlanTask(id)?.steps ?? [];
/** How many are ticked, of how many ("2 of 5" on Tasks) */
export function stepsProgress(fresh: boolean, id: string) {
  const list = taskSteps(fresh, id);
  return { done: (allSteps(fresh)[id] ?? []).filter((i) => i < list.length).length, total: list.length };
}
/** Review change: the steps written in Add Task, for the task just added */
export function saveNewSteps(fresh: boolean, id: string, list: string[]) {
  const clean = list.map((x) => x.trim()).filter(Boolean);
  if (!clean.length) return;
  saveJson('session', ownStepsKey(fresh), { ...allOwnSteps(fresh), [id]: clean });
  signal.emit();
}
/** Saves the steps; ticks follow their step by its words, and the change is logged */
export function setTaskSteps(fresh: boolean, t: Task, list: string[]) {
  const before = taskSteps(fresh, t.id);
  const clean = list.map((x) => x.trim()).filter(Boolean);
  if (JSON.stringify(before) === JSON.stringify(clean)) return;
  const ticked = (allSteps(fresh)[t.id] ?? []).map((i) => before[i]).filter(Boolean);
  saveJson('session', ownStepsKey(fresh), { ...allOwnSteps(fresh), [t.id]: clean });
  saveJson('session', stepsKey(fresh), { ...allSteps(fresh), [t.id]: clean.map((x, i) => (ticked.includes(x) ? i : -1)).filter((i) => i >= 0) });
  const added = clean.filter((x) => !before.includes(x)).length;
  const removed = before.filter((x) => !clean.includes(x)).length;
  const note = [added && `${added} added`, removed && `${removed} removed`].filter(Boolean).join(' · ') || 'Reordered';
  patch(fresh, t.id, (s) => withEntry(s, { date: TODAY, what: 'Steps changed', by: you, note }));
}

/* ---------- what a linked document says (review change: a reminder shows it, and takes its date from it) ---------- */

export type DocFacts = { provider: string; number?: string; phone?: string; website?: string; ends?: string; amount?: string; needs?: string };
const DOC_FACTS: Record<string, DocFacts> = {
  insurance: { provider: 'Saguaro Mutual Insurance', number: 'HO-4471-2290-18', phone: '(602) 555-0144', website: 'saguaromutual.example.com', ends: '2027-01-15', amount: '$1,840 a year' },
  'wh-warranty': { provider: 'Rheem', number: 'RW-77310-4415', phone: '(800) 555-0123', ends: '2026-06-30' },
  'dishwasher-warranty': { provider: 'Bosch Home Appliances', number: 'BSH-2219-0457', phone: '(800) 555-0178', ends: '2027-02-10' },
  'srp-rebate': { provider: 'SRP', phone: '(602) 555-0190', website: 'srpnet.example.com/rebates', ends: '2027-03-31', amount: '$400 back', needs: 'The AHRI certificate' },
  'rheem-rebate': { provider: 'Rheem', phone: '(800) 555-0123', website: 'rheem.example.com/rebates', ends: '2027-06-30', amount: '$150 back', needs: 'Proof of purchase' },
};
/** The facts of a document or budget item a task links to, when we know them */
export const docFacts = (l: TaskLink): DocFacts | undefined => (l.kind === 'Document' || l.kind === 'Budget item' ? DOC_FACTS[l.id] : undefined);

export function setTaskOff(fresh: boolean, t: Task, off: boolean) {
  patch(fresh, t.id, (s) => withEntry({ ...s, off }, { date: TODAY, what: off ? 'Turned off' : 'Turned on', by: you }));
}
/** Review change: `title` is this task's, for the other task's History when two tasks are linked (a link between tasks
 *  shows on both, and unlinking either side takes it off both) */
export function linkTask(fresh: boolean, id: string, link: TaskLink, title?: string) {
  patch(fresh, id, (s) => withEntry({ ...s, links: [...(s.links ?? []).filter((l) => linkKey(l) !== linkKey(link)), { ...link, added: true }], unlinked: (s.unlinked ?? []).filter((k) => k !== linkKey(link)) }, { date: TODAY, what: 'Linked', by: you, note: linkLabel(link) }));
  if (link.kind === 'Task')
    patch(fresh, link.id, (s) => withEntry({ ...s, unlinked: (s.unlinked ?? []).filter((k) => k !== `Task:${id}`) }, { date: TODAY, what: 'Linked', by: you, note: [refNumber('T', id), title].filter(Boolean).join(' · ') }));
}
export function unlinkTask(fresh: boolean, id: string, link: TaskLink, title?: string) {
  patch(fresh, id, (s) => withEntry({ ...s, links: (s.links ?? []).filter((l) => linkKey(l) !== linkKey(link)), unlinked: [...(s.unlinked ?? []), linkKey(link)] }, { date: TODAY, what: 'Unlinked', by: you, note: linkLabel(link) }));
  if (link.kind === 'Task')
    patch(fresh, link.id, (s) =>
      withEntry({ ...s, links: (s.links ?? []).filter((l) => !(l.kind === 'Task' && l.id === id)), unlinked: [...(s.unlinked ?? []).filter((k) => k !== `Task:${id}`), `Task:${id}`] }, { date: TODAY, what: 'Unlinked', by: you, note: [refNumber('T', id), title].filter(Boolean).join(' · ') }),
    );
}
export function addTask(fresh: boolean, t: Omit<CustomTask, 'id' | 'created'>) {
  const id = `task-${Date.now()}`;
  saveJson('session', customKey(fresh), [...customTasks(fresh), { ...t, id, created: TODAY }]);
  signal.emit();
  return id;
}

/* ---------- the list ---------- */

const STATUS_TONE: Record<TaskStatus, Task['tone']> = {
  'To do': 'info',
  'Due soon': 'warning',
  Overdue: 'danger',
  Snoozed: 'neutral',
  'Getting quotes': 'info',
  'With a pro': 'success',
  Someday: 'neutral',
  'Turned off': 'neutral',
};
function statusOf(t: Pick<Task, 'off' | 'project' | 'links' | 'snoozed' | 'due'>): TaskStatus {
  if (t.off) return 'Turned off';
  // Review change: asking for quotes isn't having a pro yet
  if (t.project?.kind === 'Project' || t.links.some((l) => l.kind === 'Service plan')) return 'With a pro';
  if (t.project) return 'Getting quotes';
  if (t.snoozed && t.snoozed > TODAY) return 'Snoozed';
  if (!t.due) return 'Someday';
  if (t.due < TODAY) return 'Overdue';
  if (daysBetween(TODAY, t.due) <= 14) return 'Due soon';
  return 'To do';
}
/** The date the list shows and sorts by: the snooze, else the due date */
export const shownDue = (t: Task) => (t.snoozed && t.snoozed > TODAY ? t.snoozed : t.due);

const planDue = (p: PlanTask) => iso(new Date(yearOf(p.month), MONTH_INDEX[p.month], p.day));
const seasonal = (title: string) => /winter|summer|season|fan|smoke|irrigation|watering/i.test(title);

/** Every task for the homeowner, with what's saved this visit applied; `tasks` leaves out the one-time tasks that are done */
export function useTasks() {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const { allTasks } = usePlanTasks();
  const { jobs } = useOwnerJobs();
  const state = allState(fresh);

  // Review change: a linked quote reads as its project once a vendor is chosen (and as a quote again if it's reopened)
  const isRecord = (l: TaskLink) => l.kind === 'Quote' || l.kind === 'Project';
  const liveLink = (l: TaskLink): TaskLink => {
    // A renamed room keeps its links, under its name now
    if (l.kind === 'Room') return ((r) => (r ? { ...roomLink(r, fresh), added: l.added } : l))(loadRooms(fresh).find((r) => r.id === l.id));
    if (!isRecord(l)) return l;
    const own = jobs.find((j) => j.id === l.id);
    return own ? ownerProject(own) : QUOTE_REQUESTS.some((r) => r.id === l.id) ? requestLink(l.id) : l;
  };

  const build = (base: {
    id: string;
    title: string;
    icon: TaskIconKind;
    glyph?: Task['glyph'];
    type: TaskType;
    source: TaskSource;
    system: string;
    kind?: Task['kind'];
    due: string | null;
    repeat: Repeat | null;
    safety?: boolean;
    links: TaskLink[];
    history?: HistoryEntry[];
    notes?: string;
    remind?: number | null;
    waitingOn?: WaitingOn;
    followBy?: FollowBy;
    followWho?: FollowWho;
    about?: ReminderAbout;
    alerts?: string[];
    amount?: number;
    property?: string;
    assignee?: string;
    remindBy?: string[];
    priority?: TaskPriority;
    attachments?: TaskAttachment[];
    parent?: string;
  }): Task => {
    const s = state[base.id] ?? {};
    // One that was cancelled (or came back as this task, Convert to Task) stays linked, but the work is yours again
    const own = jobs.filter((j) => j.task === base.id);
    const job = own.find((j) => !getProjectState(j.id).cancelled);
    const project = job && ownerProject(job);
    const system = s.system ?? base.system;
    const appliance = system ? applianceLink(system, fresh) : undefined;
    const links = [...(appliance ? [appliance] : []), ...base.links, ...own.map(ownerProject), ...(s.links ?? [])].map(liveLink).filter(
      (l, i, all) => !(s.unlinked ?? []).some((k) => k === linkKey(l) || (isRecord(l) && k.split(':')[1] === l.id)) && all.findIndex((x) => linkKey(x) === linkKey(l)) === i,
    );
    const due = s.due !== undefined ? s.due : base.due;
    const repeat = s.repeat !== undefined ? s.repeat : base.repeat;
    const snoozed = s.snoozed && s.snoozed > TODAY ? s.snoozed : undefined;
    const draft = { off: !!s.off, project: project && job!.stage !== 'draft' ? project : undefined, links, snoozed, due };
    const status = statusOf(draft);
    return {
      ...base,
      title: s.title ?? base.title,
      type: s.type ?? base.type,
      system,
      icon: s.icon ?? base.icon,
      // An edited type gets its own glyph (a chat for a follow-up, a bell for a reminder)
      glyph: s.type ? (s.type === 'Follow-up' ? 'chat' : s.type === 'Reminder' ? 'notification' : system ? undefined : 'tasks') : base.glyph,
      notes: s.notes !== undefined ? s.notes || undefined : base.notes,
      ref: refNumber('T', base.id),
      due,
      repeat,
      snoozed,
      off: !!s.off,
      done: !!s.doneOnce && (!repeat || !!s.ended || !!base.parent),
      ended: !!s.ended,
      remind: null,
      waitingOn: s.waitingOn ?? base.waitingOn,
      followBy: s.followBy ?? base.followBy,
      followWho: s.followWho ?? base.followWho,
      nudged: s.nudged,
      about: s.about ?? base.about,
      // An older Remind Me (days before) reads as one alert; a task or follow-up with none is reminded 1 day before (no None)
      alerts: (s.alerts ?? base.alerts ?? ((r) => (r != null ? [r] : (s.type ?? base.type) === 'Reminder' ? undefined : ['1d']))(s.remind !== undefined ? s.remind : base.remind))?.map(alertCode),
      amount: s.amount !== undefined ? (s.amount ?? undefined) : base.amount,
      property: s.property ?? base.property,
      assignee: s.assignee ?? base.assignee,
      remindBy: s.remindBy ?? base.remindBy,
      priority: s.priority ?? base.priority ?? (base.safety ? 'High' : 'Normal'),
      attachments: s.attachments ?? base.attachments ?? [],
      status,
      tone: STATUS_TONE[status],
      safety: !!base.safety,
      links,
      // A request that's still a draft is only a link: Request Quotes stays offered and opens it again
      project: draft.project,
      subtasks: [],
      subtasksOpen: 0,
      // Newest first; on the same day, the latest change first (as saved)
      history: [...(s.history ?? []), ...(base.history ?? [])].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    };
  };

  const upkeep = allTasks.map((p) => {
    const d = findPlanTask(p.id) ?? planTaskDetails[p.id];
    const sample = SAMPLE[p.id] ?? {};
    const from = sample.from ?? (seasonal(p.title) ? 'fixed' : 'done');
    const system = (d?.item ?? p.meta).split(' · ')[0];
    return build({
      id: p.id,
      title: p.title,
      icon: p.icon,
      type: 'Upkeep',
      source: sample.source ?? 'Maintenance plan',
      system,
      kind: d?.kind,
      due: planDue(p),
      repeat: d ? parseRepeat(d.due, from) : null,
      safety: sample.safety ?? /smoke|carbon|dryer vent|relief valve|gfci/i.test(p.title),
      links: sample.links ?? [],
      history: sample.history,
    });
  });
  const extras = [...(fresh ? [] : SAMPLE_EXTRAS), ...customTasks(fresh)].map((c) =>
    build({ ...c, glyph: c.type === 'Follow-up' ? 'chat' : c.type === 'Reminder' ? 'notification' : c.system ? undefined : 'tasks', history: 'created' in c ? [{ date: (c as CustomTask).created, what: 'Added' as const, by: you }] : c.history }),
  );
  // Review change: links between tasks show on both (the other task's, unless it was unlinked there), with each task's
  // name and date as they are now; a link to a task that's gone drops off
  const built = [...upkeep, ...extras];
  const byId = new Map(built.map((t) => [t.id, t]));
  const linksTo = (target: string) => built.filter((o) => o.id !== target && o.links.some((l) => l.kind === 'Task' && l.id === target));
  const withTasks = built.map((t) => {
    const own = t.links.filter((l) => l.kind !== 'Task' || byId.has(l.id)).map((l) => (l.kind === 'Task' ? { ...taskLinkOf(byId.get(l.id)!), added: l.added } : l));
    const back = linksTo(t.id)
      .map(taskLinkOf)
      .filter((l) => !(state[t.id]?.unlinked ?? []).includes(linkKey(l)) && !own.some((x) => linkKey(x) === linkKey(l)));
    return own.length === t.links.length && !back.length && !t.links.some((l) => l.kind === 'Task') ? t : { ...t, links: [...own, ...back] };
  });
  // Review change (subtasks): each task's subtasks, oldest first, and how many are still open
  const withSubs = withTasks.map((t) => {
    const kids = withTasks.filter((k) => k.parent === t.id);
    return kids.length ? { ...t, subtasks: kids.map((k) => k.id), subtasksOpen: kids.filter((k) => !k.done).length } : t;
  });
  const all = withSubs.sort((a, b) => {
    // Turned off last, then by the date shown (Someday after the dated ones)
    if (a.off !== b.off) return a.off ? 1 : -1;
    const x = shownDue(a) ?? '9999';
    const y = shownDue(b) ?? '9999';
    return x < y ? -1 : x > y ? 1 : a.title.localeCompare(b.title);
  });
  const tasks = all.filter((t) => !t.done);
  const thisYear = (what: HistoryWhat) => all.reduce((n, t) => n + t.history.filter((h) => h.what === what && h.date.startsWith('2026')).length, 0);
  const stats = {
    done: thisYear('Done'),
    skipped: thisYear('Skipped'),
    snoozed: tasks.filter((t) => t.status === 'Snoozed').length,
    withPro: tasks.filter((t) => t.status === 'With a pro').length,
    dueThisMonth: tasks.filter((t) => !t.off && shownDue(t)?.startsWith(TODAY.slice(0, 7))).length,
  };
  return { fresh, all, tasks, stats };
}

/** One task by id (the task page) */
export function useTask(id: string | null) {
  const { all, fresh } = useTasks();
  return { task: all.find((t) => t.id === id), fresh };
}

/** For the Add task form */
export const SYSTEM_NAMES = (fresh: boolean) => homeItemsFor(fresh).map((i) => i.name);
export const iconForSystem = (name: string, fresh: boolean): TaskIconKind =>
  (homeItemsFor(fresh).find((i) => i.name === name)?.icon as TaskIconKind | undefined) ?? (homeItems.find((i) => i.name === name)?.icon as TaskIconKind | undefined) ?? 'wrench';
