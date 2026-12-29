import { PRO_NAME } from '../../standing/store';
import type { Project } from './_project-data';
import { getProjectState, type ProjectState, type ProjectVisit } from './_project-state';
import { proSays, record, youSay } from './_project-watch';
import { savedVisits, toCome, type Visit } from './_visits';

/**
 * Review change (the schedule on Plan): what each side does with the visits. Asking for one, or for a new time, goes to the
 * other side in Messages; it's booked once they say yes. With a vendor who isn't on HouseCue there's nobody to ask, so
 * what you put in is what's booked. Every change writes a line to the project's Activity.
 */
export type Side = 'you' | 'pro';
type Change = (s: ProjectState) => ProjectState;

let n = 0;
const newId = () => `visit-${Date.now()}-${n++}`;
const CARD = 'Visa ending 4242';
const visits = (p: Project, f: (list: ProjectVisit[]) => ProjectVisit[]): Change => (s) => ({ ...s, visits: f(savedVisits(p.id, s)) });
const one = (p: Project, id: string, f: (v: ProjectVisit) => ProjectVisit) => visits(p, (list) => list.map((v) => (v.id === id ? f(v) : v)));
/** "the visit", or the one it is when there are more */
const named = (v: Visit) => (v.id === 'first' ? 'the visit' : `“${v.what}”`);
const sentence = (s?: string) => (s?.trim() ? `${s.trim().replace(/([^.!?])$/, '$1.')} ` : '');
const says = (p: Project, by: Side, title: string, words: string, f: Change) => (by === 'you' ? youSay(p, title, words, f) : proSays(p, title, words, f));

/** Where the first visit's time is kept */
const firstAt = (p: Project, when: string): Change => (s) => ({
  ...s,
  late: undefined,
  asked: undefined,
  checkin: undefined,
  movedFrom: p.visit && p.visit.when !== when ? (s.movedFrom ?? p.visit.when) : s.movedFrom,
  booked: { when, method: s.booked?.method ?? CARD },
});

/** A sample pro says yes after a moment; Copperwick answers from their side (V12) */
function answerSoon(p: Project, v: Visit) {
  if (p.pro?.name === PRO_NAME && p.stage !== 'done') return;
  const when = v.ask!.when;
  window.setTimeout(() => {
    const s = getProjectState(p.id);
    const now = v.id === 'first' ? s.asked : savedVisits(p.id, s).map((x) => (x.id !== v.id ? undefined : x.state === 'asked' ? { when: x.when, by: x.by } : x.ask)).find(Boolean);
    if (now?.by === 'you' && now.when === when) agree(p, v, 'pro');
  }, 2500);
}

/** Asks for one or more visits. Returns what to say */
export function askVisits(p: Project, by: Side, list: { what: string; when: string; section?: string; fix?: boolean }[]): string {
  const added = list.map((x): ProjectVisit => ({ ...x, id: newId(), state: p.outside ? 'set' : 'asked', by }));
  const lines = added.map((v) => `${v.what}, ${v.when}`).join('; ');
  if (p.outside) {
    record(p, { by, title: `Added a visit: ${added[0].what}`, detail: added[0].when }, visits(p, (x) => [...x, ...added]));
    return `Visit added for ${added[0].when}.`;
  }
  const many = added.length > 1;
  says(p, by, many ? `Asked for ${added.length} more visits` : `Asked for a visit: ${added[0].what}`, by === 'you' ? `Could you come for this? ${lines}.` : added[0].fix ? `We’d like to come back and put it right: ${added[0].when}. No charge. Does that work for you?` : `We’ll need ${many ? 'more visits' : 'another visit'}: ${lines}. Does that work for you?`, (s) => ({ ...visits(p, (x) => [...x, ...added])(s), checkin: added[0].fix && s.checkin === 'asked' ? 'answered' : s.checkin }));
  if (by === 'you') added.forEach((v) => answerSoon(p, { ...v, status: 'Asked', ask: { when: v.when, by }, isNew: true } as Visit));
  return `Asked. ${many ? 'They’re' : 'It’s'} booked once ${by === 'you' ? (p.pro?.name ?? 'the pro') : 'the homeowner'} says yes.`;
}

/** Asks for a new time (or answers a time they asked for with another). Returns what to say */
export function askTime(p: Project, v: Visit | undefined, by: Side, when: string, why?: string): string {
  // Nothing booked to move, or nobody to ask
  if (!v || p.outside) {
    if (!v || v.id === 'first') record(p, { by, title: v ? 'Changed the visit time' : 'Set the visit time', detail: when }, firstAt(p, when));
    else record(p, { by, title: `Changed the time of ${named(v)}`, detail: when }, one(p, v.id, (x) => ({ ...x, when, was: x.when === when ? x.was : (x.was ?? x.when) })));
    return `Visit set for ${when}.`;
  }
  const put: Change =
    v.id === 'first'
      ? (s) => ({ ...s, late: by === 'pro' ? { when, why: why ?? '' } : undefined, asked: by === 'you' ? { when, why, by } : undefined })
      : one(p, v.id, (x) => (x.state === 'asked' ? { ...x, when, by, why } : { ...x, ask: { when, why, by } }));
  const back = v.ask && v.ask.by !== by;
  says(p, by, back ? `Offered another time for ${named(v)}` : `Asked for a new time for ${named(v)}`, `${sentence(why)}${back ? `${v.ask!.when} doesn’t work. ` : ''}Could ${by === 'you' ? 'you' : 'we'} come ${when}${v.id === 'first' ? '' : ` for ${named(v)}`}${v.isNew ? '' : back ? '' : ' instead'}?`, put);
  if (by === 'you') answerSoon(p, { ...v, ask: { when, why, by } });
  return `Asked for ${when}. ${v.isNew ? 'It isn’t booked' : 'The time stays as it is'} until ${by === 'you' ? (p.pro?.name ?? 'the pro') : 'the homeowner'} says yes.`;
}

/** Yes to the time the other side asked for */
export function agree(p: Project, v: Visit, by: Side): string {
  const when = v.ask!.when;
  const put = v.id === 'first' ? firstAt(p, when) : one(p, v.id, (x) => ({ ...x, state: 'set', when, was: x.state === 'set' && x.when !== when ? (x.was ?? x.when) : x.was, ask: undefined, why: undefined }));
  says(p, by, v.isNew ? `Agreed to a visit: ${v.what}` : `Agreed to a new time for ${named(v)}`, `${when} works${v.id === 'first' ? '' : ` for ${named(v)}`}. ${by === 'you' ? 'See you then.' : 'We’ll see you then.'}`, put);
  return v.isNew ? `Visit booked for ${when}.` : `The visit is now ${when}.`;
}

/** No to it: a new visit is dropped; one that's booked keeps its time */
export function refuse(p: Project, v: Visit, by: Side): string {
  const put: Change = v.id === 'first' ? (s) => ({ ...s, late: undefined, asked: undefined }) : v.isNew ? visits(p, (l) => l.filter((x) => x.id !== v.id)) : one(p, v.id, (x) => ({ ...x, ask: undefined }));
  says(p, by, v.isNew ? `Said no to a visit: ${v.what}` : `Kept the time of ${named(v)}`, v.isNew ? `${by === 'you' ? 'I don’t need' : 'We can’t come for'} ${named(v)} on ${v.ask!.when}.` : `${v.ask!.when} doesn’t work. Can we keep ${v.when}?`, put);
  return v.isNew ? 'They know. It won’t be booked.' : `The visit stays at ${v.when}.`;
}
/** Takes back what you asked for */
export function takeBack(p: Project, v: Visit, by: Side): string {
  const put: Change = v.id === 'first' ? (s) => ({ ...s, late: undefined, asked: undefined }) : v.isNew ? visits(p, (l) => l.filter((x) => x.id !== v.id)) : one(p, v.id, (x) => ({ ...x, ask: undefined }));
  says(p, by, v.isNew ? `Took back a visit: ${v.what}` : `Took back the new time for ${named(v)}`, v.isNew ? `Never mind ${v.when}. ${by === 'you' ? 'I don’t need' : 'We don’t need'} ${named(v)} after all.` : `Never mind the new time. ${v.when} is still good.`, put);
  return v.isNew ? 'Taken back.' : `Taken back. The visit stays at ${v.when}.`;
}

/** Calls off a visit after the first. The first is the job itself (Cancel the Visit) */
export function cancelVisit(p: Project, v: Visit, by: Side): string {
  says(p, by, `Cancelled a visit: ${v.what}`, `${by === 'you' ? 'I’ve' : 'We’ve'} cancelled ${named(v)} on ${v.when}. The rest stays as it is.`, visits(p, (l) => l.filter((x) => x.id !== v.id)));
  return 'Visit cancelled. The rest stays as it is.';
}
/** What it's for, and its section: no need to ask */
export const describeVisit = (p: Project, v: Visit, by: Side, what: string, section?: string) => record(p, { by, title: `Changed what a visit is for: ${what}`, detail: v.when }, one(p, v.id, (x) => ({ ...x, what, section })));

/* ---------------- On the day (the pro, V12) ---------------- */

/** Done for the day, with more visits to come */
export function endVisit(p: Project, v: Visit) {
  const next = toCome(p).find((x) => x.id !== v.id);
  record(p, { by: 'pro', title: v.id === 'first' ? 'Finished the first visit' : `Finished a visit: ${v.what}`, detail: next && `Back ${next.when}` }, (s) => ({ ...s, visitsDone: [...(s.visitsDone ?? []), v.id], visitHere: undefined }));
}
export const startVisit = (p: Project, v: Visit) => record(p, { by: 'pro', title: `Arrived for ${named(v)}` }, (s) => ({ ...one(p, v.id, (x) => ({ ...x, ask: undefined }))(s), visitsDone: [...new Set([...(s.visitsDone ?? []), 'first'])], visitHere: v.id }));
