import { useNewUser } from '../../prototype/newUser';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import { useTenantInvite } from '../../prototype/tenantInvite';
import type { HomeItem } from '../../data/sample';
import { homeItemsFor, useItemsChanged } from './_items';
import { buildProject, findProjectBase, useProjectStates } from './_project-data';
import { useQuoteRows, type QuoteRow } from './_quotes';
import { findPlanTask } from './_saved-tasks';
import { jobIconKind, type TaskIconKind } from './_task-icon';
import { addDays, addRepeat, dayLabel, daysBetween, docFacts, money, repeatLabel, shownDue, TODAY, useTasks, type Repeat, type TaskLink } from './_tasks';
import { endedOn, tenantJobList, type TenantJob } from './_tenant-jobs';
import { useAllProjects } from './_tenant-jobs-list';
import { dayOf, isoOf, nextVisit } from './_visits';

/**
 * Review change (Budget is one plan): everything the home will likely cost, by when, worked out from what's already in the
 * app, so nothing is typed twice: booked projects (their price), quotes (the lowest in), bills and service plans, tasks
 * that cost real money, a replacement estimate for each appliance (its age and how long most last), and what you add
 * yourself. The estimates are the agent's: marked so, with why, and yours to change or take out. Kept for the visit.
 */
export type BudgetKind = 'Booked' | 'Quote' | 'Bill' | 'Task' | 'Estimate' | 'My Plan';

/** Money back on a replacement when it's done in time */
export type Rebate = { id: string; item: string; from: string; amount: number; ends: string; needs: string };

export type BudgetItem = {
  id: string;
  kind: BudgetKind;
  icon: TaskIconKind;
  title: string;
  /** What it's about, under its name */
  line: string;
  /** The day it's placed on; a year alone sits in the middle of it */
  day: string;
  when: string;
  whenSub?: string;
  amount: number;
  /** A range, as we know it ("$400–$900") */
  range?: string;
  amountSub?: string;
  repeat?: Pick<Repeat, 'every' | 'unit' | 'days' | 'monthBy'>;
  /** Worth putting money away for: a replacement or your own plan */
  save?: boolean;
  item?: HomeItem;
  rebate?: Rebate;
  /** The estimate before you changed it */
  was?: { year: number; amount: number };
  edited?: boolean;
  quote?: QuoteRow;
  job?: TenantJob;
  mine?: OwnPlan;
  /** The plan's own page (a service plan) */
  to?: string;
};

export type OwnPlan = { id: string; title: string; amount: number; year: number; month?: number; repeat?: 'month' | 'year'; links: TaskLink[]; notes?: string; paid?: { date: string; amount: number } };
/** What you've put away so far, and what you put away each month. HouseCue keeps the numbers, never the money */
export type Fund = { saved: number; monthly?: number };
type Edit = { year?: number; month?: number; amount?: number };
type State = { edits: Record<string, Edit>; out: string[]; mine: OwnPlan[]; fund?: Fund };

/* ---------- what's saved for the visit ---------- */

const signal = createSignal();
const key = (fresh: boolean) => (fresh ? 'hc-new-owner-budget' : 'hc-budget');
const SAMPLE: State = {
  edits: {},
  out: [],
  mine: [{ id: 'mine-paint', title: 'Paint the outside of the house', amount: 5000, year: 2030, links: [], notes: 'Ask for a color that stays cool in the sun.' }],
  fund: { saved: 2400, monthly: 250 },
};
const read = (fresh: boolean): State => loadJson<State>('session', key(fresh), fresh ? { edits: {}, out: [], mine: [] } : SAMPLE);
const change = (fresh: boolean, f: (s: State) => State) => (saveJson('session', key(fresh), f(read(fresh))), signal.emit());

export const saveFund = (fresh: boolean, fund: Fund) => change(fresh, (s) => ({ ...s, fund }));
export const editEstimate = (fresh: boolean, id: string, e: Edit | null) =>
  change(fresh, (s) => {
    const { [id]: _was, ...rest } = s.edits;
    return { ...s, edits: e ? { ...rest, [id]: e } : rest };
  });
export const takeOut = (fresh: boolean, id: string, out: boolean) => change(fresh, (s) => ({ ...s, out: out ? [...s.out.filter((x) => x !== id), id] : s.out.filter((x) => x !== id) }));
export const saveOwn = (fresh: boolean, p: OwnPlan) => change(fresh, (s) => ({ ...s, mine: s.mine.some((x) => x.id === p.id) ? s.mine.map((x) => (x.id === p.id ? p : x)) : [...s.mine, p] }));
export const removeOwn = (fresh: boolean, id: string) => change(fresh, (s) => ({ ...s, mine: s.mine.filter((x) => x.id !== id) }));

/* ---------- dates ---------- */

export const THIS_YEAR = Number(TODAY.slice(0, 4));
/** The years shown: the rest of this one and the next five */
export const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR + i);
const LAST_DAY = `${THIS_YEAR + 5}-12-31`;
/** Further off than this it isn't worth a line yet (a tile roof) */
const HORIZON = THIS_YEAR + 10;
export const YEAR_OUT = addDays(TODAY, 365);
const QUARTER_OUT = addDays(TODAY, 92);
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** A year, or a month in it, as a day: never one that's gone */
const dayIn = (year: number, month?: number) => {
  const day = `${year}-${String(month ?? 7).padStart(2, '0')}-${month ? '15' : '01'}`;
  return day > TODAY ? day : addDays(TODAY, 14);
};
const whenIn = (year: number, month?: number) => (month ? `${MONTHS[month - 1].slice(0, 3)} ${year}` : `About ${year}`);

export const GROUPS = ['Next 3 Months', 'Later in the Next 12 Months', '1 to 5 Years', `After ${THIS_YEAR + 5}`] as const;
export const groupOf = (i: Pick<BudgetItem, 'day'>) => GROUPS[i.day <= QUARTER_OUT ? 0 : i.day <= YEAR_OUT ? 1 : i.day <= LAST_DAY ? 2 : 3];

/** Each time it has to be paid, up to a day */
function timesUntil(i: BudgetItem, until: string): string[] {
  const out: string[] = [];
  for (let d = i.day; d <= until && out.length < 400; d = addRepeat(d, i.repeat!)) {
    out.push(d);
    if (!i.repeat) break;
  }
  return out;
}
/** What it comes to by a day, or in a year; a rebate it's in time for comes off */
export const inTime = (i: BudgetItem) => !!i.rebate && i.day <= i.rebate.ends;
export const costOf = (i: BudgetItem) => i.amount - (inTime(i) ? i.rebate!.amount : 0);
export const costBy = (i: BudgetItem, until: string) => timesUntil(i, until).length * costOf(i);
export const costIn = (i: BudgetItem, year: number) => timesUntil(i, `${year}-12-31`).filter((d) => d.startsWith(String(year))).length * costOf(i);

/* ---------- the agent's estimates ---------- */

/** A typical price to replace each kind, put in (sample prices for Phoenix) */
const REPLACE_COST: Record<string, number> = {
  'ac / heat pump': 6200, furnace: 4200, 'evaporative cooler': 2400, 'water heater': 1650, 'water softener': 1600, 'water filtration': 700, dryer: 850, washer: 950, refrigerator: 1800, freezer: 800,
  dishwasher: 900, 'range / oven': 1100, cooktop: 800, microwave: 350, 'range hood': 450, 'garbage disposal': 280, 'pool pump': 1200, 'garage door opener': 450, 'ceiling fans': 600, 'ceiling fan': 250,
  'smoke alarms': 160, 'smoke / co alarm': 45, irrigation: 350, 'bath exhaust fan': 300, 'attic fan': 500, 'sump pump': 600, toilet: 350, thermostat: 250, grill: 500, roof: 18000,
};
/** A typical price for work out for quotes, until one comes in */
const WORK_COST: [RegExp, number][] = [[/roof coat/i, 2400]];

const lifeOf = (item: HomeItem) => {
  const m = /(\d+)(?:\s*[–-]\s*(\d+))?/.exec(item.life);
  return m ? { from: Number(m[1]), to: Number(m[2] ?? m[1]) } : null;
};
export const lifeText = (item: HomeItem) => item.life.replace(/\s*\(Care Library\)$/, '');
/** What it's called when you replace it: only the controller of the irrigation, not the pipes */
const fullName = (name: string) => (name === 'Irrigation' ? 'Irrigation Controller' : name);
/** "AC / Heat Pump" → AC / heat pump; "Water Heater" → water heater */
export const itemWords = (name: string) => fullName(name).split(' ').map((w) => (/^[A-Z]{2}/.test(w) ? w : w.toLowerCase())).join(' ');

/** When to be ready to replace it: a third of the way through the ages most last to, so it's early rather than late */
const readyYear = (item: HomeItem) => {
  const life = lifeOf(item);
  return item.installed && life ? Math.max(THIS_YEAR + 1, item.installed + life.from + Math.round((life.to - life.from) / 3)) : null;
};

const REBATE_FOR: Record<string, string> = { 'srp-rebate': 'ac', 'rheem-rebate': 'water-heater' };
export const REBATES: Rebate[] = Object.entries(REBATE_FOR).map(([id, item]) => {
  const f = docFacts({ kind: 'Budget item', id, title: '', to: '' })!;
  return { id, item, from: f.provider, amount: Number(f.amount!.match(/\d+/)![0]), ends: f.ends!, needs: f.needs! };
});

/** Work that replaces an appliance, by its title ("Water heater replacement") */
const replaces = (title: string, item: HomeItem) => title.toLowerCase().includes(item.name.toLowerCase()) && /replac/i.test(title);

/* ---------- the plan ---------- */

const words = (s: string) => s.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
/** The same work, already in the plan as a quote or a project ("Flush water heater", "Water heater flush") */
const sameWork = (a: string, b: string) => words(a).filter((w) => words(b).includes(w)).length >= 3;
/** "$400–$900 a room" → 650; nothing for supplies under $50, a price by the square foot, or free ones */
function usualCost(text?: string): { amount: number; range: string } | null {
  const m = text?.match(/^\$(\d[\d,]*)(?:–\$(\d[\d,]*))?(?! a sq)/);
  if (!m || /sq ft/.test(text!)) return null;
  const [lo, hi] = [m[1], m[2] ?? m[1]].map((n) => Number(n.replace(/,/g, '')));
  const amount = Math.round((lo + hi) / 2);
  return amount >= 50 ? { amount, range: lo === hi ? money(lo) : `${money(lo)}–${money(hi)}` } : null;
}
/** "Nov 21" → a day this winter: months already gone are next year's */
const quoteDay = (label?: string) => {
  const m = label?.match(/(\w{3})\w* (\d{1,2})/);
  const at = m ? MONTHS.findIndex((x) => x.startsWith(m[1])) + 1 : 0;
  return at ? `${at >= 11 ? THIS_YEAR : THIS_YEAR + 1}-${String(at).padStart(2, '0')}-${m![2].padStart(2, '0')}` : null;
};

export type Spent = { id: string; title: string; line: string; date: string; label: string; amount: number; project?: string; task?: string };

export function useBudget() {
  signal.useChanges();
  useItemsChanged();
  const fresh = useNewUser() === 'homeowner';
  const { persona } = useTenantInvite();
  const states = useProjectStates();
  const projects = useAllProjects();
  const quotes = useQuoteRows();
  const { all: allTasks, tasks } = useTasks();
  const state = read(fresh);
  const samples = tenantJobList(persona);
  const built = projects.flatMap((j) => {
    const base = findProjectBase(j.id, samples);
    return base ? [{ j, p: buildProject(base, states[j.id] ?? {}) }] : [];
  });

  /* Booked: the price agreed, less what's been paid already */
  const booked = built
    .filter(({ p }) => !p.closed && p.total > 0)
    .map(({ j, p }): BudgetItem => {
      const at = dayOf(nextVisit(p)?.when ?? j.when ?? j.next);
      const day = at ? isoOf(at) : TODAY;
      return {
        id: `job:${j.id}`,
        kind: 'Booked',
        icon: (j.icon as TaskIconKind | undefined) ?? jobIconKind(j.title),
        title: j.title,
        line: [p.ref, p.pro?.name].filter(Boolean).join(' · '),
        day: day < TODAY ? TODAY : day,
        when: day <= TODAY ? 'Now' : dayLabel(day),
        whenSub: j.status,
        amount: p.money.held || Math.max(0, p.total - p.money.logged),
        amountSub: p.money.held ? 'Held on your card' : undefined,
        job: j,
      };
    })
    .filter((i) => i.amount > 0);

  /* Quotes: the lowest one in. One for replacing an appliance is that appliance's line instead */
  const open = quotes.filter((q) => q.open);
  const items = homeItemsFor(fresh);
  const forItem = (item: HomeItem) => open.find((q) => q.about.toLowerCase().startsWith(item.name.toLowerCase()) && replaces(q.title, item));
  const merged = new Set(items.flatMap((i) => forItem(i)?.id ?? []));
  const typical = (q: QuoteRow) => WORK_COST.find(([re]) => re.test(q.title))?.[1];
  const priced = open.filter((q) => !merged.has(q.id) && (q.low ?? typical(q)) !== undefined);
  const quoted = priced.map((q): BudgetItem => {
    const day = quoteDay(q.expires);
    return {
      id: `quote:${q.id}`,
      kind: 'Quote',
      icon: q.icon,
      title: q.title,
      line: `${q.ref} · ${q.about}`,
      day: day ?? addDays(TODAY, 30),
      when: day ? dayLabel(day) : 'When you choose',
      whenSub: day ? 'Choose a pro by' : undefined,
      amount: q.low ?? typical(q)!,
      amountSub: q.low !== undefined ? (q.received > 1 ? `Lowest of ${q.received} quotes` : 'The one quote in') : 'Typical price',
      quote: q,
    };
  });

  /* Bills and tasks: an amount you set, or what it usually costs when that's real money */
  const elsewhere = [...booked, ...quoted];
  const costing = tasks.flatMap((t): BudgetItem[] => {
    const due = shownDue(t);
    if (t.off || t.done || !due || t.project) return [];
    const usual = t.amount == null ? usualCost(findPlanTask(t.id)?.cost) : null;
    const amount = t.amount ?? usual?.amount;
    if (!amount) return [];
    // A service plan pays for it, or it's already here as a quote or a project
    if (t.amount == null && (t.links.some((l) => l.kind === 'Service plan') || elsewhere.some((e) => sameWork(e.title, t.title)))) return [];
    const day = due < TODAY ? TODAY : due;
    return [
      {
        id: `task:${t.id}`,
        kind: t.type === 'Reminder' ? 'Bill' : 'Task',
        icon: t.icon,
        title: t.title,
        line: [t.ref, t.system || t.about].filter(Boolean).join(' · '),
        day,
        when: due < TODAY ? 'Now' : dayLabel(due),
        whenSub: t.repeat ? repeatLabel(t.repeat) : undefined,
        amount,
        range: usual?.range,
        amountSub: usual ? 'Usual cost' : undefined,
        repeat: t.repeat ?? undefined,
      },
    ];
  });
  const servicePlans: BudgetItem[] = fresh
    ? []
    : [{ id: 'plan:desert-air', kind: 'Bill', icon: 'ac-unit', title: 'Desert Air HVAC care', line: 'SP-1042 · Service plan', day: '2026-12-04', when: 'Dec 4', whenSub: 'Every month', amount: 15, repeat: { every: 1, unit: 'month' }, to: 'C70' }];

  /* The agent's estimates */
  const estimates = items.flatMap((item): (BudgetItem & { out: boolean })[] => {
    const year = readyYear(item);
    const cost = REPLACE_COST[item.name.toLowerCase()];
    if (!year || !cost || year > HORIZON || built.some(({ j, p }) => !p.closed && replaces(j.title, item))) return [];
    const id = `est:${item.id}`;
    const e = state.edits[id] ?? {};
    const q = forItem(item);
    const y = e.year ?? year;
    return [
      {
        id,
        kind: q ? 'Quote' : 'Estimate',
        icon: item.icon,
        title: `Replace the ${fullName(item.name)}`,
        line: `From ${item.installed} · most last ${lifeText(item)}`,
        day: dayIn(y, e.month),
        when: whenIn(y, e.month),
        whenSub: e.year ? 'You picked this' : undefined,
        amount: e.amount ?? q?.low ?? cost,
        amountSub: e.amount ? 'You set this' : q?.low !== undefined ? (q.received > 1 ? `Lowest of ${q.received} quotes` : 'The one quote in') : 'Typical price',
        save: true,
        item,
        rebate: fresh ? undefined : REBATES.find((r) => r.item === item.id && r.ends >= TODAY),
        was: { year, amount: q?.low ?? cost },
        edited: !!state.edits[id],
        quote: q,
        out: state.out.includes(id),
      },
    ];
  });

  const mine = state.mine
    .filter((m) => !m.paid)
    .map((m): BudgetItem => ({
      id: m.id,
      kind: 'My Plan',
      icon: jobIconKind(m.title),
      title: m.title,
      line: m.links.map((l) => l.title).join(', ') || 'Added by you',
      day: dayIn(m.year, m.month),
      when: whenIn(m.year, m.month),
      whenSub: m.repeat ? (m.repeat === 'month' ? 'Every month' : 'Every year') : undefined,
      amount: m.amount,
      repeat: m.repeat && { every: 1, unit: m.repeat },
      save: !m.repeat,
      mine: m,
    }));

  const byDay = (a: BudgetItem, b: BudgetItem) => (a.day < b.day ? -1 : a.day > b.day ? 1 : b.amount - a.amount);
  const plan: BudgetItem[] = [...booked, ...quoted, ...costing, ...servicePlans, ...estimates.filter((e) => !e.out), ...mine].sort(byDay);

  /* What this year has cost: finished projects, and bills and tasks marked done with what they cost */
  const thisYear = (iso: string) => iso.startsWith(String(THIS_YEAR));
  const spent: Spent[] = [
    ...built
      .filter(({ p }) => p.stage === 'done' && p.total > 0)
      .map(({ j, p }): Spent => {
        const at = endedOn(j);
        const date = at > Date.parse('2100-01-01') ? TODAY : new Date(at).toISOString().slice(0, 10);
        const day = /\b\d{1,2}(,|$| ·)/.test(`${j.when ?? ''} ${j.next}`.trim()) || j.ended;
        return { id: j.id, title: j.title, line: [p.ref, p.pro?.name].filter(Boolean).join(' · '), date, label: date === TODAY ? 'Today' : day ? dayLabel(date) : MONTHS[Number(date.slice(5, 7)) - 1], amount: p.total, project: j.id };
      }),
    ...allTasks.flatMap((t) => t.history.filter((h) => h.what === 'Done' && h.cost && !h.project).map((h, i): Spent => ({ id: `${t.id}:${h.date}:${i}`, title: t.title, line: [t.ref, t.type === 'Reminder' ? 'Bill' : 'Done by you'].join(' · '), date: h.date, label: dayLabel(h.date), amount: h.cost!, task: t.id }))),
    ...state.mine.flatMap((m): Spent[] => (m.paid ? [{ id: m.id, title: m.title, line: 'My plan', date: m.paid.date, label: dayLabel(m.paid.date), amount: m.paid.amount }] : [])),
  ]
    .filter((s) => thisYear(s.date))
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  return { fresh, plan, out: estimates.filter((e) => e.out), unpriced: open.filter((q) => !merged.has(q.id)).length - priced.length, spent, fund: state.fund, mine: state.mine };
}
export type Budget = ReturnType<typeof useBudget>;

/* ---------- what to set aside ---------- */

const monthsTo = (day: string) => Math.max(1, daysBetween(TODAY, day) / 30.4);

/**
 * What to put away each month so there's enough each time one of the big ones comes: replacements and your own plans in
 * the next five years, less what's put away already. `for`: the one that needs it most. With what you say you put away
 * each month, whether that will do, and if not how much short and by when.
 */
export function setAside(plan: BudgetItem[], fund?: Fund) {
  const big = plan.filter((i) => i.save && i.day <= LAST_DAY);
  const saved = fund?.saved ?? 0;
  let sum = 0;
  let need = 0;
  let forItem: BudgetItem | undefined;
  let short = 0;
  let shortAt: BudgetItem | undefined;
  for (const i of big) {
    sum += costOf(i);
    const each = (sum - saved) / monthsTo(i.day);
    if (each > need) [need, forItem] = [each, i];
    const gap = sum - saved - (fund?.monthly ?? 0) * monthsTo(i.day);
    if (gap > short) [short, shortAt] = [gap, i];
  }
  const monthly = Math.ceil(need / 5) * 5;
  // Within a few dollars of the suggestion counts as on track
  return { monthly, total: sum, count: big.length, forItem, short: fund?.monthly !== undefined && fund.monthly < monthly ? Math.ceil(short / 10) * 10 : 0, shortAt };
}
