import type { StatusTone } from '../../../components/StatusPill/StatusPill';
import { listJoin, plural } from '../../format';
import { ensureQuoteConvo, OWNER, sendMessage } from '../../messages/store';
import { PRO_NAME } from '../../standing/store';
import { parseLabel, projectMoney as money, PROJECT_TODAY, setProjectState, type ChangeOrder, type Project, type ScopeItem } from './_project-data';
import { partyFor } from './_project-parts';
import { withUpdate, type ExtraAsk, type PrepItem, type ProjectState, type ProjectUpdate, type WorkSection } from './_project-state';
import { sectionsKey, splitText, type Section } from './_sections';
import { askVisits } from './_visit-actions';
import { askedOf, dayOf as visitDay, daysAfter, nextVisit, savedVisits, toCome, visitAskId, visitsOf, whenLabel } from './_visits';
import { isQuiet, quietText, quietWord, withQuiet, type Quiet } from './_quiet';
import type { Quietable } from './_quiet-ui';
import { adviceFor } from './_quote-advice';

/**
 * Review change (projects your agent watches): what your agent makes of a project, worked out from the record: how it's
 * going against your finish date, spending limit and checks; the plan, with what slipped; what it sees in the pro's photos;
 * whether an extra charge is fair; and what it says to the pro in your name, word for word. The cards are in
 * _project-agent.tsx and _project-work.tsx. Your agent advises: approving, verifying and paying are always yours.
 */

const DAY = 86_400_000;
const NOW = Date.parse(`${PROJECT_TODAY}T00:00Z`);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Nov 21" (no weekday: the samples' visits keep their own) */
const dayText = (t: number) => {
  const d = new Date(t);
  return t === NOW ? 'Today' : `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
};
const needDay = (p: Project) => (p.needBy ? Date.parse(`${p.needBy}T00:00Z`) : undefined);

/** The work's warranty, once it has run out */
export const coverEnded = (p: Project) => !!p.warranty && (parseLabel(p.warranty.until)?.getTime() ?? NOW) < NOW;

/** Work in progress or still to come, with someone doing it */
export const underWay = (p: Project) => !p.closed && !p.isQuote;
/** There's a pro your agent can write to */
export const canWrite = (p: Project) => !!p.pro && !p.outside;
/** Your agent looks after it, or you do */
export const watched = (p: Project) => !p.selfRun && !!p.pro;

export const spendLimit = (p: Project): number | undefined => p.mine.goals?.limit ?? (Number(p.budget?.match(/^Up to \$([\d,]+)/)?.[1].replace(/,/g, '')) || undefined);
export const waitingChange = (p: Project) => p.changeOrders.find((c) => c.status === 'Waiting on you');
export const flagsOf = (p: Project) => p.mine.flags ?? {};
export const isVerified = (p: Project, s: ScopeItem) => !!s.verifiedOn || !!p.mine.verified?.includes(s.id);
export const allVerified = (p: Project) => p.scope.length > 0 && p.scope.every((s) => isVerified(p, s));

/* The split into sections (_sections.ts) */
/** The pro's split, waiting for your OK; [] is one payment at the end */
export const splitAsk = (p: Project): WorkSection[] | undefined => (canSplit(p) ? p.mine.plan?.proposed : undefined);
const splitId = (list: WorkSection[]) => `split:${sectionsKey(list)}`;
/** Until something's been paid, while there's work to do */
export const canSplit = (p: Project) => canWrite(p) && !p.payDirect && !!p.price && (p.phase === 2 || p.stage === 'in-progress') && !p.mine.paid?.length && !p.mine.early?.length;
/** A finished section that's yours to check, then pay. The last one is paid when you sign off */
export const sectionNow = (p: Project): Section | undefined => (p.stage === 'in-progress' ? p.sections.slice(0, -1).find((s) => s.state === 'check' || s.state === 'ready') : undefined);
/** Extra work you asked for that they haven't answered */
export const openAsks = (p: Project): ExtraAsk[] => (p.mine.asks ?? []).filter((a) => a.state === 'asked');

/** When the work should be done, and how that sits with the day you wanted it by (days to spare; under 0 is late) */
export function finishOf(p: Project): { day?: number; label: string; spare?: number } {
  // With more than one visit, it's done at the last
  const last = Math.max(...toCome(p).flatMap((v) => (v.day === undefined || v.fix ? [] : [v.day])));
  const day = p.stage === 'in-progress' ? Math.max(NOW, last) : p.phase >= 4 ? undefined : Number.isFinite(last) ? last : visitDay(p.visit?.when);
  const need = needDay(p);
  return { day, label: day === undefined ? 'Not set' : dayText(day), spare: day !== undefined && need !== undefined ? Math.round((need - day) / DAY) : undefined };
}
/** What a new time does to your deadline, in words */
export function effectOf(p: Project, when: string, visitId = 'first'): string {
  const others = toCome(p).flatMap((v) => (v.id === visitId || v.day === undefined ? [] : [v.day]));
  const at = visitDay(when);
  const day = at === undefined ? undefined : Math.max(at, ...others);
  const need = needDay(p);
  if (day === undefined || need === undefined) return 'You haven’t set a finish date, so nothing else moves.';
  const spare = Math.round((need - day) / DAY);
  return spare < 0 ? `That’s ${plural(-spare, 'day')} past the ${dayText(need)} date you wanted.` : `You’d still make your ${dayText(need)} date${spare ? `, with ${plural(spare, 'day')} to spare` : ', just'}.`;
}

/* ---------------- How it's going ---------------- */

export type Health = { label: 'On Track' | 'Needs You' | 'At Risk' | 'Off Track' | 'Done' | 'Not Booked' | 'Tracking Only' | 'Snoozed' | 'Ignored'; tone: StatusTone };
const HEALTH: Record<Health['label'], StatusTone> = { 'On Track': 'success', 'Needs You': 'warning', 'At Risk': 'warning', 'Off Track': 'danger', Done: 'success', 'Not Booked': 'neutral', 'Tracking Only': 'neutral', Snoozed: 'neutral', Ignored: 'neutral' };
const health = (label: Health['label']): Health => ({ label, tone: HEALTH[label] });

/** What's waiting on you, by the id of its need below: it counts under Needs You unless it's snoozed or ignored */
const changeAsk = (c: ChangeOrder) => `change:${c.label}:${c.amount}`;
function asksOf(p: Project): string[] {
  if (p.isQuote) return [];
  // Visits they asked for, or a new time; the first visit's is `late` below
  const visits = askedOf(p, 'you').filter((v) => v.id !== 'first').map(visitAskId);
  if (p.closed) return visits;
  const change = waitingChange(p);
  const section = sectionNow(p);
  const visit = p.visit || (!p.outside && p.stage !== 'scheduled') ? [] : ['visit'];
  if (p.outside) return visit;
  return [
    ...(p.mine.late && p.phase === 2 ? [`late:${p.mine.late.when}`] : []),
    ...visits,
    ...(change ? [changeAsk(change)] : []),
    ...(splitAsk(p) ? [splitId(splitAsk(p)!)] : []),
    ...(section ? [`section:${section.id}:${section.state}`] : []),
    ...(p.stage === 'needs-access' ? ['access'] : p.stage === 'sign-off' ? [allVerified(p) ? 'signoff' : 'check'] : p.stage === 'disputed' ? [p.mine.saysFixed ? 'fix-check' : 'fix'] : []),
    ...visit,
  ];
}
export const needsYou = (p: Project) => asksOf(p).some((id) => !isQuiet(p.mine.quiet?.[id]));

/** Its needs with their Snooze and Ignore, for _quiet-ui.tsx */
export const quietables = (p: Project, needs: Need[]): Quietable[] => needs.map((n) => ({ id: n.id, text: n.text, leave: n.leave, now: p.mine.quiet?.[n.id], set: (q) => quietNeed(p, n, q) }));

/** One word for where it stands (the page and the Projects list); none for one that's cancelled */
export function healthOf(p: Project): Health | undefined {
  if (p.isQuote || p.phase < 0) return undefined;
  // Nothing they do reaches your agent, so it can't say how it's going
  if (p.outside) return health('Tracking Only');
  if (p.stage === 'done') return p.mine.cameBack ? health('Off Track') : health('Done');
  if (p.stage === 'disputed') return health('Off Track');
  if (!p.pro) return health('Not Booked');
  const { spare } = finishOf(p);
  const limit = spendLimit(p);
  if (p.stage === 'needs-access' || (spare !== undefined && spare < 0) || (limit !== undefined && p.total > limit)) return health('At Risk');
  const asks = asksOf(p).map((id) => p.mine.quiet?.[id]);
  if (asks.length) return health(quietWord(asks) ?? 'Needs You');
  return health('On Track');
}

/** Where to do something about it */
export type Need = { /** New when what it asks changes, so one you ignored comes back */ id: string; text: string; tab: 'overview' | 'plan' | 'work' | 'payments'; go: string; /** What stays as it is while it's snoozed or ignored */ leave?: string };
/** `needs`: what it's asking you now; `quiet`: what you snoozed or ignored */
export type Watch = { health: Health; title: string; body: string; doing: string[]; needs: Need[]; quiet: Need[]; unsure?: string };

/** Snooze or ignore something it needs, or bring it back (null) */
export const quietNeed = (p: Project, n: Need, q: Quiet | null) =>
  record(p, { by: 'you', title: `${q ? quietText(q) : 'Brought back'}: ${n.text.replace(/[.]$/, '')}` }, (s) => ({ ...s, quiet: withQuiet(s.quiet, n.id, q) }));

/** Your agent's update: how it's going, what it's doing, what it needs from you and what it can't tell */
export function watchOn(p: Project): Watch | undefined {
  const w = allOn(p);
  if (!w) return undefined;
  const quiet = w.needs.filter((n) => isQuiet(p.mine.quiet?.[n.id]));
  return { ...w, needs: w.needs.filter((n) => !quiet.includes(n)), quiet };
}
function allOn(p: Project): Omit<Watch, 'quiet'> | undefined {
  const h = healthOf(p);
  if (!h || !p.pro) return undefined;
  const pro = p.pro.name;
  const { spare } = finishOf(p);
  const need = needDay(p);
  const change = waitingChange(p);
  const advice = adviceFor(p.title, p.description);
  // Asking for more photos was for pricing it, before anyone was hired
  const unsure = advice.read.unsure.replace(/ More photos.*$/, '');
  const next = nextVisit(p);
  // More than one: the last is when it's finished
  const many = toCome(p).filter((v) => !v.fix).length > 1;
  const visit = p.visit && (next?.when ?? p.visit.when);
  const done = p.scope.filter((s) => s.proDone).length;
  const limit = spendLimit(p);
  const flagged = Object.keys(flagsOf(p)).length;
  // Handled by you: your agent hasn't looked at the photos
  const unclear = p.selfRun ? [] : p.scope.filter((s) => s.proDone && !isVerified(p, s) && checkOn(p, s).kind !== 'good');
  const late = spare !== undefined && spare < 0;
  const needs: Need[] = [];
  if (p.mine.late && p.phase === 2) needs.push({ id: `late:${p.mine.late.when}`, leave: `${pro} is still waiting for your answer.`, text: `Say yes or no to the new time: ${p.mine.late.when}.`, tab: 'plan', go: 'Answer' });
  for (const v of askedOf(p, 'you').filter((x) => x.id !== 'first'))
    needs.push({ id: visitAskId(v), leave: v.isNew ? 'It isn’t booked until you say yes.' : 'That visit keeps its time until you answer.', text: v.isNew ? `Say yes or no to a visit: ${v.what}, ${v.ask!.when}.` : `Say yes or no to a new time for “${v.what}”: ${v.ask!.when}.`, tab: 'plan', go: 'Answer' });
  if (change) needs.push({ id: changeAsk(change), leave: 'It isn’t approved, and nothing extra starts until you answer.', text: `Decide on “${change.label}”${change.amount ? `, ${money(change.amount)} more` : ''}.`, tab: 'work', go: 'Review Change' });
  const split = splitAsk(p);
  if (split) needs.push({ id: splitId(split), leave: 'The payment stays as you agreed it.', text: split.length ? `Say yes or no to paying in ${split.length} parts, each after you check it.` : 'Say yes or no to one payment at the end.', tab: 'payments', go: 'See the Split' });
  const section = sectionNow(p);
  if (section) needs.push({ id: `section:${section.id}:${section.state}`, leave: `${money(section.amount)} stays on hold until you approve it.`, text: section.state === 'ready' ? `You’ve checked ${section.name}. Approve it to pay ${money(section.amount)}.` : `${section.name} is finished. Check it, then approve ${money(section.amount)}.`, tab: 'work', go: section.state === 'ready' ? 'Approve It' : 'Check It' });
  if (limit !== undefined && p.total > limit) needs.push({ id: `limit:${p.total}`, leave: 'Your limit stays the same.', text: `The price is ${money(p.total - limit)} over your ${money(limit)} limit. Raise the limit, or talk to ${pro}.`, tab: 'payments', go: 'See Price' });

  if (p.outside) {
    if (!p.closed && !visit) needs.push({ id: 'visit', leave: 'It has no visit time until you add one.', text: `Agree a visit time with ${pro.replace(/\.$/, '')}, then add it here.`, tab: 'plan', go: 'See Plan' });
    return {
      health: h,
      title: p.closed ? 'You marked this one done.' : `You’re tracking this one yourself. ${pro} isn’t on HouseCue.`,
      body: p.closed
        ? `If ${pro} gave you an invoice or a warranty, add it to Documents and I’ll keep it with your home.`
        : 'We haven’t checked their license or insurance, and our guarantees and payment protection don’t apply. I can’t contact them or tell you how it’s going.',
      doing: ['Questions worth asking them, on Plan', 'A look at any photos you add, on Work', 'Your dates, price, notes and files, all in one place'],
      needs,
    };
  }

  switch (p.stage) {
    case 'done':
      return {
        health: h,
        title: p.mine.cameBack ? `I’ve asked ${pro} to come back.` : p.mine.stillGood ? 'Still going strong. Nothing for you to do.' : coverEnded(p) && !p.money.holdback ? 'It’s done. Nothing for you to do.' : 'It’s done, and I’m still keeping an eye on it.',
        body: p.mine.doneDirect ? `You marked it done and paid ${pro} directly. Add their invoice or warranty to Documents and I’ll keep it with your home.` : p.mine.cameBack ? `You told me: “${p.mine.cameBack}” ${p.warranty && !coverEnded(p) ? `It’s covered until ${p.warranty.until}, so there shouldn’t be a charge.` : 'I’ll tell you what they say.'}` : `${p.warranty ? `${p.warranty.label} ${coverEnded(p) ? 'ended' : 'runs until'} ${p.warranty.until}.` : ''} ${p.money.holdback ? `The last ${money(p.money.holdback.amount)} is held until ${p.money.holdback.until}, so tell me before then if anything comes back.` : ''}`.trim(),
        doing: [p.warranty && !coverEnded(p) ? `Reminding you before the warranty ends on ${p.warranty.until}` : 'Keeping the record of what was done', ...(p.invoice ? ['Keeping the invoice, photos and warranty with your home'] : [])],
        needs,
      };
    case 'disputed':
      return {
        health: h,
        title: 'Your money is safe while this gets fixed.',
        body: `${money(p.money.held)} stays frozen. ${pro} has 2 days to come back, and HouseCue support steps in if they don’t.`,
        doing: [`Watching for ${pro}’s reply`, 'Keeping your notes and photos together, in case support needs them'],
        needs: [{ id: p.mine.saysFixed ? 'fix-check' : 'fix', leave: 'Your payment stays frozen until you say it’s fixed.', text: p.mine.saysFixed ? 'They say it’s fixed. Check it, then say so.' : p.selfRun ? 'When they’ve been back, check it again and say it’s fixed.' : 'When they’ve been back, check it again and tell me it’s fixed.', tab: 'work', go: 'See Fix Plan' }],
        unsure: 'whether it needs a new part. If it does, they should tell you before the 2 days are up.',
      };
    case 'sign-off':
      return {
        health: h,
        title: allVerified(p) ? 'You’ve checked it all. It’s ready to sign off.' : flagged ? `Don’t sign off yet: you flagged ${plural(flagged, 'thing')}.` : 'Have a look before you pay.',
        body: allVerified(p)
          ? 'Once you sign off, 90% goes to the pro. After that, only the last 10% is still held.'
          : unclear.length
            ? `I went through ${pro}’s photos. ${p.scope.length - unclear.length} of ${p.scope.length} look right to me, and ${unclear.length === 1 ? 'one I can’t confirm' : `${unclear.length} I can’t confirm`}. You’re the one who can touch it and try it.`
            : `I went through ${pro}’s photos and they look right to me. Try it yourself before you sign off.`,
        doing: ['Holding your payment until you say so', ...(Object.values(p.mine.proof ?? {}).includes('asked') ? [`Waiting on a photo from ${pro}`] : [])],
        needs: [...(allVerified(p) ? [{ id: 'signoff', leave: 'Nothing is paid until you sign off.', text: 'Sign off when you’re happy.', tab: 'work' as const, go: 'Sign Off' }] : [{ id: 'check', leave: 'Nothing is paid until you sign off.', text: `Check ${unclear.length ? `the ${plural(unclear.length, 'item')} I can’t confirm first` : 'each item'}.`, tab: 'work' as const, go: 'Check the Work' }])],
        unsure,
      };
    case 'in-progress':
      return {
        health: h,
        title: section ? `${section.name} is finished, and it’s yours to check.` : next?.status === 'Booked' ? `${pro} is back ${next.when}.` : change ? 'The work is moving, but they’re waiting on you.' : late ? (many ? 'The last visit is past the day you wanted.' : 'They’re working, but it’s past the day you wanted.') : 'The work is going to plan.',
        body: `${done} of ${p.scope.length} items are done. ${need !== undefined && !late ? `You wanted it by ${dayText(need)}, and that still looks right.` : ''}`.trim(),
        doing: ['Checking each photo as it comes in', change ? 'Making sure nothing extra starts until you answer' : 'Watching for extra charges'],
        needs,
        unsure,
      };
    default:
      if (p.stage === 'needs-access') needs.push({ id: 'access', leave: 'They won’t come back until there’s a new time.', text: 'Pick a new time, and say how they get in.', tab: 'plan', go: 'See Plan' });
      else if (!visit) needs.push({ id: 'visit', leave: 'Nothing is booked until there’s a time.', text: `Agree a visit time with ${pro.replace(/\.$/, '')}.`, tab: 'plan', go: 'See Plan' });
      else {
        if (late) needs.push({ id: `deadline:${p.needBy}:${visit}`, leave: many ? 'The visits and your deadline stay as they are.' : 'The visit and your deadline stay as they are.', text: many ? 'Ask for earlier visits, or move your deadline.' : 'Ask for an earlier visit, or move your deadline.', tab: 'plan', go: 'See Plan' });
        const left = readyFor(p).filter((r) => !p.mine.ready?.includes(r.id)).length;
        // A list the pro changed is a new ask, so one you ignored comes back
        const list = p.mine.plan?.prep;
        if (left) needs.push({ id: list ? `ready:${list.map((r) => r.text).join('|')}` : 'ready', leave: 'The list stays on Plan.', text: `${plural(left, 'thing')} to get ready before they come.`, tab: 'plan', go: 'Get Ready' });
      }
      return {
        health: h,
        title: p.stage === 'needs-access' ? 'They couldn’t get in, so we’ve lost a visit.' : !visit ? 'Nothing’s moving until there’s a visit time.' : p.mine.work?.way ? `${pro} is on the way.` : late ? `The ${many ? 'last ' : ''}visit is ${plural(-spare!, 'day')} later than you wanted.` : p.mine.late ? `${pro} asked to come later.` : 'Everything’s lined up for the visit.',
        body: !visit ? `${pro} is yours, but there’s no time booked.` : `${/today/i.test(visit) ? 'They come today' : `The ${many ? 'first ' : ''}visit is ${visit}`}${many ? `, and the last is ${toCome(p).filter((v) => !v.fix).pop()!.when}` : ''}. ${need === undefined ? 'You haven’t set a finish date. Add one and I’ll hold them to it.' : late ? `You wanted it done by ${dayText(need)}.` : `That leaves ${spare ? `${plural(spare!, 'day')} to spare` : 'no spare days'} before your ${dayText(need)} date.`}`,
        doing: [
          ...(canWrite(p) && visit ? [p.mine.checkin === 'answered' ? `${pro} confirmed the time with me` : `Confirming the time with ${pro} the day before`] : []),
          'Watching for a change of time or price',
          ...(p.priorities.length ? [`Keeping an eye on what matters most to you: ${listJoin(p.priorities.slice(0, 2).map((x) => x.toLowerCase()))}`] : []),
        ],
        needs,
        unsure,
      };
  }
}

/* ---------------- What you're aiming for ---------------- */

export type Goal = { key: 'finish' | 'cost' | 'right'; label: string; value: string; note: string; state: 'good' | 'risk' | 'missed' | 'open' | 'met' };
export const GOAL_STATE: Record<Goal['state'], { label: string; tone: StatusTone }> = {
  good: { label: 'On Track', tone: 'success' },
  met: { label: 'Met', tone: 'success' },
  risk: { label: 'At Risk', tone: 'warning' },
  missed: { label: 'Missed', tone: 'danger' },
  open: { label: 'Not Set', tone: 'neutral' },
};
/** How You'll Know It Was Done Right: your agent's checks for this kind of work, then your own */
export const rightChecks = (p: Project): { text: string; own: boolean }[] => [...adviceFor(p.title, p.description).read.good.map((text) => ({ text, own: false })), ...(p.mine.goals?.checks ?? []).map((text) => ({ text, own: true }))];

export function goalsOn(p: Project): Goal[] {
  const { spare } = finishOf(p);
  const need = needDay(p);
  const finished = p.phase >= 4;
  const limit = spendLimit(p);
  const change = waitingChange(p);
  const quoted = p.price ?? 0;
  const checks = rightChecks(p);
  const ticked = checks.filter((c) => p.mine.right?.includes(c.text)).length;
  const trouble = p.stage === 'disputed' || !!p.mine.cameBack || Object.keys(flagsOf(p)).length > 0;
  return [
    {
      key: 'finish',
      label: 'Finish By',
      value: need === undefined ? 'Not set' : dayText(need),
      note: need === undefined ? (p.closed ? 'No date was set' : 'Add a date to track against') : p.stage === 'disputed' ? 'Waiting on the fix' : finished ? 'The work is done' : spare === undefined ? 'No visit booked yet' : spare < 0 ? `Heading for ${plural(-spare, 'day')} late` : spare === 0 ? 'No days to spare' : `${plural(spare, 'day')} to spare`,
      state: need === undefined ? 'open' : p.stage === 'disputed' || spare === undefined ? (finished && p.stage !== 'disputed' ? 'met' : 'risk') : spare < 0 ? 'risk' : 'good',
    },
    {
      key: 'cost',
      label: limit === undefined ? 'Cost' : 'Stay Under',
      value: limit === undefined ? (p.total ? money(p.total) : 'Not set') : money(limit),
      note: !p.total ? 'No price agreed yet' : change?.amount ? `${money(p.total)} now, ${money(p.total + change.amount)} if you approve the change` : limit !== undefined ? (p.total > limit ? `${money(p.total - limit)} over` : `${money(p.total)} so far, ${money(limit - p.total)} left`) : p.total > quoted ? `${money(p.total - quoted)} over the price you agreed` : 'The price you agreed',
      state: !p.total ? 'open' : limit !== undefined ? (p.total + (change?.amount ?? 0) > limit ? 'risk' : p.stage === 'done' ? 'met' : 'good') : change?.amount ? 'risk' : p.stage === 'done' ? 'met' : 'good',
    },
    {
      key: 'right',
      label: 'Done Right',
      value: `${ticked} of ${checks.length} checks`,
      note: trouble ? 'Something isn’t right yet' : p.stage === 'done' ? 'You signed it off' : finished ? 'Try each one before you sign off' : 'You check these at the end',
      state: trouble ? 'risk' : p.stage === 'done' ? 'met' : 'good',
    },
  ];
}

/** How what matters most to you is holding up, in your order */
export function mattersOn(p: Project): { name: string; now: string }[] {
  const q = p.quotes.find((x) => x.status === 'chosen');
  const { spare } = finishOf(p);
  const now: Record<string, string> = {
    Price: p.total ? `${money(p.total)}${p.price && p.total > p.price ? `, up from ${money(p.price)}` : p.added ? ', as agreed' : ', as quoted'}` : 'No price yet',
    'Quality of Work': `${p.scope.filter((s) => isVerified(p, s)).length} of ${p.scope.length} items verified by you`,
    Warranty: q?.warranty ?? 'Ask what’s covered',
    Timeline: spare === undefined ? (p.visit?.when ?? 'No visit yet') : spare < 0 ? `${plural(-spare, 'day')} late` : `${plural(spare, 'day')} to spare`,
    Responsiveness: p.pro?.replies || 'Not known',
    'Reviews and Experience': p.pro?.rating ? `★ ${p.pro.rating} (${p.pro.reviews} reviews)` : 'No reviews yet',
    'Licensed and Insured': p.pro?.trust.license && p.pro.trust.insurance ? 'Both checked by HouseCue' : 'Ask for proof',
  };
  return p.priorities.slice(0, 3).map((name) => ({ name, now: now[name] ?? 'Watching it' }));
}

/* ---------------- The plan ---------------- */

export type Milestone = { key: string; title: string; when: string; detail?: string; was?: string; who: string; state: 'done' | 'now' | 'upcoming' | 'frozen' };
/** From choosing the pro to the last payment, with what moved. */
export function planOf(p: Project): Milestone[] {
  const pro = p.pro?.name ?? 'The pro';
  const day = visitDay(p.visit?.when);
  const q = p.quotes.find((x) => x.status === 'chosen');
  const at = p.stage;
  const past = (n: number) => p.phase > n;
  const done = p.scope.filter((s) => s.proDone).length;
  const confirmed = p.mine.checkin === 'answered';
  // The pro's own steps, from their job page
  const own = (when: 'before' | 'after'): Milestone[] =>
    (p.mine.plan?.steps ?? [])
      .filter((s) => s.when === when)
      .map((s) => {
        const ok = s.done || (when === 'before' && past(2));
        return { key: s.id, title: s.text, when: ok ? 'Done' : when === 'before' ? 'Before the visit' : 'After the work', who: pro, state: ok ? 'done' : 'upcoming' };
      });
  // Sections with a payment of their own. Once all the work is done, signing off pays any that are left
  const alone = p.sections.slice(0, -1).filter((s) => s.state === 'paid' || !past(3));
  // The visits after the first: one for a section goes before you check it
  const all = visitsOf(p);
  const more = all.filter((v) => v.id !== 'first' && !v.fix);
  const comes = (v: (typeof all)[number]): Milestone => ({ key: `visit:${v.id}`, title: `They come back: ${v.what}`, when: v.status === 'Done' ? 'Done' : v.isNew ? `Asked for ${v.when}` : v.when, was: v.status === 'Done' ? undefined : v.was, detail: v.section, who: pro, state: v.status === 'Done' ? 'done' : v.status === 'On Site' ? 'now' : 'upcoming' });
  const back = all.find((v) => v.fix && v.status !== 'Done');
  const backWhen = back && (back.isNew ? `Asked for ${back.when}` : back.when);
  const out: Milestone[] = [
    { key: 'chosen', title: `${pro} chosen`, when: p.money.events[0]?.date ?? 'Done', who: 'You', state: 'done' },
    ...(canWrite(p) ? [{ key: 'confirm', title: 'Visit time confirmed', when: past(2) || confirmed ? 'Done' : day !== undefined ? (day - DAY <= NOW ? 'Today' : dayText(day - DAY)) : 'Once it’s booked', detail: past(2) || confirmed ? undefined : 'I ask them the day before, so you’re not left waiting', who: p.selfRun ? 'You' : 'Your agent', state: past(2) || confirmed ? ('done' as const) : ('upcoming' as const) }] : []),
    ...own('before'),
    { key: 'visit', title: 'They come and start', when: p.visit?.when ?? 'Not booked', was: p.visit?.was, detail: past(2) ? undefined : q?.duration ? `Usually takes ${q.duration}` : undefined, who: pro, state: past(2) ? 'done' : at === 'needs-access' ? 'frozen' : 'now' },
    ...alone.flatMap((s) => [...more.filter((v) => v.section === s.name).map(comes), { key: `section:${s.id}`, title: `You check ${s.name}`, when: s.state === 'paid' ? 'Done' : s.state === 'open' ? 'When it’s finished' : 'Now', detail: `${money(s.amount)} ${s.state === 'paid' ? 'paid' : 'is paid once you approve it'}`, who: 'You', state: s.state === 'paid' ? ('done' as const) : s.state === 'open' || at !== 'in-progress' ? ('upcoming' as const) : ('now' as const) }]),
    ...more.filter((v) => !alone.some((s) => s.name === v.section)).map(comes),
    { key: 'work', title: 'Work finished', when: past(3) ? 'Done' : finishOf(p).label, detail: at === 'in-progress' ? `${done} of ${p.scope.length} items done` : undefined, who: pro, state: past(3) ? 'done' : at === 'in-progress' ? 'now' : 'upcoming' },
    ...(at === 'disputed' ? [{ key: 'fix', title: 'They come back and fix it', when: p.mine.saysFixed ? 'They say it’s done' : (backWhen ?? `By ${dayText(NOW + 2 * DAY)}`), detail: p.mine.saysFixed ? 'Payment stays frozen until you agree' : 'HouseCue support steps in if they don’t', who: pro, state: p.mine.saysFixed ? ('now' as const) : ('frozen' as const) }] : []),
    { key: 'check', title: p.outside ? 'You check it and mark it done' : 'You check it and sign off', when: at === 'done' ? 'Done' : at === 'sign-off' ? 'Now' : 'After the work', detail: at === 'done' ? undefined : p.payDirect ? 'Try it all before you pay them' : p.sections.length ? 'No rush. The last payment waits until you do' : 'No rush. Nothing is paid until you do', who: 'You', state: at === 'done' ? 'done' : at === 'sign-off' ? 'now' : 'upcoming' },
  ];
  out.push(...own('after'));
  if (at === 'done' && back) out.push({ key: 'back', title: `They come back: ${back.what}`, when: backWhen!, who: pro, state: 'now' });
  if (!p.payDirect && p.total) {
    const now = Math.round((p.money.due - alone.reduce((n, s) => n + (s.state === 'paid' ? 0 : s.amount), 0)) * 0.9);
    const last = Math.round((p.total - p.money.logged) * 0.1);
    out.push(
      { key: 'paid', title: `${money(now)} paid`, when: at === 'done' ? 'Done' : 'When you sign off', who: 'HouseCue', state: at === 'done' ? 'done' : 'upcoming' },
      { key: 'last', title: `Last ${money(last)} paid`, when: at === 'done' && !p.money.holdback ? 'Done' : (p.money.holdback?.until ?? '30 days later'), detail: at === 'done' && !p.money.holdback ? undefined : 'I ask you first if it’s still working', who: 'HouseCue', state: at === 'done' && !p.money.holdback ? 'done' : at === 'done' ? 'now' : 'upcoming' },
    );
  }
  return out;
}

/** What to do before they come, by the kind of work */
const READY: [RegExp, { id: string; text: string; why: string }[]][] = [
  [/\bac\b|a\/c|cooling|hvac|furnace|heat pump/i, [{ id: 'clear', text: 'Clear two feet around the outdoor unit', why: 'They need room to open it.' }, { id: 'off', text: 'Turn the system off if it’s blowing warm', why: 'Running it can make a small fix a big one.' }]],
  [/water heater/i, [{ id: 'clear', text: 'Clear the way to the water heater', why: 'They bring a hose and tools.' }, { id: 'off', text: 'Do dishes and laundry before they come', why: 'The hot water is off while they work.' }]],
  [/faucet|sink|leak|drain|toilet|pipe|shower|disposal|dishwasher/i, [{ id: 'clear', text: 'Empty the cabinet under it', why: 'It’s the first place they’ll look.' }, { id: 'off', text: 'Find your main water shut-off', why: 'They may need it, and so might you one day.' }]],
  [/smoke/i, [{ id: 'clear', text: 'Clear the floor under each alarm', why: 'They need a ladder at every one.' }]],
  [/fan|outlet|switch|light|electric/i, [{ id: 'clear', text: 'Move furniture from under it', why: 'They need room for a ladder.' }, { id: 'off', text: 'Shut down computers nearby', why: 'The power goes off while they work.' }]],
  [/door|window|lock|slider|garage/i, [{ id: 'clear', text: 'Clear both sides of it', why: 'They need to open it all the way.' }]],
  [/roof|gutter/i, [{ id: 'clear', text: 'Move cars and pots away from the walls', why: 'Ladders go there, and things fall.' }]],
  [/pest/i, [{ id: 'clear', text: 'Put away food and pet bowls', why: 'So nothing gets sprayed.' }]],
];
/** HouseCue's list for this kind of work, until the pro changes it */
export function suggestedPrep(about: string): PrepItem[] {
  const own = READY.find(([re]) => re.test(about))?.[1] ?? [{ id: 'clear', text: 'Clear the space where they’ll work', why: 'It saves time on the day.' }];
  return [...own, { id: 'pets', text: 'Keep pets in another room', why: 'Doors get left open.' }];
}
export const prepOf = (p: Project): PrepItem[] => p.mine.plan?.prep ?? suggestedPrep(`${p.title} ${p.description}`);
/** Your list: the pro's, then your own photo, which is your proof, so the pro doesn't see it or change it */
export function readyFor(p: Project): PrepItem[] {
  return [...prepOf(p), { id: 'before', text: 'Take your own photo of how it looks now', why: 'It’s your proof if something gets damaged.' }];
}
/** Tick one off, or take the tick back */
export const tickReady = (p: Project, id: string) => setProjectState(p.id, (s) => ({ ...s, ready: s.ready?.includes(id) ? s.ready.filter((x) => x !== id) : [...(s.ready ?? []), id] }));

/* ---------------- Checking the work ---------------- */

export type Check = { kind: 'good' | 'look' | 'none'; text: string };
/** Photos that don't show what they should, on the samples */
const UNCLEAR: Record<string, string> = {
  'ra-faucet:s2': 'The photo is dark and I can’t make out the new gasket. Ask for a clearer one.',
};
/** What your agent makes of the pro's proof for an item */
export function checkOn(p: Project, s: ScopeItem): Check {
  const sent = p.mine.proof?.[s.id];
  if (sent === 'asked') return { kind: 'none', text: 'I’ve asked for a photo. I’ll look when it comes.' };
  if (!s.photo) return { kind: 'none', text: 'There’s no photo, so I can’t tell. Ask for one, or check it yourself.' };
  const dim = UNCLEAR[`${p.id}:${s.id}`];
  if (dim && sent !== 'sent') return { kind: 'look', text: dim };
  return { kind: 'good', text: sent === 'sent' ? 'The new photo shows it clearly. Looks right to me.' : 'The photo looks right to me.' };
}

/** What your agent makes of a photo you took yourself (Tracking Only). Prototype: the first one of the second item is unclear */
export function checkMine(p: Project, s: ScopeItem): Check {
  const n = p.mine.myPhotos?.[s.id] ?? 0;
  if (!n) return { kind: 'none', text: 'Add a photo and I’ll look at it.' };
  if (n === 1 && s.id === 's1') return { kind: 'look', text: 'I can’t see enough in this one. Take it closer, with more light.' };
  return { kind: 'good', text: 'Your photo shows it clearly, and it looks right to me. Try it yourself too.' };
}

/* ---------------- Extra charges ---------------- */

const words = (s: string) => (s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !/^(with|from|this|that|your|needed|replace)$/.test(w));
export type ChangeTake = { lean: 'Approve' | 'Ask First' | 'Decline'; short: string; why: string[]; ifNo: string; already?: ScopeItem };
/** Whether an extra charge is fair: already in the price, known about, within your limit, and what saying no means */
export function takeOnChange(p: Project, c: ChangeOrder): ChangeTake {
  const already = p.scope.find((s) => words(s.text).filter((w) => words(c.label).includes(w)).length >= 2);
  const advice = adviceFor(p.title, p.description);
  const known = advice.raises.some((r) => words(r).some((w) => words(`${c.label} ${c.why ?? ''}`).includes(w)));
  const limit = spendLimit(p);
  const after = p.total + c.amount;
  const share = p.price ? Math.round((c.amount / p.price) * 100) : 0;
  const over = limit !== undefined && after > limit;
  const why = [
    c.yours && 'You asked for this one.',
    already && c.amount > 0 && `“${already.text}” is already on the work you agreed, so I’d ask why it costs more.`,
    !c.amount && 'They’re not charging for it, so there’s nothing to lose.',
    c.amount > 0 && c.was !== undefined && `They came down from ${money(c.was)} after I asked.`,
    known && !already && !c.yours && c.amount > 0 && 'It’s a common extra for this kind of job, so it isn’t a surprise.',
    c.amount > 0 && share > 0 && (share >= 30 && !c.yours ? `It adds ${share}% to the price. That’s a lot for something found partway.` : `It adds ${share}% to the price.`),
    limit !== undefined && c.amount > 0 && (over ? `It takes you ${money(after - limit)} over your ${money(limit)} limit.` : `You’d still be ${money(limit - after)} under your limit.`),
  ].filter((x): x is string => !!x);
  const lean = !c.amount ? 'Approve' : over && c.asked ? 'Decline' : c.reply && !over ? 'Approve' : already || over || (share >= 20 && !c.yours) ? 'Ask First' : 'Approve';
  return {
    lean,
    short: lean === 'Approve' ? (c.amount ? 'It seems fair. I’d say yes.' : 'Say yes. It’s covered.') : lean === 'Decline' ? 'I’d say no, unless you want to raise your limit.' : 'I’d ask them about it before you say yes.',
    why,
    ifNo: 'If you say no, they finish the work you agreed at the price you agreed.',
    already: c.amount > 0 ? already : undefined,
  };
}

/* ---------------- What your agent says for you ---------------- */

export type Say = { kind: 'checkin' | 'photo' | 'change' | 'back'; /** The item's id, or the change's label */ on?: string; title: string; words: string };

/** The message your agent would send */
export function draftSay(p: Project, kind: Say['kind'], on?: string): Say {
  const item = p.scope.find((s) => s.id === on);
  const change = p.changeOrders.find((c) => c.label === on);
  const take = change && takeOnChange(p, change);
  if (kind === 'photo') return { kind, on, title: `Asked for a photo: ${item?.text ?? 'the work'}`, words: `Could you send a clear photo of this one? “${item?.text ?? 'The work'}”. I’d like to see it before I sign off.` };
  if (kind === 'change') return { kind, on, title: `Asked about ${change?.label ?? 'the change'}`, words: take?.already ? `The quote already covers “${take.already.text}”. Can you explain what the extra ${money(change!.amount)} is for?` : `Can you explain the ${money(change?.amount ?? 0)} for “${on}”? Is there any room on the price?` };
  if (kind === 'back') return { kind, on, title: 'Asked them to come back', words: `Something came back after the ${p.title.toLowerCase()} job: ${on} ${p.warranty && !coverEnded(p) ? `It’s under your warranty until ${p.warranty.until}. ` : ''}When can you come and look?` };
  return p.stage === 'in-progress'
    ? { kind, title: 'Asked how it’s going', words: `How is it going? Are you still on track to finish ${finishOf(p).label === 'Today' ? 'today' : `on ${finishOf(p).label}`}, at the price we agreed?` }
    : p.stage === 'disputed'
      ? { kind, title: 'Asked when they’re coming back', words: 'When can you come back to put this right? The payment is on hold until it’s fixed.' }
      : p.stage === 'sign-off'
        ? { kind, title: 'Asked if everything is finished', words: 'Is everything finished on your side? Is there anything I should know before I check the work?' }
        : { kind, title: 'Asked them to confirm the visit', words: `Can you confirm you’re still coming ${nextVisit(p)?.when ?? 'as planned'}? Please message me here when you’re on the way.` };
}

const convoFor = (p: Project) => ensureQuoteConvo(partyFor(p.pro!.name, p.pro!.trade), p.quoteRef ?? p.ref, p.title, [], { project: p.ref });
const change = (p: Project, f: (s: ProjectState) => ProjectState) => setProjectState(p.id, f);

/** The pro says something: in Messages, and in the project's Activity */
export function proSays(p: Project, title: string, words: string, f: (s: ProjectState) => ProjectState = (s) => s) {
  if (!p.pro) return;
  const { chatId, convoId } = convoFor(p);
  sendMessage(chatId, convoId, partyFor(p.pro.name, p.pro.trade), words);
  change(p, (s) => withUpdate(f(s), { by: 'pro', title, words }));
}

/** You say something to the pro: in Messages, and in the project's Activity */
export function youSay(p: Project, title: string, words: string, f: (s: ProjectState) => ProjectState = (s) => s) {
  if (canWrite(p)) {
    const { chatId, convoId } = convoFor(p);
    sendMessage(chatId, convoId, OWNER, words);
  }
  change(p, (s) => withUpdate(f(s), { by: 'you', title, words: canWrite(p) ? words : undefined }));
}

/** Adds a line to its Activity, with whatever it changes */
export const record = (p: Project, u: ProjectUpdate, f: (s: ProjectState) => ProjectState = (s) => s) => change(p, (s) => withUpdate(f(s), u));

/** What a sample pro says about a charge your agent questioned */
export function answerChange(p: Project, c: ChangeOrder): { amount: number; reply: string } {
  if (takeOnChange(p, c).already) return { amount: 0, reply: 'Fair point, that’s in the quote. I’ll do it at no extra charge.' };
  const amount = Math.max(5, Math.round((c.amount * 0.8) / 5) * 5);
  return { amount, reply: `It’s the part and the extra time. I can do it for ${money(amount)}.` };
}

/** Sends it in your name, marked as from your agent. A sample pro answers after a moment; Copperwick answers from their side (V12) */
export function sendSay(p: Project, say: Say, words = say.words) {
  if (!p.pro) return;
  const { chatId, convoId } = convoFor(p);
  sendMessage(chatId, convoId, OWNER, words, { byAgent: true });
  record(p, { by: 'agent', title: say.title, words }, (s) => ({
    ...s,
    ...(say.kind === 'checkin' ? { checkin: 'asked' as const } : {}),
    ...(say.kind === 'photo' ? { proof: { ...s.proof, [say.on!]: 'asked' as const } } : {}),
    ...(say.kind === 'change' ? { pushed: { ...s.pushed, [say.on!]: {} } } : {}),
  }));
  if (p.pro.name === PRO_NAME && p.stage !== 'done') return;
  window.setTimeout(() => {
    if (say.kind === 'photo') return sendProof(p, say.on!);
    if (say.kind === 'change') {
      const c = p.changeOrders.find((x) => x.label === say.on)!;
      return replyChange(p, c, answerChange(p, c));
    }
    if (say.kind === 'back') return void askVisits(p, 'pro', [{ what: 'Look at What Came Back', when: whenLabel(daysAfter(NOW, 5), 9, 11), fix: true }]);
    confirmVisit(p);
  }, 2500);
}

/* What the pro does, from their page (V12) or for them in the prototype */
export const sendProof = (p: Project, id: string) => proSays(p, 'Sent a photo', `Here’s the photo: ${p.scope.find((s) => s.id === id)?.text ?? 'the work'}.`, (s) => ({ ...s, proof: { ...s.proof, [id]: 'sent' } }));
export const replyChange = (p: Project, c: ChangeOrder, a: { amount: number; reply: string }) => proSays(p, a.amount === c.amount ? `Kept the price of ${c.label}` : `Changed the price of ${c.label} to ${a.amount ? money(a.amount) : 'no charge'}`, a.reply, (s) => ({ ...s, pushed: { ...s.pushed, [c.label]: a } }));
export function confirmVisit(p: Project) {
  // Coming back to fix something is a visit, for you to say yes to
  const back = visitsOf(p).find((v) => v.fix && v.status !== 'Done');
  if (p.stage === 'disputed' && !back) return void askVisits(p, 'pro', [{ what: 'Come Back and Fix It', when: whenLabel(daysAfter(NOW, 1), 9, 11), fix: true }]);
  const finish = finishOf(p).label;
  proSays(p, 'Answered your agent', p.stage === 'in-progress' ? `Going well. We’ll finish ${finish === 'Today' ? 'today' : `on ${finish}`}, at the price we agreed.` : p.stage === 'disputed' ? `We’re coming back ${back!.when}. No charge.` : p.stage === 'sign-off' ? 'Yes, everything is finished. Let us know if anything doesn’t look right.' : `Yes, we’re set for ${nextVisit(p)?.when ?? 'the visit'}. We’ll message you on the way.`, (s) => ({ ...s, checkin: 'answered' }));
}

export const onTheWay = (p: Project) => proSays(p, 'On the way', 'We’re on our way.', (s) => ({ ...s, work: { ...s.work, way: true } }));
export const arrive = (p: Project) => record(p, { by: 'pro', title: 'Arrived and started work' }, (s) => ({ ...s, late: undefined, asked: undefined, checkin: undefined, work: { ...s.work, started: true } }));
const markItem = (p: Project, item: ScopeItem, photo: boolean) => record(p, { by: 'pro', title: `Done: ${item.text}`, detail: photo ? 'With a photo' : 'No photo' }, (s) => ({ ...s, work: { ...s.work, done: { ...s.work?.done, [item.id]: { photo } } } }));
/** The last item of a section but the last: it's ready for them to check, and they're told */
export function itemDone(p: Project, item: ScopeItem, photo: boolean) {
  markItem(p, item, photo);
  const s = p.sections.slice(0, -1).find((x) => x.items.includes(item.id));
  if (s?.items.every((id) => id === item.id || p.scope.find((x) => x.id === id)?.proDone)) proSays(p, `Finished ${s.name}`, `${s.name} is finished and ready for you to check.`);
}
/** Visits still to come aren't needed any more */
export function finish(p: Project) {
  const left = toCome(p).filter((v) => v.status === 'Booked').length;
  record(p, { by: 'pro', title: 'Marked the work done', detail: `It’s ready for you to check${left ? `. The ${left === 1 ? 'visit' : `${left} visits`} left ${left === 1 ? 'isn’t' : 'aren’t'} needed` : ''}` }, (s) => ({ ...s, checkin: undefined, visits: savedVisits(p.id, s).filter((v) => s.visitsDone?.includes(v.id) || s.visitHere === v.id), work: { ...s.work, finished: true } }));
}
export const suggestChange = (p: Project, c: { label: string; amount: number; why: string }) => proSays(p, `Asked to add ${c.label}`, `${c.why} It would be ${money(c.amount)} more: ${c.label}. I won’t start it without your OK.`, (s) => ({ ...s, extra: [...(s.extra ?? []).filter((x) => x.label !== c.label), c] }));
/** The pro's split for your OK; the same one you have now takes the ask back */
export const proposeSplit = (p: Project, list: WorkSection[]) =>
  proSays(
    p,
    list.length ? `Asked to split the work into ${list.length} sections` : 'Asked to go back to one payment',
    list.length ? `I’d like to do this in ${list.length} parts, and be paid for each once you’ve checked it: ${splitText(list)}.` : 'Could we go back to one payment, when it’s all done and checked?',
    (s) => ({ ...s, plan: { ...s.plan, proposed: list, wantsSections: undefined } }),
  );
export const takeBackSplit = (p: Project) => record(p, { by: 'pro', title: 'Took back the new payment split' }, (s) => ({ ...s, plan: { ...s.plan, proposed: undefined } }));
/** A price for extra work you asked for: it's a change for you to approve */
export const priceAsk = (p: Project, a: ExtraAsk, amount: number, why: string) =>
  proSays(p, `Gave a price: ${a.text}`, `We can do that${amount ? ` for ${money(amount)} more` : ' at no extra charge'}. ${why}`.trim(), (s) => ({ ...s, asks: s.asks?.map((x) => (x.id === a.id ? { ...x, state: 'priced' as const } : x)), extra: [...(s.extra ?? []).filter((x) => x.label !== a.text), { label: a.text, amount, why, yours: true }], changes: Object.fromEntries(Object.entries(s.changes ?? {}).filter(([k]) => k !== a.text)) }));
export const passAsk = (p: Project, a: ExtraAsk, why: string) => proSays(p, `Can’t do: ${a.text}`, `We can’t do that one this time. ${why}`.trim(), (s) => ({ ...s, asks: s.asks?.map((x) => (x.id === a.id ? { ...x, state: 'passed' as const, why } : x)) }));
export const samplePrice = (p: Project) => Math.max(25, Math.round(((p.price ?? 150) * 0.3) / 5) * 5);
export const replyFeedback = (p: Project, id: string, reply: string) => record(p, { by: 'pro', title: 'Answered your feedback', words: reply }, (s) => ({ ...s, proFeedback: s.proFeedback?.map((f) => (f.id === id ? { ...f, reply } : f)) }));

export const comeBack = (p: Project) => proSays(p, 'Came back', 'We’ve been back and put it right. Please check it again.', (s) => ({ ...s, saysFixed: true, checkin: undefined }));

/** A day after the visit, for the prototype */
export const sampleLater = (p: Project) => whenLabel(daysAfter(visitDay(p.visit?.when) ?? NOW, 1), 13, 15);
/** An extra that fits this kind of work, for the prototype */
export function sampleChange(p: Project): { label: string; amount: number; why: string } {
  const label = adviceFor(p.title, p.description).raises.map((r) => r.replace(/ \(.*\)$|, billed.*$/, '')).find((r) => !/visit|permit/i.test(r)) ?? 'Extra parts';
  return { label, amount: Math.max(20, Math.round(((p.price ?? 150) * 0.25) / 5) * 5), why: 'We found this once we opened it up.' };
}
