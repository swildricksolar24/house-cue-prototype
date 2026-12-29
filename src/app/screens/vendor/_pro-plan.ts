import { useSyncExternalStore } from 'react';
import { plural } from '../../format';
import { scopeFor, setProjectState, type Project } from '../homeowner/_project-data';
import type { PlanStep, PrepItem, ProPlan, WorkSection } from '../homeowner/_project-state';
import { placed, splitError } from '../homeowner/_sections';
import { askVisits } from '../homeowner/_visit-actions';
import { canVisit, dayOf, daysAfter, hoursOf, visitsOf, whenLabel } from '../homeowner/_visits';
import { canSplit, prepOf, proposeSplit, record, suggestedPrep as prepSuggested } from '../homeowner/_project-watch';

/**
 * Review change (the plan both sides share): what the pro changes on a job's plan, visit prep and work checklist
 * (_pro-live-job.tsx), kept on the homeowner's project, and the pro's job templates: the three lists saved under a name to
 * use on the next job of that kind (Jobs, Job Templates: _pro-templates.tsx). Every change writes a line to the project's
 * Activity. What was agreed in the quote stays as agreed: the pro adds to it, and asks for more when it costs more.
 */

let n = 0;
const newId = (kind: string) => `${kind}-${Date.now()}-${n++}`;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Swaps a row with the one above it */
export const up = <T,>(list: T[], i: number): T[] => (i > 0 ? list.map((x, k) => (k === i - 1 ? list[i] : k === i ? list[i - 1] : x)) : list);

/* ---------------- One job ---------------- */

const change = (p: Project, title: string, f: (plan: ProPlan) => ProPlan, detail?: string) => record(p, { by: 'pro', title, detail }, (s) => ({ ...s, plan: f(s.plan ?? {}) }));
const quietly = (p: Project, f: (plan: ProPlan) => ProPlan) => setProjectState(p.id, (s) => ({ ...s, plan: f(s.plan ?? {}) }));

export function saveStep(p: Project, step: { id?: string; text: string; when: PlanStep['when'] }) {
  const text = step.text.trim();
  if (!step.id) return change(p, `Added a step: ${text}`, (x) => ({ ...x, steps: [...(x.steps ?? []), { id: newId('step'), text, when: step.when }] }));
  change(p, `Changed a step: ${text}`, (x) => ({ ...x, steps: x.steps?.map((s) => (s.id === step.id ? { ...s, text, when: step.when } : s)) }));
}
export const removeStep = (p: Project, s: { id: string; text: string }) => change(p, `Took off a step: ${s.text}`, (x) => ({ ...x, steps: x.steps?.filter((y) => y.id !== s.id) }));
export function tickStep(p: Project, s: PlanStep) {
  const set = (x: ProPlan): ProPlan => ({ ...x, steps: x.steps?.map((y) => (y.id === s.id ? { ...y, done: !s.done } : y)) });
  change(p, `${s.done ? 'Not done after all' : 'Done'}: ${s.text}`, set);
}

/** Their list from here on, starting from HouseCue's */
const prepNow = (p: Project, x: ProPlan) => x.prep ?? prepOf(p);
export function savePrep(p: Project, item: { id?: string; text: string; why: string }) {
  const text = item.text.trim();
  const why = item.why.trim();
  if (!item.id) return change(p, `Asked you to get ready: ${text}`, (x) => ({ ...x, prep: [...prepNow(p, x), { id: newId('prep'), text, why }] }), why || undefined);
  // Changed: a new thing to do, so it isn't ticked any more
  change(p, `Changed what to get ready: ${text}`, (x) => ({ ...x, prep: prepNow(p, x).map((y) => (y.id === item.id ? { id: same(y.text, text) ? y.id : newId('prep'), text, why } : y)) }), why || undefined);
}
export const removePrep = (p: Project, item: PrepItem) => change(p, `No longer needed: ${item.text}`, (x) => ({ ...x, prep: prepNow(p, x).filter((y) => y.id !== item.id) }));
export const movePrep = (p: Project, i: number) => quietly(p, (x) => ({ ...x, prep: up(prepNow(p, x), i) }));

export function saveItem(p: Project, item: { id?: string; text: string }) {
  const text = item.text.trim();
  if (!item.id) return change(p, `Added to the work: ${text}`, (x) => ({ ...x, items: [...(x.items ?? []), { id: newId('item'), text }] }), 'No extra charge');
  change(p, `Changed work they added: ${text}`, (x) => ({ ...x, items: x.items?.map((y) => (y.id === item.id ? { ...y, text } : y)) }));
}
export const removeItem = (p: Project, item: { id: string; text: string }) => change(p, `Took off work they had added: ${item.text}`, (x) => ({ ...x, items: x.items?.filter((y) => y.id !== item.id) }));

/** Until when each list can change: prep before the visit, work until it's finished, steps until the job is closed */
export const canPrep = (p: Project) => p.phase === 2;
export const canWork = (p: Project) => p.phase === 2 || p.stage === 'in-progress';
export const canPlan = (p: Project) => p.phase >= 2 && !p.closed;

/* ---------------- Templates ---------------- */

export type TemplateStep = Omit<PlanStep, 'done'>;
export type TemplateVisit = { id: string; text: string; after: number };
export type JobTemplate = { id: string; name: string; steps: TemplateStep[]; prep: PrepItem[]; work: { id: string; text: string }[]; /** How it's split for review and payment, by its own work items' ids; none is one payment */ sections?: WorkSection[]; /** Visits after the first: what for, and how many days after it */ visits?: TemplateVisit[]; used: number; lastUsed?: string };

const rows = (...texts: string[]) => texts.map((text) => ({ id: newId('t'), text }));
const step = (when: PlanStep['when'], text: string): TemplateStep => ({ id: newId('t'), text, when });
const prep = (text: string, why: string): PrepItem => ({ id: newId('t'), text, why });

/** Its work in two sections: what's paid once the tank is flushed, and the rest */
function flushWork(): Pick<JobTemplate, 'work' | 'sections'> {
  const work = [...rows(...scopeFor('Water heater flush')), ...rows('Test the relief valve', 'Point out the water and gas shut-offs')];
  const ids = work.map((x) => x.id);
  return { work, sections: [{ id: newId('sec'), name: 'Drain and Flush', items: ids.slice(0, 2), share: 40 }, { id: newId('sec'), name: 'Refill and Test', items: ids.slice(2), share: 60 }] };
}
/** The sample pro's own (placeholder) */
const samples = (): JobTemplate[] => [
  {
    id: 'water-heater-flush',
    name: 'Water Heater Flush',
    steps: [step('before', 'Load the flush pump and a spare anode rod'), step('after', 'Message them after 2 days to check for drips')],
    prep: [...suggested('Water heater flush').prep, prep('Leave the side gate unlocked', 'The hose drains to the yard.')],
    ...flushWork(),
    used: 14,
    lastUsed: 'Nov 12',
  },
  {
    id: 'faucet-repair',
    name: 'Faucet Repair',
    steps: [step('before', 'Match the cartridge to the faucet’s brand')],
    prep: suggested('Faucet repair').prep,
    work: [...rows(...scopeFor('Faucet repair')), ...rows('Clean the aerator')],
    used: 9,
    lastUsed: 'Nov 17',
  },
  {
    id: 'water-heater-replacement',
    name: 'Water Heater Replacement',
    steps: [step('before', 'Pull the permit and pick up the new tank')],
    prep: suggested('Water heater replacement').prep,
    work: rows('Drain and take out the old tank', 'Set and connect the new tank', 'Fill it, light it and check for leaks', 'Haul away the old tank'),
    visits: [{ id: newId('t'), text: 'Check for Leaks and City Inspection', after: 2 }],
    used: 6,
    lastUsed: 'Nov 5',
  },
  {
    id: 'disposal-repair',
    name: 'Garbage Disposal Repair',
    steps: [],
    prep: suggested('Garbage disposal repair').prep,
    work: rows(...scopeFor('Garbage disposal repair')),
    used: 3,
    lastUsed: 'Sep 30',
  },
];
function suggested(name: string): Pick<JobTemplate, 'steps' | 'prep' | 'work'> {
  return { steps: [], prep: prepSuggested(name).map((x) => ({ ...x, id: newId('t') })), work: rows(...scopeFor(name)) };
}

const KEY = 'hc-pro-templates';
let cache: JobTemplate[] | null = null;
const listeners = new Set<() => void>();
function readAll(): JobTemplate[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as JobTemplate[] | null;
  } catch {
    cache = null;
  }
  return (cache ??= samples());
}
function write(next: JobTemplate[]) {
  cache = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: kept until the page reloads */
  }
  listeners.forEach((l) => l());
}
export const useTemplates = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), readAll, readAll);

export const updateTemplate = (id: string, f: (t: JobTemplate) => JobTemplate) => write(readAll().map((t) => (t.id === id ? f(t) : t)));
export const deleteTemplate = (id: string) => write(readAll().filter((t) => t.id !== id));
export function addTemplate(name: string, start: 'suggested' | 'empty' | JobTemplate): JobTemplate {
  const lists = start === 'empty' ? { steps: [], prep: [], work: [] } : start === 'suggested' ? suggested(name) : { steps: start.steps, prep: start.prep, work: start.work, sections: start.sections, visits: start.visits };
  const t: JobTemplate = { id: newId('template'), name: name.trim(), ...lists, used: 0 };
  write([t, ...readAll()]);
  return t;
}
export const nameTaken = (name: string, except?: string) => readAll().some((t) => t.id !== except && same(t.name, name));

/** A job's lists as a template: under a new name, or over one you have */
export function saveAsTemplate(p: Project, to: { id: string } | { name: string }): JobTemplate {
  const work = rows(...p.scope.map((s) => s.text));
  const split = p.mine.plan?.proposed ?? p.sections;
  const all = visitsOf(p).filter((v) => !v.fix && v.day !== undefined);
  const first = all.find((v) => v.id === 'first')?.day;
  const more = first === undefined ? [] : all.filter((v) => v.id !== 'first').map((v) => ({ id: newId('t'), text: v.what, after: Math.max(1, Math.round((v.day! - first) / 86_400_000)) }));
  const lists = {
    visits: more.length ? more : undefined,
    steps: (p.mine.plan?.steps ?? []).map(({ text, when }) => step(when, text)),
    prep: prepOf(p).map((x) => prep(x.text, x.why)),
    work,
    sections: split.length ? placed(split, p.scope).map(({ name, share, items }) => ({ id: newId('sec'), name, share, items: items.map((id) => work[p.scope.findIndex((s) => s.id === id)].id) })) : undefined,
  };
  if ('id' in to) {
    updateTemplate(to.id, (t) => ({ ...t, ...lists }));
    return readAll().find((t) => t.id === to.id)!;
  }
  const t: JobTemplate = { id: newId('template'), name: to.name.trim(), ...lists, used: 0 };
  write([t, ...readAll()]);
  return t;
}

/** What a template would add to a job: only what isn't on it yet, and only to lists that can still change */
export function additions(p: Project, t: JobTemplate) {
  const lacks = (list: { text: string }[]) => (x: { text: string }) => !list.some((y) => same(y.text, x.text));
  return {
    steps: canPlan(p) ? t.steps.filter((s) => s.when === 'after' || p.phase === 2).filter(lacks(p.mine.plan?.steps ?? [])) : [],
    prep: canPrep(p) ? t.prep.filter(lacks(prepOf(p))) : [],
    work: canWork(p) ? t.work.filter(lacks(p.scope)) : [],
    // Dated from the first visit, at the same hours; they say yes to each
    visits: canVisit(p) && !p.closed && p.stage !== 'disputed' ? (t.visits ?? []).filter((v) => !visitsOf(p).some((x) => same(x.what, v.text))).flatMap((v) => {
      const first = dayOf(p.visit?.when);
      const { from = 8, to = from + 2 } = hoursOf(p.visit?.when);
      return first === undefined ? [] : [{ text: v.text, when: whenLabel(daysAfter(first, v.after), from, to) }];
    }) : [],
    // They agree to it first, so it's an ask; not over a split that's there already
    sections: canSplit(p) && !p.sections.length && !p.mine.plan?.proposed && t.sections && !splitError(placed(t.sections, t.work)) ? placed(t.sections, t.work) : [],
  };
}
export const additionsText = (a: ReturnType<typeof additions>) =>
  [a.steps.length && plural(a.steps.length, 'step'), a.prep.length && `${plural(a.prep.length, 'thing')} to get ready`, a.work.length && `${plural(a.work.length, 'work item')}`, a.visits.length && `${plural(a.visits.length, 'more visit')}`, a.sections.length && `${a.sections.length} sections for payment`].filter(Boolean).join(', ');

export function applyTemplate(p: Project, t: JobTemplate) {
  const a = additions(p, t);
  if (!additionsText(a)) return;
  const work = a.work.map((s) => ({ ...s, id: newId('item') }));
  const first = { ...a, sections: [], visits: [] };
  const added = additionsText(first);
  if (added) change(
    p,
    'Filled in the plan',
    (x) => ({
      ...x,
      offered: true,
      steps: [...(x.steps ?? []), ...a.steps.map((s) => ({ ...s, id: newId('step') }))],
      prep: a.prep.length ? [...prepNow(p, x), ...a.prep.map((s) => ({ ...s, id: newId('prep') }))] : x.prep,
      items: [...(x.items ?? []), ...work],
    }),
    `Added ${added}`,
  );
  else closeOffer(p);
  if (a.sections.length) {
    // The template's items, as they are on this job
    const here = [...p.scope, ...work];
    const on = (id: string) => here.find((x) => same(x.text, t.work.find((w) => w.id === id)?.text ?? ''))?.id;
    const list = a.sections.map((s, i) => ({ ...s, id: `${newId('sec')}-${i}`, items: s.items.flatMap((id) => on(id) ?? []) }));
    proposeSplit(p, placed(list, here));
  }
  if (a.visits.length) askVisits(p, 'pro', a.visits.map((v) => ({ what: v.text, when: v.when })));
  updateTemplate(t.id, (x) => ({ ...x, used: x.used + 1, lastUsed: 'Nov 18' }));
}
export const closeOffer = (p: Project) => quietly(p, (x) => ({ ...x, offered: true }));

const swaps = (s: string) => /replac|install|new\b/i.test(s);
const wordsIn = (s: string): string[] => s.toLowerCase().match(/[a-z]{4,}/g) ?? [];
/** Your templates for this kind of work, the closest name first */
export function templatesFor(p: Project, all: JobTemplate[]): JobTemplate[] {
  const title = wordsIn(p.title);
  const score = (t: JobTemplate) => wordsIn(t.name).filter((w) => title.includes(w)).length;
  return all.filter((t) => scopeFor(t.name) === scopeFor(p.title) && swaps(t.name) === swaps(p.title) && score(t) > 0).sort((a, b) => score(b) - score(a));
}
