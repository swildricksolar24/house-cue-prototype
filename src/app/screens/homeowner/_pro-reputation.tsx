import { useMemo } from 'react';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { QUESTIONS, readReviews, reviewsChanged, scoreOf, ZEPHYRLINE_SCORE, type Answers, type Review, type Score, type ScoreBase } from '../../feedback/feedback';
import { Scorecard } from '../../feedback/Scorecard';
import { useNewUser } from '../../prototype/newUser';
import { PROS } from './_find-pro-views';
import { Stars } from './_pro-network-views';
import { proDetails, QUOTING_PROS } from './_project-data';
import { vendorDirectory, vendorFacts } from './_vendor-picker';
import './_quote-page.css';

/**
 * Review change: what homeowners say about a pro once the job is done, the same in the flyout on a quote's page
 * (_pro-flyout.tsx) and on their full profile (C15). The numbers come from the questions everyone answers when they close
 * out a job (feedback/feedback.ts): one more question there shows up here too. Each is set against the average for pros who
 * do the same work, and the pro gets a place among them. Sample totals (invented), with the reviews you leave added in; a
 * pro who hasn't done a HouseCue job yet has none.
 */
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const KEYS = QUESTIONS.filter((q) => q.metric).map((q) => q.key);
const PRAISE = QUESTIONS.find((q) => q.key === 'praise')!.options;
/** Some things most pros do well, and some they don't */
const USUAL: Record<string, number> = { matched: 5, quality: 4, clean: 3, arrival: -4, quote: -4, price: -3 };

/** How they do on each question, whether or not that's from HouseCue jobs (a pro with none still has Google reviews) */
function sharesOf(name: string): Record<string, number> {
  if (name === 'Zephyrline HVAC') return ZEPHYRLINE_SCORE.share;
  const d = proDetails(name);
  const middle = 74 + ((d.rating ?? 4.5) - 4.2) * 24 + (d.tier === 'Preferred' ? 6 : d.tier === 'Provisional' ? -5 : 0);
  return Object.fromEntries(KEYS.map((k) => [k, Math.round(Math.min(99, Math.max(52, middle + (USUAL[k] ?? 0) + (hash(name + k) % 15) - 7)))]));
}
/** `null`: no HouseCue jobs yet */
function baseFor(name: string): ScoreBase | null {
  if (name === 'Zephyrline HVAC') return ZEPHYRLINE_SCORE;
  const d = proDetails(name);
  if (/^(New|Not) on HouseCue/.test(d.since)) return null;
  const count = Math.max(9, Math.round((d.reviews ?? 40) * 0.4));
  const share = sharesOf(name);
  const first = hash(name) % PRAISE.length;
  return {
    count,
    share,
    reply: /hour/.test(d.replies) ? 'Within an hour' : 'Same day',
    quote: share.quote >= 84 ? 'Same day' : '1–2 days',
    praise: Object.fromEntries([0, 1, 2, 3].map((i) => [PRAISE[(first + i) % PRAISE.length], Math.max(1, Math.round(count * (0.62 - i * 0.13)))])),
  };
}
const overall = (share: Record<string, number>) => KEYS.reduce((n, k) => n + share[k], 0) / KEYS.length;
const isTheirs = (r: Review, name: string) => r.pro === name || PROS[r.pro]?.name === name;
const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

type Standing = { score: Score; average: Record<string, number>; place: number; of: number; kind: string };
/** The pros who do the same work: their average on each question, and their order */
function usePeers(name: string, trade: string, fresh: boolean) {
  return useMemo(() => {
    const kind = vendorFacts(name, trade, fresh).kind;
    // Starring a pro doesn't change who they're set against: everyone who quotes counts, in the directory or not
    const quoting = QUOTING_PROS.filter((n) => vendorFacts(n, proDetails(n).trade, fresh).kind === kind);
    const all = new Set([name, ...quoting, ...vendorDirectory(fresh).filter((x) => x.kind === kind).map((x) => x.name)]);
    const scored = [...all].map((n) => ({ n, share: baseFor(n)?.share })).filter((x): x is { n: string; share: Record<string, number> } => !!x.share);
    const average = Object.fromEntries(KEYS.map((k) => [k, Math.round(scored.reduce((sum, x) => sum + x.share[k], 0) / scored.length)]));
    return { kind, average, order: scored.sort((a, b) => overall(b.share) - overall(a.share)).map((x) => x.n) };
  }, [name, trade, fresh]);
}
export function useStanding(name: string, trade: string, isNew = false): Standing | null {
  const fresh = useNewUser() === 'homeowner';
  reviewsChanged.useChanges();
  const peers = usePeers(name, trade, fresh);
  const base = isNew ? null : baseFor(name);
  if (!base) return null;
  const mine = readReviews(fresh).filter((r) => r.isNew && !r.private && isTheirs(r, name));
  const kind = peers.kind === 'Other' ? 'similar' : /^[A-Z]{2}/.test(peers.kind) ? peers.kind : peers.kind.toLowerCase();
  return { score: scoreOf(base, mine), average: peers.average, place: peers.order.indexOf(name) + 1, of: peers.order.length, kind };
}

/** The scorecard with where they stand: "2nd of 9 plumbing pros near you" */
export function HomeownerScore({ name, trade, isNew }: { name: string; trade: string; isNew?: boolean }) {
  const s = useStanding(name, trade, isNew);
  if (!s) return <p className="hc-medium">No HouseCue jobs yet. After the first ones, homeowners’ answers about the work, the price and how quickly they responded show here.</p>;
  // With only a few to set them against, a place or an average says little
  const enough = s.of > 2;
  return (
    <>
      <p className="hc-small hc-muted">
        What {s.score.count} homeowners answered on HouseCue after their job{s.score.mine ? ', including you' : ''}.
      </p>
      {enough && (
        <p className="hc-medium hc-rep-place">
          <strong>
            {ordinal(s.place)} of {s.of}
          </strong>{' '}
          {s.kind} pros near you, across all their answers
        </p>
      )}
      <Scorecard score={s.score} average={enough ? s.average : undefined} averageLabel={enough ? `Average for ${s.kind} pros near you` : undefined} />
    </>
  );
}

/* ---------------- What reviews say, as themes ---------------- */

/**
 * The big takeaways from everything written about a pro, on Google and HouseCue: what people like and what they complain
 * about. No counts, only how often it comes up. They follow the scorecard (what a pro does better or worse than others in
 * the same work), so the two never disagree; Zephyrline's and Desert Peak's are written out.
 */
export type Theme = { text: string; level: 'many' | 'several' | 'few' };
export type Themes = { likes: Theme[]; complaints: Theme[] };
export const LEVEL = { many: 'Many reviews mention this', several: 'Several reviews mention this', few: 'A few reviews mention this' };
const WRITTEN: Record<string, Themes> = {
  'Zephyrline HVAC': {
    likes: [
      { text: 'Same-day AC repairs in the summer heat', level: 'many' },
      { text: 'Techs who explain the problem and show photos', level: 'many' },
      { text: 'On time, tidy, and clean up after the job', level: 'several' },
      { text: 'Clear, upfront prices before work starts', level: 'several' },
    ],
    complaints: [
      { text: 'Waits of several days in the busy season', level: 'several' },
      { text: 'Tune-ups that turned into pitches for a new system', level: 'few' },
    ],
  },
  'Desert Peak Cooling': {
    likes: [
      { text: 'Quick replies and next-day visits', level: 'many' },
      { text: 'Friendly, patient technicians', level: 'several' },
      { text: 'Fair prices on small repairs', level: 'few' },
    ],
    complaints: [],
  },
};
/** How each question reads as something people like, and as a complaint */
const SAYS: Record<string, [like: string, complaint: string]> = {
  done: ['Fixed on the first visit', 'Some jobs needed a second visit'],
  quality: ['Careful work that holds up', 'Some repairs had to be redone'],
  arrival: ['Show up when they say they will', 'Arriving late, or at the very end of the window'],
  clean: ['Leave the place clean', 'Left some mess behind'],
  price: ['Fair prices for the work', 'Prices on the high side'],
  matched: ['The bill matches the quote', 'Extra charges that weren’t in the quote'],
  reply: ['Quick to reply', 'Slow to reply at first'],
  quote: ['Quotes come quickly', 'A wait to get the quote'],
  updates: ['Keep people posted along the way', 'Having to ask for updates'],
};
const STOOD_OUT: Record<string, string> = {
  'Explained the work': 'Explain what’s wrong before they start',
  'Showed photos': 'Show photos of what they found and fixed',
  Friendly: 'Friendly and easy to deal with',
  'Careful with the home': 'Careful with floors and furniture',
  'Good advice': 'Honest advice on what can wait',
  Fast: 'Quick work once they’re there',
};
/** `null`: nothing written about them yet */
export function useThemes(name: string, trade: string, isNew = false): Themes | null {
  const fresh = useNewUser() === 'homeowner';
  const { average } = usePeers(name, trade, fresh);
  if (isNew) return null;
  if (WRITTEN[name]) return WRITTEN[name];
  const f = vendorFacts(name, trade, fresh);
  const share = sharesOf(name);
  const ranked = Object.keys(SAYS)
    .map((k) => ({ k, share: share[k], by: share[k] - (average[k] ?? 80) }))
    .sort((a, b) => b.by - a.by);
  // Never at odds with their price level or how fast they reply
  // At least two to like, even for one who's behind the others on most things
  const good = ranked.filter((x) => !(x.k === 'price' && f.price === 3));
  const likes = good.slice(0, Math.min(3, Math.max(2, good.filter((x) => x.by >= 0).length)));
  const complaints = ranked.filter((x) => x.by <= -1 && !likes.includes(x) && !(x.k === 'price' && f.price === 1) && !(x.k === 'reply' && f.fast)).slice(-2).reverse();
  return {
    likes: [
      { text: STOOD_OUT[PRAISE[hash(name) % PRAISE.length]], level: 'many' as const },
      ...likes.map((x) => ({ text: SAYS[x.k][0], level: x.share >= 90 ? ('many' as const) : x.share >= 80 ? ('several' as const) : ('few' as const) })),
    ].sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level)),
    complaints: complaints.map((x) => ({ text: SAYS[x.k][1], level: x.share < 75 ? 'several' : 'few' })),
  };
}
const ORDER = ['many', 'several', 'few'];

/** Their Google rating, with a way to read those reviews there */
export function GoogleLine({ name, rating, reviews }: { name: string; rating: number | string; reviews: number }) {
  return (
    <p className="hc-medium">
      <strong>★ {rating}</strong> from {reviews} Google reviews ·{' '}
      <a className="hc-proj-link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${proDetails(name).city} AZ`)}`} target="_blank" rel="noreferrer">
        Read Them on Google ↗
      </a>
    </p>
  );
}

/** What people like and what they complain about (the flyout; C15 has its own layout for the same themes) */
export function ReviewThemes({ name, trade, isNew }: { name: string; trade: string; isNew?: boolean }) {
  const t = useThemes(name, trade, isNew);
  if (!t) return null;
  const list = (title: string, items: Theme[], good: boolean) => (
    <div className="hc-rep-themes">
      <h4 className="hc-medium-semibold">{title}</h4>
      {items.length ? (
        <ul className={`hc-pf-bullets hc-pf-bullets--${good ? 'good' : 'warn'}`}>
          {items.map((x) => (
            <li key={x.text}>
              <Icon name={good ? 'success' : 'caution'} size={20} />
              <span>
                <span className="hc-medium">{x.text}</span>
                <span className="hc-small hc-muted">{LEVEL[x.level]}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hc-medium hc-muted">Nothing that comes up more than once.</p>
      )}
    </div>
  );
  return (
    <>
      {list('What People Like', t.likes, true)}
      {list('Common Complaints', t.complaints, false)}
      <p className="hc-small hc-muted">Summed up by HouseCue from their Google and HouseCue reviews.</p>
    </>
  );
}

/* ---------------- The reviews themselves ---------------- */

const WORK: Record<string, string[]> = {
  Plumbing: ['Water heater flush', 'Leaking kitchen faucet', 'Slow drain cleared', 'Toilet repair', 'New disposal'],
  HVAC: ['AC repair', 'Spring tune-up', 'Thermostat replaced', 'AC not cooling', 'Duct cleaning'],
  Electrical: ['Ceiling fan installed', 'Outlet repair', 'Panel upgrade', 'New lights', 'Breaker replaced'],
  Handyman: ['Door that stuck', 'Shelves hung', 'Drywall patch', 'Closet door fixed', 'Window latch'],
};
type Said = { stars: number; text: string };
const SAID: Said[] = [
  { stars: 5, text: 'Did what the quote said, for the price it said.' },
  { stars: 5, text: 'Walked me through what was wrong and what could wait.' },
  { stars: 4, text: 'Good work, but they came at the very end of the window.' },
  { stars: 5, text: 'Quick, tidy, and texted when they were on the way.' },
  { stars: 3, text: 'Fixed it, but it took a second visit to get there.' },
  { stars: 5, text: 'Second time using them. Same good work.' },
];
const NAMES = ['Dana', 'Luis', 'Priya', 'Owen', 'Marisol', 'Kent'];
const CITIES = ['Tempe', 'Mesa', 'Phoenix', 'Scottsdale', 'Glendale'];
const MONTHS = ['Nov 2026', 'Oct 2026', 'Sep 2026', 'Aug 2026', 'Jun 2026'];
/** How an answer reads on its own, on a review */
const SHORT: Record<string, Record<string, string>> = {
  matched: { 'Yes, the same': 'Matched the quote' },
  again: { Definitely: 'Would hire again', Maybe: 'Might hire again', No: 'Wouldn’t hire again' },
  quality: { Excellent: 'Excellent work', Good: 'Good work', Okay: 'Okay work', Poor: 'Poor work' },
  updates: { Always: 'Kept me informed', Mostly: 'Mostly kept me informed' },
  done: { 'Yes, on the first visit': 'Done on the first visit', 'Yes, after coming back': 'Took a second visit', 'Not everything': 'Not finished' },
  clean: { Spotless: 'Left it spotless', 'A mess': 'Left a mess' },
  price: { 'Great value': 'Great value', Fair: 'Fair price', 'A bit high': 'Price a bit high', 'Too high': 'Price too high' },
};
const chips = (a: Answers = {}) =>
  ['again', 'quality', 'done', 'arrival', 'price', 'clean', 'matched', 'updates', 'praise'].flatMap((k) => (a[k] ? a[k].split(k === 'praise' ? ',' : '\n').map((x) => SHORT[k]?.[x] ?? (['arrival', 'praise'].includes(k) ? x : '')) : [])).filter(Boolean).slice(0, 5);

/** Yours first, with what you answered, then the newest from others (`n` of them): their stars and words are public, their answers only show in the totals */
export function ProReviews({ name, trade, n, isNew }: { name: string; trade: string; n: number; isNew?: boolean }) {
  const fresh = useNewUser() === 'homeowner';
  reviewsChanged.useChanges();
  const mine = readReviews(fresh).filter((r) => !r.private && isTheirs(r, name));
  const kind = vendorFacts(name, trade, fresh).kind;
  const jobs = WORK[kind] ?? ['A repair', 'A small job', 'An install', 'A follow-up visit', 'Yearly upkeep'];
  const start = hash(name);
  const others = isNew || !baseFor(name) ? [] : Array.from({ length: n }, (_, i) => ({ ...SAID[(start + i) % SAID.length], who: `${NAMES[(start + i) % NAMES.length]} in ${CITIES[(start + i) % CITIES.length]}`, job: jobs[(start + i * 2) % jobs.length], when: MONTHS[i % MONTHS.length] }));
  const row = (key: string, stars: number, by: string, text: string, answers?: Answers) => (
    <li key={key} className="hc-rep-review">
      <span className="hc-rep-review__by">
        <Stars n={stars} />
        <span className="hc-small hc-muted">{by}</span>
      </span>
      {text && <p className="hc-medium">“{text}”</p>}
      {answers && (
        <span className="hc-qv-tags">
          {chips(answers).map((c) => (
            <StatusPill key={c} label={c} tone="neutral" />
          ))}
        </span>
      )}
    </li>
  );
  if (!mine.length && !others.length) return <p className="hc-medium">No HouseCue reviews yet. Yours can be the first.</p>;
  return (
    <ul className="hc-rep-reviews">
      {mine.map((r) => row(r.id, r.stars, `Your review · ${r.job} · ${r.left}`, r.text, r.answers))}
      {others.map((r) => row(r.text, r.stars, `${r.who} · ${r.job} · ${r.when}`, r.text))}
    </ul>
  );
}
