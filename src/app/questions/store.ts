import { ensureQuoteConvo, getChat, OWNER, PARTIES, partyName, PRO, notify, quoteConvos, sendMessage } from '../messages/store';
import { plural } from '../format';
import { createSignal, loadJson, saveJson } from '../prototype/store';

/**
 * Review change (Your Questions): one list of questions per quote request (Q-####), the same for every vendor asked, and
 * each vendor's answer to each one. The homeowner picks them (Agent's Advice, Compare or Request Quotes), vendors answer in
 * their quote builder (V10) or in the conversation, and the answers show side by side in Compare, in Review Quote and, for
 * the vendor chosen, on the project. The conversation shows the same list; this is the record of what was said.
 * What a vendor's quote already says (its warranty) is filled in from it. One you were told by phone can be added by you;
 * it's marked so until the vendor confirms it. Kept for the visit (sessionStorage), by the quote's number.
 */
export type AnswerKind = 'yes' | 'no' | 'extra' | 'note';
export type Answer = {
  kind: AnswerKind;
  /** Costs Extra: how much, when they said */
  amount?: number;
  note?: string;
  /** Their quote already said it, the vendor answered, or you added what they told you (until they confirm it) */
  from: 'quote' | 'vendor' | 'you';
  on: string;
};
export type Question = { id: string; text: string; on: string; /** Only asked of these vendors (Messages ids); unset = everyone */ to?: string[]; /** Written for them (their price, their answer): it makes no sense to ask the rest */ theirs?: boolean; /** Went out with the request, so each quote comes in with its answer */ first?: boolean };
type Sheet = { /** Vendors whose chat you closed the agent's next question in, and how much had been said by then */ quiet?: Record<string, number>; questions: Question[]; /** By question, then by the vendor's id in Messages */ answers: Record<string, Record<string, Answer>>; /** Vendors reminded this visit */ nudged?: string[] };

export const QUESTIONS_TODAY = 'Nov 18';
const EMPTY: Sheet = { questions: [], answers: {} };

/** Q-3109, the water heater flush: the sample pro (Copperwick) still has one to answer. Q-3121 is a request on V10. */
const SAMPLE: Record<string, Sheet> = {
  'Q-3109': {
    questions: [
      { id: 'wf-anode', text: 'Does the price include checking the anode rod?', on: 'Nov 12' },
      { id: 'wf-valve', text: 'What do you charge if the drain valve needs replacing?', on: 'Nov 17' },
      { id: 'wf-warranty', text: 'What does the warranty cover, and for how long?', on: 'Nov 17' },
    ],
    answers: {
      'wf-anode': {
        copperwick: { kind: 'yes', note: 'I’ll tell you if it needs replacing before doing anything.', from: 'vendor', on: 'Nov 12' },
        valley: { kind: 'extra', amount: 25, from: 'vendor', on: 'Nov 17' },
        'roadrunner-rooter': { kind: 'no', note: 'We can check it for $30.', from: 'vendor', on: 'Nov 13' },
        'sonoran-plumbing-co': { kind: 'yes', from: 'vendor', on: 'Nov 13' },
      },
      'wf-valve': {
        valley: { kind: 'note', note: '$60, with the part.', from: 'vendor', on: 'Nov 17' },
        'sonoran-plumbing-co': { kind: 'note', note: '$75, with the part.', from: 'vendor', on: 'Nov 17' },
      },
      'wf-warranty': {
        copperwick: { kind: 'note', note: '6 months labor', from: 'quote', on: 'Nov 17' },
        valley: { kind: 'note', note: '1 year parts and labor', from: 'quote', on: 'Nov 17' },
      },
    },
  },
  'Q-3121': {
    questions: [
      { id: 'wh-haul', text: 'Is hauling away the old parts included?', on: 'Nov 18' },
      { id: 'wh-tank', text: 'If it can’t be repaired, what would a new one cost?', on: 'Nov 18' },
      { id: 'wh-warranty', text: 'What does the warranty cover, and for how long?', on: 'Nov 18' },
    ],
    answers: {},
  },
};

const KEY = 'hc-quote-questions';
const signal = createSignal();
/** Re-renders when a question or an answer changes */
export const useQuestionsChanged = signal.useChanges;
const saved = () => loadJson<Record<string, Sheet>>('session', KEY, {});
const sheetOf = (ref?: string): Sheet => (ref ? (saved()[ref] ?? SAMPLE[ref] ?? EMPTY) : EMPTY);
function put(ref: string, change: (s: Sheet) => Sheet) {
  saveJson('session', KEY, { ...saved(), [ref]: change(sheetOf(ref)) });
  signal.emit();
}

/* ---------------- Reading ---------------- */

export const questionsOn = (ref?: string): Question[] => sheetOf(ref).questions;
export const answerTo = (ref: string | undefined, question: string, vendor: string): Answer | undefined => sheetOf(ref).answers[question]?.[vendor];
/** Was this one put to this vendor? */
export const isFor = (q: Question, vendor: string) => !q.to || q.to.includes(vendor);
/** What a vendor still has to answer */
export const openFor = (ref: string | undefined, vendor: string): Question[] => questionsOn(ref).filter((q) => isFor(q, vendor) && !answerTo(ref, q.id, vendor));
/** Questions and answers so far with a vendor */
const saidWith = (ref: string | undefined, vendor: string) => questionsOn(ref).reduce((n, q) => n + Number(isFor(q, vendor)) + Number(!!answerTo(ref, q.id, vendor)), 0);
/** Your agent's next question, closed in a vendor's chat: it's back once something more is asked or answered */
export const isQuiet = (ref: string | undefined, vendor: string) => sheetOf(ref).quiet?.[vendor] === saidWith(ref, vendor);
export const keepQuiet = (ref: string, vendor: string) => put(ref, (s) => ({ ...s, quiet: { ...s.quiet, [vendor]: saidWith(ref, vendor) } }));
/** Answers you added that a vendor hasn't confirmed */
export const toConfirm = (ref: string | undefined, vendor: string): Question[] => questionsOn(ref).filter((q) => answerTo(ref, q.id, vendor)?.from === 'you');
export const isNudged = (ref: string | undefined, vendor: string) => !!sheetOf(ref).nudged?.includes(vendor);

/** A vendor's id in Messages, by name (the same one partyFor registers) */
export function vendorId(name: string): string {
  const found = Object.entries(PARTIES).find(([, p]) => p.role === 'pro' && (p.name === name || p.name.startsWith(name) || name.startsWith(p.name)));
  return found?.[0] ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
}

/** One that Yes, No or Costs Extra answers; the others are answered in words */
export const isYesNo = (text: string) => /^(is|are|do|does|did|will|can|could|would|has|have|should)\b/i.test(text.trim()) && (!/\bor\b/i.test(text) || /\bextra\b/i.test(text));

export const answerText = (a: Answer) => (a.kind === 'yes' ? 'Yes' : a.kind === 'no' ? 'No' : a.kind === 'extra' ? (a.amount ? `$${a.amount.toLocaleString('en-US')} extra` : 'Costs extra') : (a.note ?? ''));

/** The whole answer in one line, with its note */
export const answeredText = (a: Answer) => [answerText(a), a.kind !== 'note' && a.note].filter(Boolean).join('. ');

/** What a quote says about itself */
export type QuoteFacts = { warranty?: string; duration?: string; includes?: string[]; excludes?: string[] };
/** The answer, when the vendor's quote already gives it. Only what it plainly lists: anything else is asked */
export function fromQuote(text: string, q: QuoteFacts): Answer | undefined {
  const say = (kind: AnswerKind, note: string): Answer => ({ kind, note, from: 'quote', on: QUESTIONS_TODAY });
  // What it is; not whether they'd change it, or what would cancel it
  if (/\bwarranty\b/i.test(text) && !/^(what|how long)\b/i.test(text)) return undefined;
  if (/\bwarranty\b/i.test(text) && !/cancel|void/i.test(text)) return q.warranty ? say('note', q.warranty) : undefined;
  if (/^how long will it take/i.test(text)) return q.duration ? say('note', q.duration) : undefined;
  if (/^what.s included/i.test(text)) return q.includes?.length ? say('note', `Included: ${q.includes.join(', ')}.${q.excludes?.length ? ` Not included: ${q.excludes.join(', ')}.` : ''}`) : undefined;
  if (!isYesNo(text) || !/\binclud/i.test(text)) return undefined;
  // Every main word of a listed item is in the question
  const asked = text.toLowerCase();
  const names = (item: string) => {
    const words = item.toLowerCase().replace(/\(.*\)|if needed/g, '').match(/[a-z]{4,}/g) ?? [];
    return words.length > 0 && words.every((w) => asked.includes(w));
  };
  const yes = q.includes?.find(names);
  if (yes) return say('yes', `Listed: ${yes}.`);
  const no = q.excludes?.find(names);
  return no ? say('no', `Listed as not included: ${no}.`) : undefined;
}

/* ---------------- The homeowner ---------------- */

const convoWith = (ref: string, vendor: string) => quoteConvos(ref).find((c) => getChat(c.chatId)?.members.some((m) => m.id === vendor));
let made = 0;
const newId = () => `q-${Date.now().toString(36)}${(made++).toString(36)}`;
const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export type AskedVendor = { /** Its id in Messages (partyFor) */ id: string; /** Its quote, once it's in */ facts?: QuoteFacts };
/**
 * Adds questions to a request and asks every vendor on it, in their conversation. What a quote already says is filled in,
 * and that vendor isn't asked it. With no vendors yet, they go out with the request. One can be only for some vendors
 * (`to`); asking the rest later adds them to the same question. Returns what happened.
 */
export type Ask = { text: string; to?: string[]; theirs?: boolean };
export function askVendors(ref: string, title: string, asks: Ask[], vendors: AskedVendor[], /** What they're about, once it's a project */ about?: string): { added: number; onQuotes: number } {
  const have = questionsOn(ref);
  /** What's new, and what's asked of more vendors now, with who hears about it */
  const list: Question[] = [];
  const wider: Question[] = [];
  const hears = new Map<string, (v: string) => boolean>();
  for (const { text, to, theirs } of asks.map((a) => ({ ...a, text: a.text.trim() })).filter((a) => a.text)) {
    const old = have.find((q) => sameText(q.text, text));
    if (list.some((q) => sameText(q.text, text))) continue;
    if (!old) {
      const q: Question = { id: newId(), text, on: QUESTIONS_TODAY, ...(to ? { to } : {}), ...(theirs ? { theirs } : {}), ...(vendors.length ? {} : { first: true }) };
      list.push(q);
      hears.set(q.id, (v) => isFor(q, v));
    } else if (old.to && (!to || to.some((v) => !old.to!.includes(v)))) {
      const { to: before, ...rest } = old;
      wider.push(to ? { ...rest, to: [...new Set([...before!, ...to])] } : rest);
      hears.set(old.id, (v) => !before!.includes(v) && (!to || to.includes(v)));
    }
  }
  const sent = [...list, ...wider];
  if (!sent.length) return { added: 0, onQuotes: 0 };
  let onQuotes = 0;
  put(ref, (s) => {
    const answers = { ...s.answers };
    for (const q of list)
      for (const v of vendors) {
        const a = v.facts && fromQuote(q.text, v.facts);
        if (a) (onQuotes++, (answers[q.id] = { ...answers[q.id], [v.id]: a }));
      }
    return { ...s, questions: [...s.questions.map((q) => wider.find((w) => w.id === q.id) ?? q), ...list], answers, nudged: [] };
  });
  for (const v of vendors) {
    const ask = sent.filter((q) => hears.get(q.id)!(v.id) && !answerTo(ref, q.id, v.id));
    if (!ask.length) continue;
    const { chatId, convoId } = ensureQuoteConvo(v.id, ref, title, []);
    sendMessage(chatId, convoId, OWNER, `${ask.length === 1 ? 'A question' : `${ask.length} questions`} ${about ?? (v.facts ? 'about your quote' : 'to answer with your quote')}:`, { questions: ask.map((q) => q.id), notice: true });
  }
  return { added: sent.length, onQuotes };
}

/** Takes a question back, while no vendor has answered it themselves */
export const canTakeBack = (ref: string, question: string) => Object.values(sheetOf(ref).answers[question] ?? {}).every((a) => a.from === 'quote');
export const takeBack = (ref: string, question: string) =>
  put(ref, (s) => {
    const answers = { ...s.answers };
    delete answers[question];
    return { ...s, questions: s.questions.filter((q) => q.id !== question), answers };
  });

/** Reminds a vendor about everything they haven't answered; once a visit */
export function nudgeForAnswers(ref: string, title: string, vendor: string) {
  const n = openFor(ref, vendor).length;
  if (!n || isNudged(ref, vendor)) return;
  const { chatId, convoId } = ensureQuoteConvo(vendor, ref, title, []);
  notify(chatId, convoId, `Reminder: ${partyName(OWNER)} is waiting for your ${n === 1 ? 'answer to a question' : `answers to ${n} questions`}.`);
  put(ref, (s) => ({ ...s, nudged: [...(s.nudged ?? []), vendor] }));
}

const store = (ref: string, vendor: string, answers: Record<string, Answer>) =>
  put(ref, (s) => {
    const all = { ...s.answers };
    for (const [id, a] of Object.entries(answers)) all[id] = { ...all[id], [vendor]: a };
    return { ...s, answers: all };
  });

/** What a vendor told you by phone or in person: on the record as added by you, and sent to them to confirm */
export function addAnswerYourself(ref: string, title: string, vendor: string, question: string, a: Answer) {
  store(ref, vendor, { [question]: { ...a, from: 'you', on: QUESTIONS_TODAY } });
  const { chatId, convoId } = ensureQuoteConvo(vendor, ref, title, []);
  sendMessage(chatId, convoId, OWNER, 'I wrote down what you told me. Is this right?', { questions: [question], notice: true });
}

/* ---------------- The vendor ---------------- */

/** Saves a vendor's answers on their quote, and says so in the conversation */
export function sendAnswers(ref: string, vendor: string, answers: Record<string, Answer>) {
  const n = Object.keys(answers).length;
  if (!n) return;
  store(ref, vendor, Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, { ...a, from: a.from === 'quote' ? 'quote' : 'vendor', on: QUESTIONS_TODAY } satisfies Answer])));
  const convo = convoWith(ref, vendor);
  if (convo) sendMessage(convo.chatId, convo.id, 'system', `${partyName(vendor)} answered ${plural(n, 'question')}. ${n === 1 ? 'It’s' : 'They’re'} on the quote.`);
}

/** The signed-in pro's conversations with something to answer or confirm (Requests, Follow Up) */
export function waitingOnPro() {
  const refs = [...new Set([...Object.keys(SAMPLE), ...Object.keys(saved())])];
  return refs.flatMap((ref) => {
    const convo = convoWith(ref, PRO);
    const list = [...openFor(ref, PRO), ...toConfirm(ref, PRO)];
    return convo && list.length && (convo.status === 'quoted' || convo.status === 'hired') ? [{ ref, convo, questions: list }] : [];
  });
}

/* ---------------- Prototype: what a sample vendor says ---------------- */

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const CANNED: [RegExp, (n: number) => Omit<Answer, 'from' | 'on'>][] = [
  // Your agent's own (agent.ts), the follow-ups first: they quote the question they're about
  [/the most it could be/i, () => ({ kind: 'note', note: 'Yes, that’s the most it would be.' })],
  [/the most it could go up/i, (n) => ({ kind: 'note', note: `A failed motor or a part we can’t see yet. ${['$120', '$150', '$180'][n % 3]} at most, and only with your OK.` })],
  [/usual range|charge to add it|how much extra/i, (n) => ({ kind: 'note', note: `Usually ${['$40 to $80', '$60 to $110', '$75 to $140'][n % 3]}.` })],
  [/how many pounds/i, (n) => ({ kind: 'note', note: `Probably ${n % 2 ? '1 to 2' : '2 to 3'} pounds, so ${n % 2 ? 'under $240' : 'around $300'}.` })],
  [/do instead/i, () => ({ kind: 'note', note: 'We can add it if you tell us before we come.' })],
  [/warranty.*closest you could do/i, () => ({ kind: 'note', note: 'Nine months on the labor, and the maker’s warranty on the part.' })],
  [/closest you could do/i, () => ({ kind: 'note', note: 'We can usually be there by 3 PM, or first thing the next morning.' })],
  [/clean up|before and after|my ok/i, () => ({ kind: 'yes' })],
  [/has to be ordered/i, () => ({ kind: 'note', note: 'One to two days. The second trip is free.' })],
  [/how much is the diagnosis fee/i, (n) => ({ kind: 'note', note: `$${[49, 59, 69][n % 3]}, and yes, it’s due either way.` })],
  [/worth keeping up/i, () => ({ kind: 'note', note: 'It’s worth it for now. We’ll tell you what we find.' })],
  [/years old/i, (n) => ({ kind: 'note', note: ['I’d repair it this time, and plan for a new one in 2 to 3 years.', 'If it’s one small part, repair it. If it’s a major one, I’d replace it.'][n % 2] })],
  [/match a 1-year/i, (n) => (n % 2 ? { kind: 'yes' } : { kind: 'no', note: '6 months is our standard.' })],
  [/isn.t in your price/i, () => ({ kind: 'note', note: 'Only a part we can’t see yet. We’d call you first.' })],
  [/lower quote might not/i, () => ({ kind: 'note', note: 'A full check, the clean-up and a longer warranty.' })],
  [/who pays for the new part/i, () => ({ kind: 'note', note: 'We do, for as long as the warranty runs.' })],
  [/background check/i, () => ({ kind: 'note', note: 'Our lead technician. We can start a HouseCue check today.' })],
  [/open complaint/i, () => ({ kind: 'note', note: 'A late refund from last spring. It’s been paid.' })],
  [/what would it cost|what would it add/i, (n) => ({ kind: 'note', note: `Not likely here. If it comes up, about $${[90, 140, 220][n % 3]}.` })],
  [/your own people/i, () => ({ kind: 'note', note: 'Our own people, always.' })],
  [/how long will it take|be off/i, (n) => ({ kind: 'note', note: `About ${n % 2 ? 'an hour' : 'two hours'}, and it’s off for most of that.` })],
  [/another visit/i, (n) => (n % 3 ? { kind: 'note', note: 'No, not within the warranty.' } : { kind: 'note', note: 'Only the trip fee.' })],
  [/happening again/i, () => ({ kind: 'note', note: 'Have it checked once a year, and call early if it sounds or runs differently.' })],
  [/shut off/i, () => ({ kind: 'note', note: 'The water to it, and its power or gas. The valve is usually right above it.' })],
  [/tank itself/i, (n) => ({ kind: 'note', note: ['We’d know in the first 10 minutes. If it’s the tank, the visit counts toward a new one.', 'Often it’s a valve or a fitting, and that’s in the price.'][n % 2] })],
  [/until you come/i, () => ({ kind: 'note', note: 'Turn it off if you can, so it doesn’t get worse.' })],
  [/cheaper way/i, () => ({ kind: 'note', note: 'We can fix only the failed part now and leave the rest for the next check-up.' })],
  [/prep the walls/i, () => ({ kind: 'note', note: 'We patch, sand and prime every wall. It’s about half the time.' })],
  [/which paint/i, () => ({ kind: 'note', note: 'Two coats of a washable paint. You pick the color.' })],
  [/furniture/i, () => ({ kind: 'note', note: 'We do. Please clear small things and take down pictures.' })],
  [/or a plan/i, () => ({ kind: 'note', note: 'One visit. A plan is optional, and you can cancel it any month.' })],
  [/kids and pets/i, () => ({ kind: 'note', note: 'Keep them out for about two hours, until it’s dry.' })],
  [/extra material/i, () => ({ kind: 'note', note: 'About 10%. We leave it with you.' })],
  [/price a change/i, () => ({ kind: 'note', note: 'In writing first, at the same rates. Nothing starts until you OK it.' })],
  [/on your list/i, () => ({ kind: 'note', note: 'Every room, plus the oven. Inside the fridge and windows cost extra.' })],
  [/sure this lasts/i, () => ({ kind: 'note', note: 'We find the cause first, then replace the part, then test it for 20 minutes.' })],
  [/cancel the warranty/i, () => ({ kind: 'note', note: 'Only if someone else works on the same part.' })],
  [/could delay/i, () => ({ kind: 'note', note: 'Only a special-order part. We’d text you the same day.' })],
  [/who do i call/i, () => ({ kind: 'note', note: 'Message us here. We answer within a couple of hours.' })],
  [/jobs like this/i, (n) => ({ kind: 'note', note: `About ${[80, 140, 200][n % 3]} in the last year.` })],
  [/license number/i, () => ({ kind: 'note', note: 'ROC 318204.' })],
  [/clear or move/i, () => ({ kind: 'note', note: 'Three feet of space around it is enough.' })],
  [/text me on the way/i, () => ({ kind: 'note', note: 'Yes, you get their name and a text 30 minutes before.' })],
  [/test before you go/i, () => ({ kind: 'note', note: 'We run it for 20 minutes and show you the readings.' })],
  [/full price/i, (n) => ({ kind: 'note', note: ['It’s the full price. It only changes if you approve extra work.', 'It could change if we find another problem. We’d ask you first.', 'Full price for the work listed.'][n % 3] })],
  [/diagnosis fee/i, (n) => (n % 3 ? { kind: 'yes' } : { kind: 'no', note: 'The visit is charged either way.' })],
  [/common parts/i, (n) => (n % 4 ? { kind: 'yes', note: 'On the truck.' } : { kind: 'no', note: 'Usually here the next day.' })],
  [/per pound/i, (n) => ({ kind: 'note', note: `$${[85, 95, 110, 120][n % 4]} a pound.` })],
  [/anode rod/i, (n) => (n % 2 ? { kind: 'yes' } : { kind: 'extra', amount: 25 })],
  [/drain valve/i, (n) => ({ kind: 'note', note: `$${[45, 60, 75][n % 3]}, with the part.` })],
  [/both springs/i, () => ({ kind: 'yes' })],
  [/cycles/i, (n) => ({ kind: 'note', note: ['10,000 cycles, about 7 years.', '20,000 cycles, about 14 years.'][n % 2] })],
  [/new one cost/i, (n) => ({ kind: 'note', note: `About $${[260, 320, 390][n % 3]}, installed.` })],
  [/how many coats/i, (n) => ({ kind: 'note', note: ['Two coats, about 20 mils in all.', 'Two coats, about 30 mils in all.'][n % 2] })],
  [/do i buy the unit/i, () => ({ kind: 'note', note: 'Either works. We can supply it at cost.' })],
  [/part included/i, (n) => (n % 2 ? { kind: 'yes' } : { kind: 'extra', amount: 35 })],
];
/** Prototype (the helper menu): these vendors answer whatever they still have open, and confirm what you wrote down */
export function sampleAnswers(ref: string, vendors: string[]): number {
  let n = 0;
  for (const v of vendors) {
    const answers: Record<string, Answer> = {};
    for (const q of toConfirm(ref, v)) answers[q.id] = answerTo(ref, q.id, v)!;
    for (const q of openFor(ref, v)) {
      const h = hash(v + q.text);
      const a = CANNED.find(([re]) => re.test(q.text))?.[1](h) ?? (isYesNo(q.text) ? { kind: h % 4 ? ('yes' as const) : ('no' as const) } : { kind: 'note' as const, note: 'It depends on what we find. We’ll tell you before we start.' });
      answers[q.id] = { ...a, from: 'vendor', on: QUESTIONS_TODAY };
    }
    if (Object.keys(answers).length) (n++, sendAnswers(ref, v, answers));
  }
  return n;
}
