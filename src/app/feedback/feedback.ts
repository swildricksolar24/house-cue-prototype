import { createSignal, loadJson, saveJson } from '../prototype/store';
import { getProjectState, setProjectState } from '../screens/homeowner/_project-state';
import type { TaskAttachment } from '../screens/homeowner/_tasks';

/*
 * Review change (richer reviews): what a homeowner or landlord is asked when they close out a job or review a pro, the
 * reviews they've left (kept for the visit), and the pro's scorecard worked out from the answers. One list of questions
 * feeds every form (ReviewForm.tsx) and every scorecard (Scorecard.tsx), so a question added here shows up in both.
 * Only the stars are required.
 */

export type SectionId = 'work' | 'price' | 'response' | 'again';
export type Question = {
  key: string;
  section: SectionId;
  ask: string;
  options: readonly string[];
  /** The answers that count for the pro on their scorecard */
  good?: readonly string[];
  /** Several can be picked (kept comma separated, so no commas in these options) */
  many?: boolean;
  /** Only asked when there was a quote / a price */
  needs?: 'quote' | 'price';
  /** The scorecard's line for it, and what a pro can do to raise it */
  metric?: string;
  tip?: string;
};

export const SECTIONS: { id: SectionId; title: string }[] = [
  { id: 'work', title: 'The Work' },
  { id: 'price', title: 'The Price' },
  { id: 'response', title: 'How Quickly They Responded' },
  { id: 'again', title: 'Overall' },
];

export const QUESTIONS: Question[] = [
  { key: 'done', section: 'work', ask: 'Was everything finished?', options: ['Yes, on the first visit', 'Yes, after coming back', 'Not everything'], good: ['Yes, on the first visit'], metric: 'Finished on the first visit', tip: 'Ask for photos and the model number before you go, so you bring the right parts.' },
  { key: 'quality', section: 'work', ask: 'How good is the work?', options: ['Excellent', 'Good', 'Okay', 'Poor'], good: ['Excellent', 'Good'], metric: 'Work rated good or excellent', tip: 'Walk through the finished work with the homeowner before you leave.' },
  { key: 'arrival', section: 'work', ask: 'Did they show up on time?', options: ['On time', 'A little late', 'Very late'], good: ['On time'], metric: 'Showed up on time', tip: 'Offer shorter arrival windows, and send “On my way” from the job.' },
  { key: 'clean', section: 'work', ask: 'How did they leave the place?', options: ['Spotless', 'Tidy enough', 'A mess'], good: ['Spotless', 'Tidy enough'], metric: 'Left it clean', tip: 'Add an after photo of the whole area, not just the repair.' },
  { key: 'praise', section: 'work', ask: 'What stood out? Pick any.', options: ['Explained the work', 'Showed photos', 'Friendly', 'Careful with the home', 'Good advice', 'Fast'], many: true },
  { key: 'price', section: 'price', ask: 'What did you think of the price?', options: ['Great value', 'Fair', 'A bit high', 'Too high'], good: ['Great value', 'Fair'], metric: 'Price felt fair or better', tip: 'Break the quote into parts and labor, so people see what they’re paying for.' },
  { key: 'matched', section: 'price', ask: 'Did the final price match the quote?', options: ['Yes, the same', 'It was less', 'More, but I agreed first', 'More, and I wasn’t asked'], good: ['Yes, the same', 'It was less', 'More, but I agreed first'], needs: 'quote', metric: 'No surprise charges', tip: 'Send a change order before any extra work.' },
  { key: 'reply', section: 'response', ask: 'How fast did they first get back to you?', options: ['Within an hour', 'Same day', 'Next day', '2 days or more'], good: ['Within an hour', 'Same day'], metric: 'First reply the same day', tip: 'Turn on notifications for new requests, and answer even if it’s only to say when you’ll quote.' },
  { key: 'quote', section: 'response', ask: 'How long did you wait for the quote?', options: ['Same day', '1–2 days', '3–5 days', 'A week or more'], good: ['Same day', '1–2 days'], needs: 'quote', metric: 'Quote within 2 days', tip: 'Use saved line items in your quote builder to send quotes sooner.' },
  { key: 'updates', section: 'response', ask: 'Did they keep you informed along the way?', options: ['Always', 'Mostly', 'Not often', 'I had to chase them'], good: ['Always', 'Mostly'], metric: 'Kept people informed', tip: 'Message once the day before a visit, and once if anything changes.' },
  { key: 'again', section: 'again', ask: 'Would you hire them again?', options: ['Definitely', 'Maybe', 'No'], good: ['Definitely'], metric: 'Would hire them again', tip: 'Follow up a week after the job to check it’s still working.' },
];

export type Answers = Record<string, string>;
/** What was true of the job, so only questions that fit are asked */
export type JobFacts = { quote?: boolean };
export const questionsFor = (facts: JobFacts) => QUESTIONS.filter((q) => q.needs !== 'quote' || facts.quote);

/** A review being written */
export type Draft = { stars: number; answers: Answers; text: string; privateNote: string; photos: TaskAttachment[] };
export const emptyDraft = (): Draft => ({ stars: 0, answers: {}, text: '', privateNote: '', photos: [] });

/** A review left; `pro` is a directory id (the samples) or the pro's name */
export type Review = {
  id: string;
  pro: string;
  job: string;
  stars: number;
  text: string;
  left: string;
  answers?: Answers;
  privateNote?: string;
  photos?: TaskAttachment[];
  quote?: boolean;
  /** About a vendor who isn't on HouseCue: only you see it, and it never counts on a scorecard */
  private?: boolean;
  /** Left this visit: counts on the pro's scorecard (the samples are in its totals already) */
  isNew?: boolean;
};
export const draftOf = (r: Review): Draft => ({ stars: r.stars, answers: r.answers ?? {}, text: r.text, privateNote: r.privateNote ?? '', photos: r.photos ?? [] });

const SAMPLES: Review[] = [
  {
    id: 'r1', pro: 'copperwick', job: 'Water heater flush', stars: 5, left: 'Jun 14, 2026', quote: true,
    text: 'On time, explained the sediment build-up and left the garage cleaner than they found it.',
    answers: { done: 'Yes, on the first visit', quality: 'Excellent', arrival: 'On time', clean: 'Spotless', praise: 'Explained the work,Friendly', price: 'Fair', matched: 'Yes, the same', reply: 'Within an hour', quote: 'Same day', updates: 'Always', again: 'Definitely' },
  },
  {
    id: 'r2', pro: 'bluequail', job: 'HVAC filter replaced', stars: 4, left: 'Apr 25, 2026',
    text: 'Quick and friendly. Had to come back for the right size filter, but they did it the next morning.',
    answers: { done: 'Yes, after coming back', quality: 'Good', arrival: 'On time', praise: 'Friendly,Fast', price: 'Great value', reply: 'Same day', updates: 'Mostly', again: 'Definitely' },
  },
  // Left before the longer form: stars and words only
  { id: 'r3', pro: 'zephyrline', job: 'Furnace tune-up', stars: 5, left: 'Oct 15, 2025', text: 'Thorough tune-up; the heat strips tested fine and it runs quieter.' },
];

/** Whose reviews: the current homeowner's (false), the new homeowner's (true) or the landlord's */
type Whose = boolean | 'landlord';
const keyFor = (whose: Whose) => (whose === 'landlord' ? 'hc-pro-reviews-landlord' : whose ? 'hc-pro-reviews-new' : 'hc-pro-reviews');
export const reviewsChanged = createSignal();
/** The reviews left so far, newest first (only the current homeowner starts with some) */
export const readReviews = (whose: Whose): Review[] => loadJson<Review[]>('session', keyFor(whose), whose ? [] : SAMPLES);

const PROJECT = 'project:';
export const projectReviewId = (projectId: string) => `${PROJECT}${projectId}`;

/** Adds the review, or changes it if it was left before; a project's own page and History follow it */
export function saveReview(review: Review, whose: Whose) {
  const rows = readReviews(whose);
  const next = rows.some((r) => r.id === review.id) ? rows.map((r) => (r.id === review.id ? review : r)) : [review, ...rows];
  saveJson('session', keyFor(whose), next);
  if (review.id.startsWith(PROJECT)) {
    const id = review.id.slice(PROJECT.length);
    if (getProjectState(id)) setProjectState(id, (s) => ({ ...s, rating: review.stars, review: review.text || undefined }));
  }
  reviewsChanged.emit();
}

/* ---------------- The pro's scorecard ---------------- */

export type ScoreBase = {
  /** How many homeowners answered */
  count: number;
  /** Share of good answers per question, 0–100 */
  share: Record<string, number>;
  /** The most common first reply and wait for a quote */
  reply: string;
  quote: string;
  praise: Record<string, number>;
};

/** Sample totals (invented) for the pros with a profile page */
export const ZEPHYRLINE_SCORE: ScoreBase = {
  count: 126,
  share: { done: 92, quality: 97, arrival: 91, clean: 96, price: 86, matched: 98, reply: 94, quote: 89, updates: 93, again: 95 },
  reply: 'Within an hour',
  quote: 'Same day',
  praise: { 'Explained the work': 88, 'Showed photos': 61, Friendly: 57, Fast: 44, 'Careful with the home': 39, 'Good advice': 26 },
};
/** The signed-in pro's own (V19): the same questions, with its weak spots */
export const MY_SCORE: ScoreBase = {
  count: 212,
  share: { done: 90, quality: 97, arrival: 78, clean: 95, price: 88, matched: 97, reply: 84, quote: 81, updates: 91, again: 93 },
  reply: 'Same day',
  quote: '1–2 days',
  praise: { 'Explained the work': 134, Friendly: 112, 'Careful with the home': 71, Fast: 66, 'Good advice': 48, 'Showed photos': 35 },
};

export type Metric = { key: string; section: SectionId; label: string; share: number; tip: string };
export type Score = { count: number; mine: number; metrics: Metric[]; reply: string; quote: string; praise: { label: string; count: number }[] };

/** The totals with the reviews left this visit added in */
export function scoreOf(base: ScoreBase, added: Review[]): Score {
  const metrics = QUESTIONS.filter((q) => q.metric).map((q) => {
    const answered = added.map((r) => r.answers?.[q.key]).filter((a): a is string => !!a);
    const good = answered.filter((a) => q.good?.includes(a)).length;
    return { key: q.key, section: q.section, label: q.metric!, tip: q.tip ?? '', share: Math.round((base.share[q.key] * base.count + good * 100) / (base.count + answered.length)) };
  });
  const praise = { ...base.praise };
  for (const r of added) for (const p of (r.answers?.praise ?? '').split(',').filter(Boolean)) praise[p] = (praise[p] ?? 0) + 1;
  return {
    count: base.count + added.length,
    mine: added.length,
    metrics,
    reply: base.reply,
    quote: base.quote,
    praise: Object.entries(praise).map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count).slice(0, 4),
  };
}
