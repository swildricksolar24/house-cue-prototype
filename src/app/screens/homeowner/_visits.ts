import { SAMPLE_BUSY, type HomeTimes } from '../../prototype/availability';
import type { Project } from './_project-data';
import type { ProjectState, ProjectVisit, VisitAsk } from './_project-state';

/**
 * Review change (the schedule on Plan): a project's visits. The first is the one it was booked with (`p.visit`); the rest
 * are kept beside it (`mine.visits`), each with what it's for and the section of the work it's part of. Either side can
 * ask for a visit or a new time, and nothing moves until the other says yes. What each side does is in _visit-actions.ts,
 * the card in _project-schedule.tsx.
 */

const TODAY = '2026-11-18';
const DAY = 86_400_000;
export const TODAY_AT = Date.parse(`${TODAY}T00:00Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Thu Nov 20, 8–10 AM" with the weekday that day really has: a schedule can't have it wrong */
export const realDay = (s: string) =>
  s.replace(/\b(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)(,?) (Nov|Dec) (\d{1,2})\b/g, (_, comma: string, m: string, d: string) => `${WEEKDAYS[new Date(Date.UTC(2026, MONTHS.indexOf(m), Number(d))).getUTCDay()]}${comma} ${m} ${d}`);

/** The day in a visit's words, at midnight UTC: "Fri, Nov 20, 8–10 AM", "Today", "Done yesterday" */
export function dayOf(when?: string): number | undefined {
  if (!when) return undefined;
  if (/today|on site|just now/i.test(when)) return TODAY_AT;
  if (/yesterday/i.test(when)) return TODAY_AT - DAY;
  if (/tomorrow/i.test(when)) return TODAY_AT + DAY;
  const m = when.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* (\d{1,2})\b(?:, (\d{4}))?/);
  return m ? Date.UTC(m[3] ? Number(m[3]) : 2026, MONTHS.indexOf(m[1]), Number(m[2])) : undefined;
}
/** Its hours: "8–10 AM" is 8 to 10; none when it has no time */
export function hoursOf(when?: string): { from?: number; to?: number } {
  const text = when ?? '';
  const at = (h: string, m: string | undefined, half: string) => (Number(h) % 12) + (/pm/i.test(half) ? 12 : 0) + (m === '30' ? 0.5 : 0);
  const range = text.match(/\b(\d{1,2})(?::(\d\d))?\s*(AM|PM)?\s*[–-]\s*(\d{1,2})(?::(\d\d))?\s*(AM|PM)\b/i);
  if (range) return { from: at(range[1], range[2], range[3] ?? range[6]), to: at(range[4], range[5], range[6]) };
  const one = text.match(/\b(\d{1,2})(?::(\d\d))?\s*(AM|PM)\b/i);
  return one ? { from: at(one[1], one[2], one[3]) } : {};
}
export const isoOf = (day: number) => new Date(day).toISOString().slice(0, 10);
/** "Fri, Nov 20" */
export const dayLabelOf = (day: number) => {
  const d = new Date(day);
  return `${WEEKDAYS[d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
const clock = (h: number, half: boolean) => `${Math.floor(h) % 12 || 12}${h % 1 ? ':30' : ''}${half ? (h >= 12 ? ' PM' : ' AM') : ''}`;
/** "Fri, Nov 20, 8–10 AM" */
export const whenLabel = (day: number, from: number, to: number) => `${dayLabelOf(day)}, ${clock(from, from < 12 !== to < 12)}–${clock(to, true)}`;
/** A day's visits come after this many days, never on a Sunday */
export function daysAfter(day: number, n: number) {
  const at = day + n * DAY;
  return new Date(at).getUTCDay() === 0 ? at + DAY : at;
}

/* ---------------- What's booked ---------------- */

/** A second visit on a sample project */
const SAMPLE_VISITS: Record<string, ProjectVisit[]> = {
  'ra-front-door': [{ id: 'final', when: 'Thu, Nov 19, 8–10 AM', what: 'Seal the Edge and Final Fit', section: 'edge', state: 'set' }],
};
/** Every visit but the first, as saved */
export const savedVisits = (id: string, s: ProjectState): ProjectVisit[] => s.visits ?? SAMPLE_VISITS[id] ?? [];

export type Visit = {
  id: string;
  when: string;
  day?: number;
  what: string;
  /** The section's name */
  section?: string;
  status: 'Asked' | 'Booked' | 'On the Way' | 'On Site' | 'Done' | 'Missed';
  was?: string;
  /** Waiting for an answer: the time asked for, and who asked. On a new visit it's the visit itself */
  ask?: VisitAsk;
  /** Not booked at all until they say yes */
  isNew?: boolean;
  fix?: boolean;
};

/** All of them, in date order; none before there's a pro, or once it's called off */
export function visitsOf(p: Project): Visit[] {
  if (!p.pro || p.phase < 2) return [];
  const s = p.mine;
  const done = s.visitsDone ?? [];
  // Reported before they finished: the visits still to come aren't done
  const over = p.phase >= 4 || (p.stage === 'disputed' && p.scope.length > 0 && p.scope.every((x) => x.proDone));
  const out: Visit[] = [];
  if (p.visit) {
    const when = p.visit.when.replace(/^On site since /, 'Today, from ').replace(/^(Done|Paid|Fixed|Confirmed) /i, '');
    out.push({
      id: 'first',
      when: when[0].toUpperCase() + when.slice(1),
      day: dayOf(p.visit.when),
      what: p.visit.kind === 'Upkeep' ? 'Upkeep Visit' : savedVisits(p.id, s).some((v) => !v.fix) ? 'Start the Work' : 'The Work',
      status: over || done.includes('first') || (s.visitHere && s.visitHere !== 'first') ? 'Done' : p.stage === 'needs-access' ? 'Missed' : p.phase === 3 ? 'On Site' : s.work?.way ? 'On the Way' : 'Booked',
      was: p.visit.was,
      ask: p.phase > 2 ? undefined : s.late ? { when: s.late.when, why: s.late.why, by: 'pro' } : s.asked,
    });
  }
  for (const v of savedVisits(p.id, s)) {
    const isNew = v.state === 'asked';
    const past = done.includes(v.id) || (v.fix ? !!(s.saysFixed || s.fixed) : over);
    // Never agreed, and the work is done without it
    if (isNew && past) continue;
    out.push({
      id: v.id,
      when: v.when,
      day: dayOf(v.when),
      what: v.what,
      section: p.sections.find((x) => x.id === v.section)?.name,
      status: isNew ? 'Asked' : past ? 'Done' : s.visitHere === v.id ? 'On Site' : 'Booked',
      was: v.was,
      ask: isNew ? { when: v.when, why: v.why, by: v.by ?? 'pro' } : past ? undefined : v.ask,
      isNew,
      fix: v.fix,
    });
  }
  return out.sort((a, b) => (a.day ?? Infinity) - (b.day ?? Infinity) || (hoursOf(a.when).from ?? 0) - (hoursOf(b.when).from ?? 0));
}

const BOOKED: Visit['status'][] = ['Booked', 'On the Way', 'On Site', 'Missed'];
/** Agreed, and not over yet */
export const toCome = (p: Project) => visitsOf(p).filter((v) => BOOKED.includes(v.status));
/** The one to show in a single line: under way or next, else the last */
export const nextVisit = (p: Project): Visit | undefined => toCome(p)[0] ?? visitsOf(p).filter((v) => !v.isNew).pop();
/** "Visit 2 of 3", once there's more than one */
export function visitCount(p: Project, v?: Visit): string | undefined {
  const all = visitsOf(p).filter((x) => !x.isNew);
  return v && all.length > 1 && all.some((x) => x.id === v.id) ? `Visit ${all.findIndex((x) => x.id === v.id) + 1} of ${all.length}` : undefined;
}
/** Asked by the pro, and yours to answer; or the other way round */
export const askedOf = (p: Project, side: 'you' | 'pro') => visitsOf(p).filter((v) => v.ask && v.ask.by !== side);
/** The id of what it asks you, new when the time changes, so one you ignored comes back */
export const visitAskId = (v: Visit) => (v.id === 'first' ? `late:${v.ask!.when}` : `visit:${v.id}:${v.ask!.when}`);

/** The work has started and they've gone until the next visit: the one they come back for */
export function backOn(id: string, stage: Project['stage'], s: ProjectState): ProjectVisit | undefined {
  if (stage !== 'in-progress' || s.visitHere || !s.visitsDone?.length) return undefined;
  return savedVisits(id, s)
    .filter((v) => v.state === 'set' && !v.fix && !s.visitsDone!.includes(v.id))
    .sort((a, b) => (dayOf(a.when) ?? 0) - (dayOf(b.when) ?? 0))[0];
}

/** Until the job is over, or when something came back */
export const canVisit = (p: Project) => !!p.pro && (p.phase === 2 || p.phase === 3 || p.stage === 'disputed' || (p.stage === 'done' && !p.outside && !!p.mine.cameBack));

/* ---------------- When you're home ---------------- */

/** Whether a time falls inside the ones you said; undefined when you didn't say, or it has no hours */
export function isHome(t: HomeTimes | undefined, day?: number, hours: { from?: number; to?: number } = {}): boolean | undefined {
  if (!t || day === undefined || hours.from === undefined) return undefined;
  const from = hours.from;
  const to = hours.to ?? from + 1;
  const dow = new Date(day).getUTCDay() || 7;
  const inside = (s: { from: number; to: number }) => from >= s.from && to <= s.to;
  if (t.mode === 'calendar') return t.hours.days.includes(dow) && inside(t.hours) && !(SAMPLE_BUSY[dow] ?? []).some(([a, b]) => from < b && to > a);
  if (!t.weekly.some((s) => s.days.length) && !t.dates.length) return undefined;
  return t.weekly.some((s) => s.days.includes(dow) && inside(s)) || t.dates.some((s) => s.day === isoOf(day) && inside(s));
}

export const WINDOWS: [number, number][] = [
  [8, 10],
  [10, 12],
  [13, 15],
  [15, 17],
  [8, 17],
];
/** The next few two-hour windows you're home for, one a day; any weekday morning when you didn't say */
export function timesThatFit(t: HomeTimes | undefined, after: number, taken: (day: number, from: number, to: number) => boolean, n = 3): { day: number; from: number; to: number }[] {
  const out: { day: number; from: number; to: number }[] = [];
  for (let day = Math.max(after, TODAY_AT) + DAY, i = 0; i < 21 && out.length < n; day += DAY, i++) {
    const dow = new Date(day).getUTCDay();
    const w = WINDOWS.slice(0, 4).find(([from, to]) => !taken(day, from, to) && (isHome(t, day, { from, to }) ?? (dow > 0 && dow < 6)));
    if (w) out.push({ day, from: w[0], to: w[1] });
  }
  return out;
}
