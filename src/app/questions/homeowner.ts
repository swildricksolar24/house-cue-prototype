/**
 * Review change (three steps in Request Quotes): what your agent asks YOU about the job, in step 1, so vendors can price it
 * closer: up to three quick ones, each answered with a tap, worked out from what you wrote, the kind of work and the
 * appliance it's linked to. It never asks what you already said (`known`) or what's on the appliance's record. The other
 * way round, what your agent would ask vendors, is agent.ts.
 * Invented rules for the prototype; a real agent would write these itself.
 */
export type Fact = { id: string; q: string; a: string };
export type AskContext = { title: string; description?: string; kinds: string[]; /** The appliance it's about */ item?: { name: string; installed?: number } };

type Option = {
  a: string;
  /** What it means in words, for the questions your agent then has for vendors */
  says?: string;
  /** It can't wait: why, after "because" */
  urgent?: string;
};
export type HomeQuestion = { id: string; q: string; options: Option[] };
type Rule = HomeQuestion & {
  when: (x: { words: string; kinds: string[]; broken: boolean; upkeep: boolean; adding: boolean; c: AskContext }) => boolean;
  /** Already in what you wrote */
  known?: RegExp;
};

export const MAX_ASKED = 3;

const LEAK = /leak|drip|pooling|flood|burst/i;
const BROKEN = /leak|drip|broke|broken|not |won.t|doesn.t|isn.t|stuck|clog|slow|crack|noise|noisy|loud|loose|wobbl|smell|burst|flood|warm air|no hot|dead|stopped|repair|fix|fault|tripp|jam|rattl|damage|fail/i;
const UPKEEP = /flush|tune.?up|inspect|service|upkeep|maintenance|check.?up/i;
const ADDING = /replac|install|\bnew\b|upgrade|\badd\b/i;
const APPLIANCE = /fridge|refrigerator|freezer|dishwasher|washer|washing machine|dryer|oven|stove|range|cooktop|microwave|disposal|ice maker/i;
const options = (...list: (string | Option)[]): Option[] => list.map((o) => (typeof o === 'string' ? { a: o } : o));

/** Most useful first; the first three that fit are asked */
const RULES: Rule[] = [
  // Water
  {
    id: 'leak-now',
    q: 'Is it leaking right now?',
    options: options({ a: 'Yes, Right Now', says: 'It’s leaking right now.', urgent: 'it’s leaking right now' }, 'Only When It’s Used', 'It’s Stopped'),
    when: ({ words, kinds }) => LEAK.test(words) && !kinds.includes('Roofing'),
    known: /right now|only when|stopped|constant|non.?stop|all the time/i,
  },
  {
    id: 'heater-where',
    q: 'Where is the water coming from?',
    options: options('The Top', { a: 'The Bottom or the Tank', says: 'The tank is leaking from the bottom.' }, 'A Pipe or Valve', 'Can’t Tell'),
    when: ({ words }) => LEAK.test(words) && /water heater/i.test(words),
    known: /\b(top|bottom|valve|pipe|tank)\b/i,
  },
  {
    id: 'water-off',
    q: 'Have you shut the water off?',
    options: options({ a: 'Yes', says: 'The water is shut off.' }, 'No', 'Can’t Find the Valve'),
    when: ({ words, kinds }) => LEAK.test(words) && !kinds.includes('Roofing') && !kinds.includes('HVAC'),
    known: /shut|turned.{0,20} off|water.{0,8} off/i,
  },
  {
    id: 'heater-fuel',
    q: 'Is it gas or electric?',
    options: options('Gas', 'Electric', 'Not Sure'),
    when: ({ words }) => /water heater|furnace|dryer|stove|\brange\b|oven/i.test(words),
    known: /\bgas\b|electric|heat pump/i,
  },
  {
    id: 'drain-how',
    q: 'How bad is it?',
    options: options('Drains Slowly', 'Doesn’t Drain at All', { a: 'Water Is Coming Back Up', says: 'Water is backing up.', urgent: 'water is coming back up' }),
    when: ({ words }) => /drain|clog|sewer|toilet/i.test(words) && !LEAK.test(words) && !/water heater|dishwasher|washer/i.test(words),
    known: /back(ing|s|ed)? up|coming (back )?up|at all|overflow/i,
  },
  {
    id: 'drain-many',
    q: 'Is it one drain or more?',
    options: options('Just This One', { a: 'More Than One', says: 'More than one drain is slow.' }),
    when: ({ words }) => /drain|clog|sewer/i.test(words) && !LEAK.test(words) && !/water heater|dishwasher|washer/i.test(words),
    known: /both|every drain|all (of )?the drains|other drains|just|only/i,
  },
  // Heating and cooling
  {
    id: 'hvac-runs',
    q: 'Is it running at all?',
    options: options({ a: 'No, It Won’t Turn On', says: 'It won’t turn on.', urgent: 'it won’t turn on' }, 'It Runs, but Doesn’t Keep Up', { a: 'It Goes On and Off', says: 'It goes on and off.' }),
    when: ({ kinds, broken, upkeep }) => kinds.includes('HVAC') && broken && !upkeep,
    known: /won.t (turn on|start|run)|running|\bruns\b|on and off|dead/i,
  },
  {
    id: 'hvac-where',
    q: 'Which rooms are affected?',
    options: options('The Whole Home', 'One Floor', 'One or Two Rooms'),
    when: ({ kinds, broken, upkeep }) => kinds.includes('HVAC') && broken && !upkeep,
    known: /upstairs|downstairs|whole|every room|bedroom|living room|one room/i,
  },
  // Electrical
  {
    id: 'spark',
    q: 'Any sparks, heat or burning smell?',
    options: options({ a: 'Yes', says: 'There are sparks, heat or a burning smell.', urgent: 'there are sparks, heat or a burning smell' }, 'No'),
    when: ({ kinds, broken }) => kinds.includes('Electrical') && broken,
    known: /spark|burn|smell|\bhot\b|smok/i,
  },
  {
    id: 'breaker',
    q: 'Has a breaker tripped?',
    options: options('Yes', 'No', 'Haven’t Checked'),
    when: ({ kinds, broken }) => kinds.includes('Electrical') && broken,
    known: /breaker|tripp|wobbl|rattl|nois/i,
  },
  {
    id: 'power-many',
    q: 'Is it only this one, or others too?',
    options: options('Only This One', 'Others Too'),
    when: ({ kinds, words, broken }) => kinds.includes('Electrical') && broken && /outlet|switch|light/i.test(words),
    known: /others|several|all the|every|only/i,
  },
  // Doors
  {
    id: 'garage-open',
    q: 'Does the door still open and close?',
    options: options({ a: 'No, and a Car Is Stuck Inside', urgent: 'a car is stuck inside' }, 'No', 'Only by Hand', 'Yes, but Not Well'),
    when: ({ kinds, words, broken }) => (kinds.includes('Garage doors') || /garage door/i.test(words)) && broken,
    known: /won.t (open|close)|by hand|stuck/i,
  },
  {
    id: 'garage-size',
    q: 'One-car or two-car door?',
    options: options('One-Car', 'Two-Car'),
    when: ({ kinds, words }) => kinds.includes('Garage doors') || /garage door/i.test(words),
    known: /(one|two|single|double|1|2).?car|double door/i,
  },
  {
    id: 'locked',
    q: 'Can you lock your home right now?',
    options: options('Yes', { a: 'No', says: 'The home can’t be locked.', urgent: 'you can’t lock your home' }),
    when: ({ kinds, words, broken }) => kinds.includes('Locksmith') || (/lock|slider|sliding door/i.test(words) && broken),
    known: /can.t lock|won.t lock|rekey/i,
  },
  // Roof
  {
    id: 'roof-in',
    q: 'Is water getting inside?',
    options: options({ a: 'Yes', says: 'Water is getting inside.', urgent: 'water is getting inside' }, 'No', 'Not Sure'),
    when: ({ kinds, broken }) => kinds.includes('Roofing') && broken,
    known: /inside|ceiling|attic/i,
  },
  { id: 'roof-type', q: 'What kind of roof is it?', options: options('Tile', 'Shingle', 'Flat', 'Not Sure'), when: ({ kinds }) => kinds.includes('Roofing'), known: /tile|shingle|flat|foam|metal/i },
  { id: 'stories', q: 'How many stories is your home?', options: options('One', 'Two', 'Three or More'), when: ({ kinds }) => kinds.some((k) => ['Roofing', 'Gutters', 'Solar'].includes(k)), known: /stor(y|ies)/i },
  // Painting, floors, bigger work
  { id: 'paint-where', q: 'Is it inside or outside?', options: options('Inside', 'Outside', 'Both'), when: ({ kinds }) => kinds.includes('Painting'), known: /inside|outside|interior|exterior|bedroom|living|kitchen|bathroom|hallway|ceiling|fence/i },
  { id: 'size', q: 'How much is there to do?', options: options('Part of a Room', 'One Room', 'A Few Rooms', 'The Whole Home'), when: ({ kinds }) => kinds.some((k) => ['Painting', 'Flooring', 'Drywall'].includes(k)), known: /whole|entire|rooms|room\b|kitchen|hallway|sq\.? ?f|square f/i },
  { id: 'materials', q: 'Do you have the materials picked out?', options: options('Yes, I Have Them', 'Picked, Not Bought', 'I’d Like Help Choosing'), when: ({ kinds, broken }) => kinds.some((k) => ['Painting', 'Flooring', 'Remodeling', 'Fencing', 'Carpentry'].includes(k)) && !broken, known: /already (have|bought|picked)|bought/i },
  { id: 'plans', q: 'How far along is the plan?', options: options('Just an Idea', 'I Know What I Want', 'I Have Drawings'), when: ({ kinds }) => kinds.includes('Remodeling'), known: /drawing|plans|design/i },
  // Pests
  { id: 'pest-what', q: 'What have you seen?', options: options('Scorpions', 'Ants or Roaches', 'Rodents', 'Termites', 'Not Sure'), when: ({ kinds }) => kinds.includes('Pest control'), known: /scorpion|\bants?\b|roach|rodent|mice|mouse|\brats?\b|termite|spider|bee|wasp/i },
  { id: 'pest-where', q: 'Where are they?', options: options('Inside', 'Outside', 'Both'), when: ({ kinds }) => kinds.includes('Pest control'), known: /inside|outside|kitchen|garage|yard|attic|bedroom|bathroom/i },
  { id: 'pets', q: 'Any kids or pets at home?', options: options({ a: 'Yes', says: 'There are kids and a pet at home.' }, 'No'), when: ({ kinds }) => kinds.some((k) => ['Pest control', 'Cleaning'].includes(k)), known: /\b(kids?|child|children|baby|pets?|dogs?|cats?)\b/i },
  // Cleaning, yard and pool
  { id: 'how-often', q: 'Is this once, or regular?', options: options('Just Once', 'Every Week', 'Every Two Weeks', 'Every Month'), when: ({ kinds, broken }) => kinds.some((k) => ['Cleaning', 'Landscaping', 'Pool and spa'].includes(k)) && !broken, known: /once|weekly|monthly|every|regular|one.?time/i },
  { id: 'yard-size', q: 'About how big is the area?', options: options('Small, Like a Patio', 'Front or Back Yard', 'The Whole Yard'), when: ({ kinds }) => kinds.includes('Landscaping'), known: /whole yard|front yard|backyard|back yard|side yard|sq/i },
  { id: 'tree-size', q: 'How tall is the tree?', options: options('Shorter Than the House', 'About as Tall', 'Taller'), when: ({ kinds }) => kinds.includes('Tree service'), known: /\bfeet\b|\bft\b|tall/i },
  // Yearly care
  { id: 'last-done', q: 'When was it last done?', options: options('In the Last Year', 'Longer Ago', 'Never, or Not Sure'), when: ({ upkeep, broken }) => upkeep && !broken, known: /last (done|year|month|spring|fall)|never been/i },
  // Putting something in
  { id: 'have-it', q: 'Do you already have the new one?', options: options('Yes', 'No, the Vendor Should Bring It', 'I’d Like Help Choosing'), when: ({ adding, upkeep, kinds }) => adding && !upkeep && !kinds.some((k) => ['Painting', 'Flooring', 'Remodeling', 'Fencing', 'Carpentry', 'Roofing', 'Landscaping'].includes(k)), known: /already (have|bought)|i (have|bought)|bought/i },
  { id: 'old-one', q: 'Is there an old one to take away?', options: options('Yes', 'No'), when: ({ adding, upkeep, words }) => adding && !upkeep && /heater|\bac\b|unit|fridge|refrigerator|washer|dryer|oven|toilet|door|fan|faucet|disposal|furnace/i.test(words), known: /old one|haul|take away|remove/i },
  // Any appliance
  { id: 'turns-on', q: 'Does it still turn on?', options: options('Yes', { a: 'No', says: 'It won’t turn on.' }, 'Sometimes'), when: ({ words, broken }) => APPLIANCE.test(words) && broken && !LEAK.test(words), known: /turn(s|ing)? on|won.t start|dead|running/i },
  {
    id: 'age',
    q: 'About how old is it?',
    options: options('Under 5 Years', '5 to 10 Years', { a: 'Over 10 Years', says: 'It’s over 10 years old.' }, 'Not Sure'),
    // Its record already says, once it's linked
    when: ({ words, c, adding }) => !c.item?.installed && !adding && /water heater|\bac\b|air condition|furnace|heat pump|fridge|refrigerator|washer|dryer|dishwasher|oven|stove|garage door/i.test(words),
    known: /years? old|\bage\b|installed in|brand new|\b20[012]\d\b/i,
  },
  // Anything else
  { id: 'kind', q: 'Is this a repair or something new?', options: options('A Repair', 'A Replacement', 'Something New'), when: ({ broken, upkeep, adding, kinds }) => !broken && !upkeep && !adding && !kinds.some((k) => ['Cleaning', 'Landscaping', 'Pest control', 'Painting', 'Moving', 'Junk removal', 'Tree service', 'Pool and spa', 'Remodeling', 'Roofing', 'Locksmith'].includes(k)), known: /mount|hang|assembl|build|move/i },
  { id: 'since', q: 'When did it start?', options: options('Today', 'This Week', 'Longer Ago'), when: ({ broken, upkeep }) => broken && !upkeep, known: /since|yesterday|today|this (week|morning)|last (night|week|month)|\bago\b|for (a|two|three|\d+) (days?|weeks?|months?)/i },
  { id: 'looked', q: 'Has anyone looked at it already?', options: options('No', 'Yes, but It’s Not Fixed', 'I Tried to Fix It'), when: ({ broken, upkeep }) => broken && !upkeep, known: /looked at|came out|already (tried|fixed)|\bi tried\b|again/i },
];

/** The ones to ask now, three at most. One you answered stays while it still fits what you wrote */
export function homeQuestions(c: AskContext, answers: Record<string, string> = {}): HomeQuestion[] {
  const own = `${c.title} ${c.description ?? ''}`.trim();
  // Not until there's something to go on
  if (own.length < 4 || (!c.kinds.length && own.length < 12)) return [];
  const words = `${own} ${c.item?.name ?? ''}`;
  const x = { words, kinds: c.kinds, broken: BROKEN.test(own), upkeep: UPKEEP.test(c.title), adding: ADDING.test(c.title), c };
  const fit = RULES.filter((r) => r.when(x) && (answers[r.id] ? r.options.some((o) => o.a === answers[r.id]) : !r.known?.test(own)));
  const ask = [...fit.filter((r) => answers[r.id]), ...fit.filter((r) => !answers[r.id])].slice(0, MAX_ASKED);
  return fit.filter((r) => ask.includes(r)).map(({ id, q, options: list }) => ({ id, q, options: list }));
}

const optionOf = (f: Fact) => RULES.find((r) => r.id === f.id)?.options.find((o) => o.a === f.a);
/** What you answered, only for questions that still fit */
export const homeFacts = (c: AskContext, answers: Record<string, string>): Fact[] => homeQuestions(c, answers).flatMap(({ id, q }) => (answers[id] ? [{ id, q, a: answers[id] }] : []));
/** Your answers as sentences, for the questions your agent has for vendors */
export const factWords = (facts: Fact[] = []) => facts.flatMap((f) => optionOf(f)?.says ?? []).join(' ');
/** Why it can't wait, if an answer says so: "it’s leaking right now" */
export const urgentFact = (facts: Fact[] = []) => facts.map((f) => optionOf(f)?.urgent).find(Boolean);
