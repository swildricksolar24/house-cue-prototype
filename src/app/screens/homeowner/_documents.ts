import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import type { HomeItem } from '../../data/sample';
import { plural } from '../../format';
import { logActivity } from '../../prototype/activityLog';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { useTenantInvite } from '../../prototype/tenantInvite';
import type { DocView } from './_document-dialog';
import { applyDocEdits, deleteDocuments, docTypeTone, editDocument, useDocEditsChanged, type DocChange } from './_doc-edits';
import { homeTab, itemPath, roomPath } from './_home-links';
import { itemDetails } from './_item-details';
import { homeItemsFor, loadItemExtras, useItemsChanged } from './_items';
import { addLinkedDoc, loadLinkedDocs, type LinkTarget } from './_linked-docs';
import { buildProject, findProjectBase, parseLabel, setProjectState, useProjectStates, type Project } from './_project-data';
import { isQuiet, useItemQuiet, type Quiet } from './_quiet';
import { loadRooms, roomNames, type Room } from './_rooms';
import { addDays, addTask, dayLabel, daysBetween, editTask, money, refNumber, setAttachments, TODAY, useTasks, type Task } from './_tasks';
import { tenantJobList, type TenantJob } from './_tenant-jobs';
import { useAllProjects } from './_tenant-jobs-list';

/**
 * Review change (Documents is one list): every document of the home, once, wherever it was added: Add Document and email
 * imports, an appliance's and a room's, each project's quote, invoice, receipt and warranty, and the files and links put on
 * a project or a task. Each says what it belongs to and opens it. Documents, an appliance's, a room's and a project's
 * Documents tabs all read it from here, so a change in one place shows in the others. Also from here: what's ending soon,
 * what's missing, what your agent isn't sure of, permits (C77) and improvements (C66). Not a screen.
 */

export type Place = { kind: 'Appliance' | 'Room' | 'Project' | 'Task'; id: string; label: string; sub?: string; /** A task that only links to it: its reminder */ mentions?: boolean };
/** What the document says. A day is as exact as the paper is: "2026-06-04", "2026-06" or "2026" */
export type Facts = {
  date?: string;
  ends?: string;
  from?: string;
  amount?: number;
  number?: string;
  /** A permit's */
  status?: string;
  /** For tax time when you sell: an improvement adds to what the home cost you, a repair doesn't */
  counts?: 'Improvement' | 'Repair';
  /** The same improvement's papers (its receipt and its permit) */
  improvement?: string;
  /** How it got here, when not from you: "From your email" */
  found?: string;
  /** What it was added for (_missing) */
  fills?: string;
  /** The ids it went by before its links changed, so a task linked to it still finds it */
  was?: string[];
};
export type HomeDoc = DocView & {
  editKey: string;
  url?: string;
  places: Place[];
  facts: Facts;
  /** You added it (Add Document, email): its file may be kept */
  added?: string;
  pages?: number;
  /** Your agent isn't sure it's yours, or what it's for */
  review?: Review;
  /** A file or link on a project or task */
  att?: { kind: 'job' | 'task'; id: string; attId: string };
  aliases?: string[];
  /** The newer policy that took over from this one: nothing to remind you of */
  renewed?: { id: string; title: string };
};
export type Review = { id: string; title: string; type: string; found: string; sure: string; guess: string; guessLabel: string; facts: Facts };

export const DOC_TYPES = ['Receipt', 'Warranty', 'Manual', 'Invoice', 'Inspection', 'Permit', 'Insurance', 'Quote', 'Other'];
export const PERMIT_STATUSES = ['Applied', 'Issued', 'Inspection Booked', 'Closed'];

/* ---------------- Kept for the visit ---------------- */

const signal = createSignal();
const factsKey = (fresh: boolean) => (fresh ? 'hc-new-owner-doc-facts' : 'hc-doc-facts');
const reviewKey = (fresh: boolean) => (fresh ? 'hc-new-owner-doc-review' : 'hc-doc-review');
type Kept = { [K in keyof Facts]: Facts[K] | null };
const loadFacts = (fresh: boolean) => loadJson<Record<string, Kept>>('session', factsKey(fresh), {});
/** Null clears one */
export function saveFacts(fresh: boolean, key: string, facts: Kept) {
  const all = loadFacts(fresh);
  saveJson('session', factsKey(fresh), { ...all, [key]: { ...all[key], ...facts } });
  signal.emit();
}
type Answer = { item?: string; aside?: boolean };
const loadAnswers = (fresh: boolean) => loadJson<Record<string, Answer>>('session', reviewKey(fresh), {});
/** Yours, and what it's for; not yours (set aside); or null to ask again */
export function answerReview(fresh: boolean, id: string, a: Answer | null) {
  const { [id]: _, ...rest } = loadAnswers(fresh);
  saveJson('session', reviewKey(fresh), a ? { ...rest, [id]: a } : rest);
  signal.emit();
}

/* ---------------- Days ---------------- */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number | string) => String(n).padStart(2, '0');
/** "Mar 12, 2025" → 2025-03-12, "Jun 2026" → 2026-06, "2019" → 2019 */
export function dayIn(text: string): string | undefined {
  const m = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (?:(\d{1,2}), )?(\d{4})\b/.exec(text);
  if (m) return `${m[3]}-${two(MONTHS.indexOf(m[1]) + 1)}${m[2] ? `-${two(m[2])}` : ''}`;
  return /\b(?:19|20)\d{2}\b/.exec(text)?.[0];
}
/** As it's shown: "Mar 12, 2025", "Jun 2026", "2019" */
export const docDay = (d: string) => (d.length === 10 ? dayLabel(d, true) : d.length === 7 ? `${MONTHS[Number(d.slice(5)) - 1]} ${d.slice(0, 4)}` : d);
/** The last day it covers */
const lastDay = (d: string) => (d.length === 10 ? d : d.length === 7 ? `${d}-${two(new Date(Number(d.slice(0, 4)), Number(d.slice(5)), 0).getDate())}` : `${d}-12-31`);

/** Warranties and insurance ending in the next three months */
export const SOON = 90;
export const hasEnded = (d: HomeDoc) => !!d.facts.ends && lastDay(d.facts.ends) < TODAY;
export const endsSoon = (d: HomeDoc) => !!d.facts.ends && !d.renewed && !hasEnded(d) && daysBetween(TODAY, lastDay(d.facts.ends)) <= SOON;
export const endsText = (d: HomeDoc) => (d.facts.ends ? `${hasEnded(d) ? 'Ended' : 'Ends'} ${docDay(d.facts.ends)}` : undefined);

/** What one line says: "Zephyrline HVAC · $149 · Mar 12, 2025", "Ends Jun 2026", "From email · Mar 2023", "42 pages" */
export function factsFrom(line: string): Facts & { pages?: number } {
  const f: Facts & { pages?: number } = {};
  for (const p of line.split(' · ').map((x) => x.trim()).filter(Boolean)) {
    if (/^end(s|ed)\b/i.test(p)) f.ends = dayIn(p);
    else if (/^\$[\d,.]+/.test(p)) f.amount = Number(p.replace(/[^\d.]/g, ''));
    else if (/^from email/i.test(p)) f.found = 'From your email';
    else if (/^\d+ pages?$/.test(p)) f.pages = parseInt(p, 10);
    else if (dayIn(p)) f.date = dayIn(p);
    else if (!/\d\s?(KB|MB)$|^(added|linked) |^(web link|document|sample)/i.test(p)) f.from ??= p;
  }
  return f;
}

/* ---------------- The sample home's ---------------- */

type Sample = { id: string; title: string; type: string; item?: string; room?: string; facts: Facts; pages?: number };
const SAMPLES: Sample[] = [
  { id: 'insurance', title: 'Home insurance policy', type: 'Insurance', facts: { from: 'Saguaro Mutual Insurance', number: 'HO-4471-2290-18', amount: 1840, date: '2026-01-15', ends: '2027-01-15' }, pages: 12 },
  { id: 'dishwasher-warranty', title: 'Bosch dishwasher warranty', type: 'Warranty', item: 'dishwasher', facts: { from: 'Bosch', number: 'BSH-2219-0457', ends: '2027-02-10' } },
  { id: 'windows-receipt', title: 'Dual-pane windows receipt', type: 'Receipt', facts: { from: 'Sunview Windows', amount: 6200, date: '2025-06', counts: 'Improvement', improvement: 'windows' } },
  { id: 'windows-permit', title: 'Window replacement permit', type: 'Permit', facts: { from: 'City of Phoenix', number: 'P-25-0418', status: 'Closed', date: '2025-05', improvement: 'windows' } },
  { id: 'counters-receipt', title: 'Kitchen counters receipt', type: 'Receipt', room: 'Kitchen', facts: { from: 'Mesa Stone Works', amount: 4800, date: '2025-02', counts: 'Improvement', improvement: 'counters' } },
  { id: 'patio-receipt', title: 'Patio cover receipt', type: 'Receipt', facts: { from: 'Mesquite Patios', amount: 5800, date: '2023-05', counts: 'Improvement', improvement: 'patio' } },
  { id: 'patio-permit', title: 'Patio cover permit', type: 'Permit', facts: { from: 'City of Phoenix', number: 'P-23-0711', status: 'Closed', date: '2023-04', improvement: 'patio' } },
  { id: 'manual', title: 'Trane XR14 owner’s manual', type: 'Manual', item: 'ac', facts: { found: 'From your email', date: '2023-03' } },
  { id: 'wh-receipt', title: 'Water heater receipt', type: 'Receipt', item: 'water-heater', facts: { amount: 1240, date: '2020-06-04' } },
  { id: 'wh-warranty', title: 'Rheem water heater warranty', type: 'Warranty', item: 'water-heater', facts: { from: 'Rheem', ends: '2026-06' } },
  { id: 'permit', title: 'Pool barrier permit', type: 'Permit', facts: { from: 'City of Phoenix', number: 'P-19-0236', status: 'Closed', date: '2019' } },
  { id: 'ac-invoice', title: 'AC tune-up invoice', type: 'Invoice', item: 'ac', facts: { from: 'Zephyrline HVAC', amount: 149, date: '2025-03-12' } },
  { id: 'inspection', title: 'Home inspection report', type: 'Inspection', facts: { from: 'Sonoran Home Inspections', date: '2023-03' }, pages: 42 },
];

/** Found, but your agent isn't sure of them (C93) */
export const REVIEWS: Review[] = [
  { id: 'review-invoice', title: 'Saguaro Plumbing invoice', type: 'Invoice', found: 'From your email', sure: '64% sure', guess: 'water-heater', guessLabel: 'Water heater (garage)', facts: { from: 'Saguaro Plumbing', amount: 185, date: '2026-10-14' } },
  { id: 'review-manual', title: 'Appliance manual', type: 'Manual', found: 'From a PDF you uploaded', sure: '58% sure', guess: 'dishwasher', guessLabel: 'Dishwasher (kitchen)', facts: { date: '2026-11-02' } },
  { id: 'review-receipt', title: 'Home store receipt', type: 'Receipt', found: 'From your email', sure: '41% sure', guess: 'ceiling-fans', guessLabel: 'Ceiling fan (bedroom 2)', facts: { from: 'Home store', amount: 139, date: '2026-09-30' } },
];

/** An improvement you logged that has no receipt yet */
const UNPROVEN = { id: 'filter', title: 'Whole-home water filter', date: '2024-08', amount: 1650 };
/** Older receipts big enough to ask about */
const ASK_COUNTS = ['water softener receipt'];

/* ---------------- What it's for ---------------- */

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
/** The appliance a few words are about: "Dryer vent cleaned" is the dryer's */
export function itemIn(text: string, items: HomeItem[]): HomeItem | undefined {
  const t = words(text);
  return items.find((i) =>
    i.name
      .split('/')
      .map((n) => words(n).replace(/s $/, ' ').trim())
      .some((n) => n && (t.includes(` ${n} `) || t.includes(` ${n}s `))),
  );
}
const itemPlace = (i: HomeItem): Place => ({ kind: 'Appliance', id: i.id, label: i.name, sub: i.where });
const projectPlace = (p: Pick<Project, 'id' | 'ref' | 'title'>): Place => ({ kind: 'Project', id: p.id, label: p.title, sub: p.ref });

/** What it's for in a list: its project or appliance first, a task only when it was added there (not its reminder) */
export const mainPlaces = (d: Pick<HomeDoc, 'places'>) => {
  const rest = d.places.filter((p) => p.kind !== 'Task');
  return rest.length ? rest : d.places.filter((p) => !p.mentions);
};
/** Where a place opens. `all`: from Documents for every property (the main menu); else it stays in the property */
export const placePath = (p: Place, all = false) =>
  p.kind === 'Appliance'
    ? itemPath(p.id, { all })
    : p.kind === 'Room'
      ? roomPath(p.id)
      : p.kind === 'Project'
        ? `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(p.id)}&from=${all ? 'jobs' : 'property'}`
        : `${screenPath('C12', 'homeowner')}?task=${encodeURIComponent(p.id)}${all ? '' : '&from=property'}`;
/** As Add Document's Link To keeps them */
export const placeLinks = (places: Place[]): LinkTarget[] =>
  places.flatMap((p): LinkTarget[] => (p.kind === 'Task' ? [] : [{ kind: p.kind === 'Appliance' ? 'item' : p.kind === 'Room' ? 'room' : 'job', id: p.id, label: p.label }]));

/* ---------------- Every document ---------------- */

type Raw = Omit<HomeDoc, 'tone' | 'for' | 'meta' | 'editKey'> & { editKey?: string };
const typeIn = (name: string) => DOC_TYPES.find((t) => t !== 'Other' && name.toLowerCase().includes(t.toLowerCase())) ?? 'Other';
const cleanName = (name: string) => name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[-_]+/g, ' ').trim();

/** A project's own papers: the quote you chose, changes, the invoice, receipts and the warranty */
function projectDocs(p: Project, items: HomeItem[]): Raw[] {
  if (!p.pro || p.isQuote) return [];
  const about = p.links.find((l) => l.kind === 'Appliance');
  const item = items.find((i) => i.id === about?.id) ?? itemIn(p.title, items);
  const places = [projectPlace(p), ...(item ? [itemPlace(item)] : [])];
  return [
    ...p.files
      .filter((f) => f.kind !== 'Brief' && (f.kind !== 'Quote' || f.by === p.pro!.name))
      .map((f): Raw => {
        const at = parseLabel(f.date);
        const date = /^today/i.test(f.date) ? TODAY : at ? `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}` : undefined;
        const amount = /\$([\d,.]+)/.exec(f.name)?.[1];
        const until = /, until (.+)$/.exec(f.name)?.[1];
        const title = f.kind === 'Receipt' ? 'Payment receipt' : f.kind === 'Warranty' ? `${f.name.replace(/^Warranty · /, '').replace(/, until .*/, '')} warranty`.replace(/^./, (c) => c.toUpperCase()) : f.name.split(' · ')[0];
        return {
          id: `job:${p.id}:${f.id}`,
          title,
          tag: f.kind === 'Change order' ? 'Change Order' : f.kind,
          places,
          facts: { date, from: f.kind === 'Receipt' ? p.pro!.name : f.by, ...(amount && { amount: Number(amount.replace(/,/g, '')) }), ...(until && { ends: dayIn(until) }) },
        };
      }),
    ...(p.mine.attachments ?? [])
      .filter((a) => a.kind !== 'image')
      .map((a): Raw => ({ id: `job:${p.id}:att:${a.id}`, title: cleanName(a.name), tag: typeIn(a.name), places, facts: {}, url: a.url, att: { kind: 'job', id: p.id, attId: a.id } })),
  ];
}

function collect(fresh: boolean, projects: Project[], tasks: Task[]): { docs: HomeDoc[]; aside: Review[] } {
  const items = homeItemsFor(fresh);
  const rooms = loadRooms(fresh);
  const kept = loadFacts(fresh);
  const answers = loadAnswers(fresh);
  const item = (id?: string) => items.filter((i) => i.id === id).map(itemPlace);
  const room = (id?: string) => rooms.filter((r) => r.id === id || roomNames(r).includes(id ?? '')).map((r): Place => ({ kind: 'Room', id: r.id, label: r.name }));
  const linked = (l: LinkTarget): Place[] => {
    if (l.kind === 'item') return item(l.id);
    if (l.kind === 'room') return room(l.id);
    if (l.kind === 'task') return [{ kind: 'Task', id: l.id, label: l.label }];
    const p = projects.find((x) => x.id === l.id || x.title === l.label);
    return p ? [projectPlace(p), ...item(l.itemId)] : l.itemId ? item(l.itemId) : [{ kind: 'Project', id: l.id, label: l.label }];
  };
  const line = (id: string, title: string, tag: string, meta: string, places: Place[]): Raw => {
    const { pages, ...facts } = factsFrom(meta);
    return { id, title, tag, facts, pages, places };
  };

  const list: Raw[] = [
    ...loadLinkedDocs(fresh).map((d): Raw => {
      const places = d.links.flatMap(linked).filter((p, n, all) => all.findIndex((x) => x.kind === p.kind && x.id === p.id) === n);
      return { id: d.id, title: d.title, tag: d.type, url: d.url, places, facts: factsFrom(d.size), added: d.added };
    }),
    ...items.flatMap((i) => (loadItemExtras(fresh, i.id).docs ?? []).map((d, n) => line(`${i.id}-added-${n}`, d.title, d.tag, d.meta, [itemPlace(i)]))),
    ...rooms.flatMap((r) => (r.docs ?? []).map((d, n) => line(`room-${r.id}-${n}`, d.title, d.tag, d.meta, [{ kind: 'Room', id: r.id, label: r.name }]))),
    ...REVIEWS.filter((r) => (answers[r.id] ? !answers[r.id].aside : !fresh)).map((r): Raw => ({ id: r.id, editKey: r.id, title: r.title, tag: r.type, facts: { ...r.facts, found: r.found }, places: item(answers[r.id]?.item), review: answers[r.id] ? undefined : r })),
    ...(fresh ? [] : SAMPLES.map((s): Raw => ({ id: s.id, title: s.title, tag: s.type, facts: s.facts, pages: s.pages, places: [...item(s.item), ...room(s.room)] }))),
  ];
  if (!fresh)
    for (const i of items)
      (itemDetails[i.id]?.documents ?? []).forEach((d, n) => {
        if (!list.some((x) => x.title === d.title)) list.push(line(`${i.id}-doc-${n}`, d.title, d.tag, d.meta, [itemPlace(i)]));
      });
  // A project's invoice you already have (the appliance's own copy) is one document, on both
  for (const d of projects.flatMap((p) => projectDocs(p, items))) {
    const same = d.facts.amount && d.facts.date ? list.find((x) => x.tag === d.tag && x.facts.amount === d.facts.amount && x.facts.date === d.facts.date) : undefined;
    if (same) {
      same.places = [...d.places.filter((p) => !same.places.some((x) => x.kind === p.kind && x.id === p.id)), ...same.places];
      same.aliases = [...(same.aliases ?? []), d.id];
    } else list.push({ ...d, editKey: d.id });
  }
  for (const t of tasks)
    for (const a of t.attachments.filter((x) => x.kind !== 'image'))
      list.push({ id: `task:${t.id}:att:${a.id}`, editKey: `task:${t.id}:att:${a.id}`, title: cleanName(a.name), tag: typeIn(a.name), url: a.url, facts: {}, places: [{ kind: 'Task', id: t.id, label: t.title }], att: { kind: 'task', id: t.id, attId: a.id } });

  const docs = applyDocEdits(list).map((d): HomeDoc => {
    const facts = Object.fromEntries(Object.entries({ ...d.facts, ...kept[d.editKey] }).filter(([, v]) => v !== null && v !== undefined)) as Facts;
    const ids = [d.id, ...(d.aliases ?? []), ...(facts.was ?? [])];
    const on = tasks.filter((t) => t.links.some((l) => l.kind === 'Document' && ids.includes(l.id)) && !d.places.some((p) => p.kind === 'Task' && p.id === t.id)).map((t): Place => ({ kind: 'Task', id: t.id, label: t.title, mentions: true }));
    const places = [...d.places, ...on];
    const doc = { ...d, facts, places, aliases: ids, tone: docTypeTone(d.tag) as StatusTone, for: '', meta: '' };
    const main = mainPlaces(doc);
    doc.for = d.review ? `${items.find((i) => i.id === d.review!.guess)?.name ?? d.review.guessLabel}?` : main.length ? main.map((p) => p.label).join(', ') : 'Whole Home';
    doc.meta = [facts.from, facts.amount && money(facts.amount), facts.date && docDay(facts.date), endsText(doc), d.pages && plural(d.pages, 'page')].filter(Boolean).join(' · ');
    return doc;
  });
  const day = (d: HomeDoc) => d.facts.date ?? (d.added ? TODAY : '');
  docs.sort((a, b) => day(b).localeCompare(day(a)));
  // A policy is renewed once a later one from the same insurer is here
  const policies = docs.filter((d) => d.tag === 'Insurance' && d.facts.ends);
  for (const d of policies) {
    const next = policies.find((x) => x !== d && x.facts.from === d.facts.from && lastDay(x.facts.ends!) > lastDay(d.facts.ends!));
    if (next) d.renewed = { id: next.id, title: next.title };
  }
  return { docs, aside: REVIEWS.filter((r) => answers[r.id]?.aside) };
}

/** The projects a document can belong to, as they are now */
export function useHomeProjects(): Project[] {
  const states = useProjectStates();
  const { persona } = useTenantInvite();
  const samples = tenantJobList(persona);
  return useAllProjects().flatMap((j: TenantJob) => {
    const base = findProjectBase(j.id, samples);
    return base ? [{ ...buildProject(base, states[j.id] ?? {}), title: j.title }] : [];
  });
}

export function useHomeDocs() {
  signal.useChanges();
  useDocEditsChanged();
  useItemsChanged();
  const fresh = useNewUser() === 'homeowner';
  const projects = useHomeProjects();
  const { all: tasks } = useTasks();
  const quiet = useItemQuiet();
  const { docs, aside } = collect(fresh, projects, tasks);
  const missing = missingDocs(fresh, docs);
  return {
    fresh,
    docs,
    aside,
    tasks,
    quiet,
    needs: docs.filter((d) => asksOf(d, quiet).length > 0),
    soon: docs.filter(endsSoon).sort((a, b) => lastDay(a.facts.ends!).localeCompare(lastDay(b.facts.ends!))),
    missing,
    stillMissing: missing.filter((m) => !isQuiet(quiet[m.id])),
  };
}
export type HomeDocs = ReturnType<typeof useHomeDocs>;

export const findDoc = (docs: HomeDoc[], id: string | null | undefined) => (id ? docs.find((d) => d.id === id || d.aliases?.includes(id)) : undefined);
export const docsOfItem = (docs: HomeDoc[], itemId: string) => docs.filter((d) => d.places.some((p) => p.kind === 'Appliance' && p.id === itemId));
/** The room's own, and its appliances' */
export const docsOfRoom = (docs: HomeDoc[], room: Room, items: HomeItem[]) => docs.filter((d) => d.places.some((p) => (p.kind === 'Room' ? p.id === room.id : p.kind === 'Appliance' && items.some((i) => i.id === p.id))));

/* ---------------- What needs you ---------------- */

export const countsAskId = (d: HomeDoc) => `doc-counts:${d.editKey}`;
export const reviewAskId = (d: HomeDoc) => `doc-review:${d.id}`;
/** Whether it counts as an improvement is asked of what you paid real money for, when nobody's said */
const asksCounts = (d: HomeDoc) => ['Receipt', 'Invoice'].includes(d.tag) && !d.facts.counts && !d.review && (d.facts.amount ?? 0) >= 500 && (!!d.added || ASK_COUNTS.includes(d.title.toLowerCase()));
export const asksOf = (d: HomeDoc, quiet: Record<string, Quiet>): ('review' | 'counts')[] => [
  ...(d.review && !isQuiet(quiet[reviewAskId(d)]) ? (['review'] as const) : []),
  ...(asksCounts(d) && !isQuiet(quiet[countsAskId(d)]) ? (['counts'] as const) : []),
];

/** The reminder there already is before it ends: one linked to it, or for insurance the yearly renewal; `on`: when, that year */
export function reminderOf(d: HomeDoc, tasks: Task[]): { task: Task; on: string } | undefined {
  const task = tasks.find((t) => !t.off && !t.done && t.type === 'Reminder' && t.links.some((l) => l.kind === 'Document' && (l.id === d.id || d.aliases?.includes(l.id) || (d.tag === 'Insurance' && /policy|insurance/i.test(`${l.type} ${l.title}`)))));
  if (!task?.due || !d.facts.ends) return undefined;
  const last = lastDay(d.facts.ends);
  let on = task.due;
  if (task.repeat?.unit === 'year') while (`${Number(on.slice(0, 4)) + 1}${on.slice(4)}` <= last) on = `${Number(on.slice(0, 4)) + 1}${on.slice(4)}`;
  return on <= last ? { task, on } : undefined;
}
/** A renewal at another price: the reminder, and Budget, take it */
export function setReminderAmount(fresh: boolean, t: Task, amount: number) {
  editTask(fresh, t, { title: t.title, type: t.type, system: t.system, icon: t.icon, notes: t.notes ?? '', attachments: t.attachments ?? [], due: t.due, repeat: t.repeat, priority: t.priority, amount });
  return `Your reminder and your Budget say ${money(amount)} now.`;
}

/** A reminder before it ends: a week for a renewal, two to claim on a warranty. A yearly bill goes in Budget with it */
export function remindBefore(fresh: boolean, d: HomeDoc) {
  const bill = d.tag === 'Insurance';
  const early = addDays(lastDay(d.facts.ends!), bill ? -7 : -14);
  const due = early < TODAY ? TODAY : early;
  const place = mainPlaces(d).find((p) => p.kind === 'Appliance');
  addTask(fresh, {
    title: bill ? `Renew: ${d.title}` : `${d.title} ends`,
    type: 'Reminder',
    source: 'Suggested by the Agent',
    system: place?.label ?? '',
    icon: 'alert',
    due,
    repeat: bill ? { every: 1, unit: 'year', from: 'fixed' } : null,
    links: [{ kind: 'Document', type: d.tag, id: d.id, ref: refNumber('D', d.id), title: d.title, detail: endsText(d), to: homeTab('documents', `&open=${encodeURIComponent(d.id)}`) }],
    notes: bill ? undefined : 'Claim anything that’s wrong before it ends.',
    about: bill ? 'Renewal' : 'Expiry',
    alerts: ['1m', '1w'],
    ...(bill && d.facts.amount ? { amount: d.facts.amount } : {}),
  });
  return `Reminder added for ${dayLabel(due, true)}.${bill && d.facts.amount ? ` The ${money(d.facts.amount)} is in your Budget.` : ''}`;
}

/* ---------------- What's missing ---------------- */

export type Missing = { id: string; title: string; why: string; start: { title: string; type: string; facts: Facts; links?: LinkTarget[] } };

/** What your agent looked for and didn't find: proof of an improvement, papers you'd need for a claim, the basics */
function missingDocs(fresh: boolean, docs: HomeDoc[]): Missing[] {
  const items = homeItemsFor(fresh);
  const link = (i: HomeItem): LinkTarget[] => [{ kind: 'item', id: i.id, label: i.name }];
  const list: Missing[] = [];
  if (!docs.some((d) => d.tag === 'Insurance'))
    list.push({ id: 'doc-missing:insurance', title: 'Home insurance policy', why: 'You’ll want the policy number and what’s covered at hand if something happens. Your agent reminds you before it renews.', start: { title: 'Home insurance policy', type: 'Insurance', facts: {} } });
  if (!docs.some((d) => d.tag === 'Inspection'))
    list.push({ id: 'doc-missing:inspection', title: 'Home inspection report', why: 'The report from when you bought it says what was already wearing out.', start: { title: 'Home inspection report', type: 'Inspection', facts: {} } });
  if (!fresh)
    list.push({
      id: `doc-missing:${UNPROVEN.id}`,
      title: `Receipt for the ${UNPROVEN.title.toLowerCase()}`,
      why: `You logged it as a ${money(UNPROVEN.amount)} improvement. Without a receipt it may not count when you sell.`,
      start: { title: `${UNPROVEN.title} receipt`, type: 'Receipt', facts: { amount: UNPROVEN.amount, date: UNPROVEN.date, counts: 'Improvement', improvement: UNPROVEN.id } },
    });
  for (const i of items) {
    const own = docs.filter((d) => d.places.some((p) => p.kind === 'Appliance' && p.id === i.id));
    const w = fresh ? undefined : itemDetails[i.id]?.warranty;
    const ends = w && /ends/.test(w.meta) ? dayIn(w.meta) : undefined;
    // A year or more left: still worth having to claim on
    if (ends && daysBetween(TODAY, lastDay(ends)) > 365 && !own.some((d) => d.tag === 'Warranty'))
      list.push({ id: `doc-missing:warranty:${i.id}`, title: `${w!.title} warranty for the ${i.name.toLowerCase()}`, why: `It runs to ${docDay(ends)}, and you’d need the paper to make a claim.`, start: { title: `${w!.title} ${i.name.toLowerCase()} warranty`, type: 'Warranty', facts: { from: w!.title, ends }, links: link(i) } });
    else if (!own.length) list.push({ id: `doc-missing:item:${i.id}`, title: `Receipt or manual for the ${i.name.toLowerCase()}`, why: 'Its age, price and model help your agent plan for it.', start: { title: `${i.name} receipt`, type: 'Receipt', facts: {}, links: link(i) } });
  }
  return list.filter((m) => !docs.some((d) => d.facts.fills === m.id));
}

/* ---------------- Permits and improvements ---------------- */

export const permitsOf = (docs: HomeDoc[]) => docs.filter((d) => d.tag === 'Permit');

export type Improvement = { id: string; title: string; date?: string; amount: number; receipt?: HomeDoc; permit?: HomeDoc };
/** What you've paid to improve the home, each once however many papers it has, newest first */
export function improvementsOf(docs: HomeDoc[], fresh: boolean): Improvement[] {
  const by = new Map<string, Improvement>();
  for (const d of docs.filter((x) => x.facts.counts === 'Improvement')) {
    const key = d.facts.improvement ?? d.places.find((p) => p.kind === 'Project')?.id ?? d.id;
    const was = by.get(key);
    // Its invoice and its receipt are the same money
    if (was && was.amount >= (d.facts.amount ?? 0)) continue;
    by.set(key, {
      id: key,
      title: d.places.find((p) => p.kind === 'Project')?.label ?? d.title.replace(/ (receipt|invoice)$/i, ''),
      date: d.facts.date,
      amount: d.facts.amount ?? 0,
      receipt: d,
      permit: docs.find((x) => x.tag === 'Permit' && !!d.facts.improvement && x.facts.improvement === d.facts.improvement),
    });
  }
  if (!fresh && !by.has(UNPROVEN.id)) by.set(UNPROVEN.id, UNPROVEN);
  return [...by.values()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
}

/* ---------------- Adding, changing and deleting ---------------- */

/** One you added, with what it says; returns its id */
export function addHomeDoc(fresh: boolean, d: { title: string; type: string; size: string; url?: string; links: LinkTarget[]; facts: Facts }) {
  const { title, type, size, url, links, facts } = d;
  const saved = addLinkedDoc(fresh, { title, type, size, links, ...(url ? { url } : {}) });
  saveFacts(fresh, saved.id, facts);
  logActivity({ category: 'documents', title: `Added ${title}`, detail: links.map((l) => l.label).join(', ') || undefined });
  return saved.id;
}

const setAttached = (fresh: boolean, d: HomeDoc, tasks: Task[], change: (name: string) => string | null) => {
  const { kind, id, attId } = d.att!;
  const next = <T extends { id: string; name: string }>(list: T[]) =>
    list.flatMap((a) => {
      if (a.id !== attId) return [a];
      const name = change(a.name);
      return name === null ? [] : [{ ...a, name }];
    });
  if (kind === 'job') setProjectState(id, (s) => ({ ...s, attachments: next(s.attachments ?? []) }));
  else {
    const t = tasks.find((x) => x.id === id);
    if (t) setAttachments(fresh, t, next(t.attachments));
  }
};

/** Saves Edit Document; returns the id it goes by afterwards (one given other links becomes one of yours) */
export async function saveDocument(fresh: boolean, d: HomeDoc, change: DocChange & { facts: Kept }, tasks: Task[]): Promise<string> {
  const key = await editDocument(fresh, d.editKey, change, d.editKey.startsWith('doc-') ? undefined : { meta: '' });
  const moved = key !== d.editKey;
  saveFacts(fresh, key, { ...d.facts, ...(moved && { was: d.aliases }), ...change.facts });
  if (d.att) setAttached(fresh, d, tasks, () => (moved ? null : change.title));
  return moved ? key : d.id;
}

/** Off the list, and off the project or task it was put on */
export function removeDocs(fresh: boolean, docs: HomeDoc[], tasks: Task[]) {
  docs.filter((d) => d.att).forEach((d) => setAttached(fresh, d, tasks, () => null));
  deleteDocuments(fresh, docs.map((d) => d.editKey));
}

/* ---------------- What your agent reads in a file ---------------- */

export type Read = { title: string; type: string; facts: Facts; links: LinkTarget[] };
/** The helper menu's sample file, which it can read in full */
export const DEMO_FILE = 'home-insurance-renewal-2027.pdf';

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * Prototype: nothing is sent anywhere, so it goes by the file's name: what kind it is, the appliance or project it names,
 * a date and an amount. What isn't there is left for you.
 */
export function readFile(name: string, items: HomeItem[], projects: Project[]): Read {
  if (name === DEMO_FILE)
    return { title: 'Home insurance renewal 2027', type: 'Insurance', facts: { from: 'Saguaro Mutual Insurance', number: 'HO-4471-2290-19', amount: 1910, date: '2027-01-15', ends: '2028-01-15' }, links: [] };
  const base = name.replace(/\.[^.]+$/, '');
  const type = typeIn(base);
  const day = /(20\d{2})[-_. ]?(0[1-9]|1[0-2])[-_. ]?(0[1-9]|[12]\d|3[01])\b/.exec(base);
  const amount = /\$ ?([\d,]+(?:\.\d{2})?)|\b(\d+\.\d{2})\b/.exec(base);
  const text = base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const item = itemIn(text, items);
  const project = projects.find((p) => p.ref && words(text).includes(words(p.ref)));
  return {
    title: sentence(text),
    type: type === 'Other' ? '' : type,
    facts: { ...(day && { date: `${day[1]}-${day[2]}-${day[3]}` }), ...(amount && { amount: Number((amount[1] ?? amount[2]).replace(/,/g, '')) }) },
    links: [...(project ? placeLinks([projectPlace(project)]) : []), ...(item ? placeLinks([itemPlace(item)]) : [])],
  };
}

/** "Is this yours?" (C93): what's still to answer, and what you said isn't yours */
export function useReviewQueue() {
  signal.useChanges();
  const fresh = useNewUser() === 'homeowner';
  const answers = loadAnswers(fresh);
  return { fresh, queue: REVIEWS.filter((r) => !answers[r.id]), aside: REVIEWS.filter((r) => answers[r.id]?.aside) };
}
