import { listJoin } from '../format';
import { adviceFor, isGeneral } from '../screens/homeowner/_quote-advice';
import { answeredText, type Answer, type Question } from './store';

/**
 * Review change (your agent writes the questions): what your agent would ask vendors, worked out each time from everything
 * known so far, so there's always a next one: the request (what's wrong, the deadline, what matters most, the appliance's
 * age), the quotes (a short warranty, a deposit, a price far from the rest, what they leave out, a check that's missing) and
 * the answers (one that says "it depends", "$45 extra" or no gets a follow-up). Each says why it's worth asking, and who it's
 * for when it isn't for everyone. One that's been asked in other words isn't suggested again.
 * Invented rules for the prototype; a real agent would write these itself.
 */
export type AgentVendor = {
  /** Its id in Messages */
  id: string;
  pro: string;
  price?: number;
  warranty?: string;
  warrantyMonths?: number;
  excludes?: string[];
  deposit?: string;
  trust?: { license: boolean; insurance: boolean; background: 'clear' | 'running' | 'none'; complaints: boolean };
};
export type AgentContext = {
  title: string;
  description?: string;
  /** The appliance it's about */
  item?: { name: string; installed?: number; life?: string };
  /** YYYY-MM-DD */
  needBy?: string;
  /** What matters most, in order */
  priorities?: string[];
  visitNotes?: string;
  /** The ones whose quote is in */
  vendors?: AgentVendor[];
  asked?: Question[];
  answer?: (q: Question, vendor: string) => Answer | undefined;
  /** Asking one vendor: nothing that's only for another */
  only?: string;
  /** A vendor is chosen: questions about the visit and after, not about choosing */
  hired?: boolean;
};
export type AgentQuestion = {
  text: string;
  /** Why it's worth asking */
  why: string;
  /** Only for these (Messages ids); unset = everyone */
  to?: string[];
  /** Follows up on an answer */
  followUp?: boolean;
  /** Your agent wouldn't choose without it: safety, a repair on something worn out, who's in your home, or money you could lose */
  recommended?: boolean;
};

/** What a question is about, in whatever words, and why it matters */
const ABOUT: [RegExp, string][] = [
  [/full price|could it change|end up paying/i, 'So the price you compare is the price you pay.'],
  [/warranty cover/i, 'Warranties here run from 30 days to a year, so the lowest price isn’t always the best deal.'],
  [/diagnosis fee/i, 'It’s often taken off the bill, but usually only if you ask.'],
  [/common parts|on the truck/i, 'If they carry it, it’s fixed in one visit.'],
  [/per pound/i, 'Refrigerant can cost more than the repair itself.'],
  [/anode rod/i, 'It’s the part that keeps the tank from rusting.'],
  [/drain valve/i, 'Old valves often stick or leak once the tank is drained.'],
  [/permit/i, 'Without one, it can come back on you when you sell or make a claim.'],
  [/haul/i, 'Some charge for it on the day.'],
  [/which model/i, 'You can’t compare two prices for two different models.'],
  [/rebate/i, 'Some rebates need the paperwork before the work starts.'],
  [/coats/i, 'One thin coat costs less now and wears out sooner.'],
  [/patching/i, 'A coating only lasts as long as what’s under it.'],
  [/photos/i, 'Proof of the work, for your home record and your insurance.'],
  [/both springs/i, 'They wear at the same rate, so the other one goes next.'],
  [/cycles/i, 'It’s how long the springs last: 10,000 cycles is about 7 years.'],
  [/fan-rated/i, 'A regular box can’t carry a fan’s weight.'],
  [/buy the unit/i, 'So you don’t pay for it twice, or buy the wrong one.'],
  [/part included/i, 'A low price sometimes leaves the part out.'],
  [/new one cost/i, 'You’ll know your options before they’re standing in your kitchen.'],
  [/match the existing/i, 'So it looks and works like the rest.'],
  [/lock properly/i, 'It’s your home’s security, not only how it slides.'],
  [/insured for roof/i, 'If someone’s hurt on your roof, you don’t want it on your policy.'],
  [/what.s included/i, 'It’s where most surprises on the bill come from.'],
  [/how long will it take/i, 'So you can plan around it.'],
];
const aboutOf = (text: string) => ABOUT.find(([re]) => re.test(text));

const YEAR = 2026;
const day = (iso: string) => new Date(`${iso}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
const money = (n: number) => `$${n.toLocaleString('en-US')}`;
const plain = (s: string) => s.replace(/\s*\(.*?\)/g, '').trim();
const lower = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** The words that say what something is about ("compressor" in "A failed fan motor or compressor") */
const gist = (s: string) => new RegExp((s.toLowerCase().match(/[a-z]{6,}/g)?.filter((w) => !/^(failed|before|around|needed)$/.test(w)) ?? [s]).join('|').replace(/[()?$]/g, ''), 'i');
/** Which utility goes off while they work */
const offWhile = (words: string) => (/water heater|tank/i.test(words) ? 'the hot water' : /\bac\b|cooling|hvac|furnace|heat/i.test(words) ? 'the cooling' : /outlet|switch|light|electric|fan\b|panel/i.test(words) ? 'the power' : /water|faucet|sink|toilet|pipe|shower|disposal|drain|leak/i.test(words) ? 'the water' : undefined);

/** Yearly care, not a repair */
const UPKEEP = /flush|tune.?up|clean|check|inspect|service|upkeep/i;
const LEAK = /leak|drip|water damage|wet\b|damp|pooling/i;
/** Upkeep questions that don't matter while it's leaking */
const upkeepOnly = (words: string, x: string) => LEAK.test(words) && /anode|drain valve|scale|flush/i.test(x);

type Found = AgentQuestion & { /** In other words, already asked */ about?: RegExp; /** Why, for several vendors */ many?: string };

/** Follow-ups on what vendors answered */
function followUps(c: AgentContext): Found[] {
  const out: Found[] = [];
  for (const v of c.vendors ?? [])
    for (const q of c.asked ?? []) {
      const a = c.answer?.(q, v.id);
      if (!a || a.from === 'quote') continue;
      const said = answeredText(a);
      // The reason, and the same for several vendors
      const add = (text: string, why: string, many = why) => out.push({ text, why: `${v.pro} ${why}.`, many, to: [v.id], followUp: true });
      const on = `About “${q.text}”`;
      if (a.kind === 'extra') add(a.amount ? `${on}: is ${money(a.amount)} the most it could be?` : `${on}: how much extra would it be?`, `said it costs ${a.amount ? `${money(a.amount)} ` : ''}extra`);
      else if (/per pound/i.test(q.text) && /\$\d/.test(said)) add('How many pounds do you expect it to need, and what would that come to?', `charges ${lower(said).replace(/\.$/, '')}`, 'charge by the pound');
      else if (/could change/i.test(said)) add('What would make your price change, and what’s the most it could go up?', 'said the price could change');
      else if (/it depends|we.ll tell you/i.test(said)) add(`${on}: what’s the usual range?`, 'said it depends');
      else if (a.kind === 'no' && /common parts/i.test(q.text)) add('If a part has to be ordered, how long is the wait, and is the second trip free?', 'doesn’t carry the common parts', 'don’t carry the common parts');
      else if (a.kind === 'no' && /diagnosis fee/i.test(q.text)) add('How much is the diagnosis fee, and do I pay it if I don’t go ahead?', 'doesn’t take it off the price', 'don’t take it off the price');
      // It isn't in the price, but they've said what it costs
      else if (a.kind === 'no' && /includ|cover/i.test(q.text) && /\$\d/.test(said)) continue;
      else if (a.kind === 'no' && /includ|cover/i.test(q.text)) add(`${on}: what would you charge to add it?`, 'said it isn’t included');
      else if (a.kind === 'no' && /^(can|could) /i.test(q.text)) add(`${on}: what’s the closest you could do?`, 'said no');
      else if (a.kind === 'no' && /^(will|would|do) /i.test(q.text)) add(`${on}: what would you do instead?`, 'said no');
    }
  return out;
}

/** What stands out on the quotes, next to each other */
function fromQuotes(c: AgentContext): Found[] {
  const all = c.vendors ?? [];
  const out: Found[] = [];
  const names = (vs: AgentVendor[]) => (vs.length === 1 ? vs[0].pro : vs.length === 2 ? listJoin(vs.map((v) => v.pro)) : `${vs.length} vendors`);
  const ask = (vs: AgentVendor[], text: string, why: string, about?: RegExp) => vs.length > 0 && out.push({ text, why, about, ...(vs.length < all.length || all.length === 1 ? { to: vs.map((v) => v.id) } : {}) });
  const priced = all.filter((v) => v.price).sort((a, b) => a.price! - b.price!);
  const [low, high] = [priced[0], priced.at(-1)];

  const best = Math.max(0, ...all.map((v) => v.warrantyMonths ?? 0));
  const short = all.filter((v) => v.warrantyMonths && v.warrantyMonths < best && v.warrantyMonths <= 6);
  if (best >= 12) ask(short, 'Can you match a 1-year warranty on parts and labor?', `Another vendor gives a year. ${names(short)} ${short.length === 1 ? 'gives' : 'give'} ${short.length === 1 ? short[0].warranty : 'less'}.`);
  if (low && high && low !== high && high.price! / low.price! >= 1.25) {
    ask([low], 'What could I end up paying for that isn’t in your price?', `${low.pro} is ${money(high.price! - low.price!)} under the highest quote. Sometimes that’s because something’s left out.`);
    ask([high], 'What does your price cover that a lower quote might not?', `${high.pro} is the highest at ${money(high.price!)}. There may be a good reason.`);
  }
  const deposit = all.filter((v) => /%|up front/i.test(v.deposit ?? ''));
  ask(deposit, 'Can HouseCue hold the payment until I sign off, instead of a deposit up front?', `${names(deposit)} ${deposit.length === 1 ? 'asks' : 'ask'} for money before the work starts.`);
  const laborOnly = all.filter((v) => /labor/i.test(v.warranty ?? '') && !/part/i.test(v.warranty ?? ''));
  ask(laborOnly, 'If a part you put in fails, who pays for the new part and the visit?', `${names(laborOnly)} only ${laborOnly.length === 1 ? 'covers' : 'cover'} labor.`);
  const uninsured = all.filter((v) => v.trust && !v.trust.insurance);
  ask(uninsured, 'Can you send your current insurance certificate?', `HouseCue hasn’t checked it yet for ${names(uninsured)}.`);
  const unlicensed = all.filter((v) => v.trust && !v.trust.license);
  ask(unlicensed, 'What’s your license number?', `HouseCue couldn’t check a license for ${names(unlicensed)}.`);
  const unchecked = all.filter((v) => v.trust?.background === 'none');
  ask(unchecked, 'Who would come to my home, and have they had a background check?', `HouseCue hasn’t checked anyone at ${names(unchecked)}.`);
  const complaint = all.filter((v) => v.trust && !v.trust.complaints);
  ask(complaint, 'What’s the open complaint about, and how are you putting it right?', `${names(complaint)} ${complaint.length === 1 ? 'has' : 'have'} one on record.`);
  // Left out: the first two that come up most
  const count = new Map<string, number>();
  for (const v of all) for (const x of v.excludes ?? []) count.set(x, (count.get(x) ?? 0) + 1);
  for (const [x, n] of [...count].filter(([x]) => !/anything/i.test(x)).sort((a, b) => b[1] - a[1]).slice(0, 2))
    ask(all.filter((v) => v.excludes?.includes(x)), `If it turns out I need this, what would it cost: ${lower(plain(x))}?`, n === all.length && n > 1 ? 'None of the quotes include it.' : `It isn’t in ${n === 1 ? 'the quote' : `${n} of the quotes`}.`, gist(plain(x)));
  return out;
}

/** Kinds of work the advice (_quote-advice) has no questions of its own for */
const TRADES: [RegExp, [string, string, RegExp][]][] = [
  [/paint|stain(ing)? /i, [
    ['How will you prep the walls: patching, sanding and primer?', 'Prep is most of what makes paint last.', /prep/i],
    ['How many coats, and which paint?', 'A low price is sometimes one coat of a cheaper paint.', /which paint/i],
    ['Who moves and covers the furniture and floors?', 'Some charge for it, or expect the room to be empty.', /furniture/i],
  ]],
  [/pest|termite|roach|\bants?\b|scorpion|rodent|mice/i, [
    ['Is this one visit or a plan, and can I cancel the plan?', 'Some low prices are the first month of a year-long plan.', /or a plan/i],
    ['Will you find and seal where they get in?', 'Spraying alone usually doesn’t keep them out.', /get in/i],
    ['What do you use, and when is it safe for kids and pets?', 'So you know if you need to be out of the house.', /kids and pets/i],
  ]],
  [/floor|tile|carpet/i, [
    ['Does the price include taking out and hauling the old floor?', 'It’s often listed as an extra.', /old floor/i],
    ['Will you check for moisture or an uneven floor first?', 'Both can ruin a new floor within a year.', /moisture/i],
    ['How much extra material should I have left for repairs?', 'The same color may not be sold later.', /extra material/i],
  ]],
  [/landscap|yard|lawn|tree|irrigation|sprinkler|\bsod\b|plants?\b|hedge|shrub/i, [
    ['Do you haul away what you cut or dig up?', 'Some leave it for you.', /cut or dig up/i],
    ['Do the plants or the work come with a guarantee?', 'New plants often fail in the first summer here.', /guarantee/i],
    ['Will you mark the water, gas and power lines before you dig?', 'A cut line can cost more than the job.', /before you dig/i],
  ]],
  [/remodel|renovat|addition|cabinet|countertop|bathroom|kitchen reno/i, [
    ['Can you give me a schedule with a date for each stage?', 'It’s how you’ll know early if it’s slipping.', /each stage/i],
    ['Can the payments follow the stages, not the calendar?', 'You pay for what’s done.', /follow the stages/i],
    ['How do you price a change once work has started?', 'Most budgets go over because of changes.', /price a change/i],
  ]],
  [/(house|home|deep|move.?out|move.?in|weekly|carpet|window) clean|cleaning (service|crew)|maid/i, [
    ['What’s on your list, and what isn’t: oven, fridge, windows?', 'A deep clean means something different to everyone.', /on your list/i],
    ['Do you bring your own supplies?', 'It changes what you pay.', /own supplies/i],
    ['Will it be the same people each time?', 'So you know who’s in your home.', /same people/i],
  ]],
  [/electric|wiring|panel|breaker|ev charger/i, [
    ['Will a licensed electrician do the work?', 'Bad wiring is a fire risk, and insurers ask.', /licensed electrician/i],
    ['Does my panel have room for this?', 'If it doesn’t, that can cost more than the job.', /panel have room/i],
    ['Will the city inspect it, and will you be there?', 'You want it passed before you pay.', /city inspect/i],
  ]],
];

/** What you wrote, the appliance, and what this kind of work usually needs */
function fromRequest(c: AgentContext): Found[] {
  const words = `${c.title} ${c.description ?? ''}`;
  const out: Found[] = [];
  const add = (text: string, why: string, about?: RegExp) => out.push({ text, why, about });
  const replacing = /replac|install|new /i.test(c.title);
  // What can't wait
  if (LEAK.test(words)) {
    // Not what you've told your agent already (homeowner.ts)
    if (/water heater|tank/i.test(words) && !/tank is leaking/i.test(words)) add('Is the tank itself leaking, or a part you can replace?', 'A leaking tank usually has to be replaced. A leaking part doesn’t.', /tank itself/i);
    if (!/water is shut off/i.test(words)) add('What should I shut off until you come?', 'It limits the damage while you wait.', /until you come/i);
  }
  if (c.needBy) add(`Can you have this finished by ${day(c.needBy)}?`, 'It’s the deadline on your request.', /finished by/i);
  const { item } = c;
  if (item?.installed && !replacing) {
    const age = YEAR - item.installed;
    const years = Number(item.life?.match(/\d+/)?.[0] ?? 0);
    if (years && age >= years - 2) add(`My ${/^[A-Z]{2}/.test(item.name) ? item.name : item.name.toLowerCase()} is ${age} years old. ${UPKEEP.test(c.title) ? 'Is it worth keeping up, or close to needing a new one?' : 'Would you still repair it, or put the money toward a new one?'}`, `Yours went in in ${item.installed}, and they usually last ${item.life}.`, /years old/i);
    else if (years && age > 0 && age <= 5) add('Will this work keep the maker’s warranty valid?', `Yours is only ${age === 1 ? 'a year' : `${age} years`} old, so the maker may still cover it.`, /maker.s warranty/i);
  }
  // No record of it: your answer to your agent (homeowner.ts)
  if (!item?.installed && !replacing && /over 10 years old/i.test(words)) add('It’s over 10 years old. Would you still repair it, or put the money toward a new one?', 'At that age, a repair isn’t always worth it.', /years old/i);
  if (/again|keeps|still|third time|second time|every (time|few)|on and off/i.test(c.description ?? '')) add('Will you find out why it keeps happening, not only fix it this time?', 'You said it isn’t the first time.', /keeps happening/i);
  if (LEAK.test(words)) add('Will you check for hidden water damage while you’re here?', 'A slow leak often spreads before you see it.', /water damage/i);
  if (/smell|spark|burning|gas\b|shock|smok/i.test(c.description ?? '')) add('Is it safe to keep using it until you come?', 'What you described could be a safety problem.', /safe to keep/i);
  if (/pet|dog|cat\b|kid|baby|child/i.test(`${c.description ?? ''} ${c.visitNotes ?? ''}`)) add('What do you use that my kids or pets should stay away from, and for how long?', 'You mentioned them on your request.', /kids or pets/i);
  const advice = adviceFor(c.title, c.description);
  if (isGeneral(advice)) for (const q of TRADES.find(([re]) => re.test(c.title))?.[1] ?? []) add(...q);
  for (const t of advice.ask.filter((x) => !upkeepOnly(words, x))) add(t, aboutOf(t)?.[1] ?? 'Worth knowing for this kind of work.', aboutOf(t)?.[0]);
  return out;
}

/** What matters most to you, in your own order */
function fromPriorities(c: AgentContext): Found[] {
  const out: Found[] = [];
  const add = (text: string, why: string, about?: RegExp) => out.push({ text, why, about });
  const TOP: Record<string, [string, string, RegExp]> = {
    Price: ['Is there a cheaper way to do this that you’d still stand behind?', 'You said price matters most.', /cheaper way/i],
    'Quality of Work': ['What will you do to make sure this lasts?', 'You said the quality of the work matters most.', /sure this lasts/i],
    Warranty: ['What would cancel the warranty?', 'You said the warranty matters most.', /cancel the warranty/i],
    Timeline: ['What could delay this, and how would you tell me?', 'You said timing matters most.', /delay this/i],
    Responsiveness: ['Who do I call if something comes up, and how fast do you answer?', 'You said quick replies matter most.', /who do i call/i],
    'Reviews and Experience': ['How many jobs like this have you done in the last year?', 'You said experience matters most.', /jobs like this/i],
    'Licensed and Insured': ['Will the person doing the work be licensed for it, or only the company?', 'You said a license and insurance matter most.', /only the company/i],
  };
  for (const t of (c.priorities ?? []).slice(0, 2)) if (TOP[t]) add(TOP[t][0], TOP[t][1].replace('most.', c.priorities![0] === t ? 'most.' : 'a lot.'), TOP[t][2]);
  return out;
}

/** The wider job: who comes, what it does to your day, and what happens afterward */
function wider(c: AgentContext): Found[] {
  const words = `${c.title} ${c.description ?? ''}`;
  const off = offWhile(words);
  const big = /replac|install|coat|remodel|panel|\bnew\b/i.test(words);
  const add = (text: string, why: string, about?: RegExp): Found => ({ text, why, about });
  if (c.hired)
    return [
      add('What should I clear or move before you come?', 'It saves time on the day, and you may be paying by the hour.', /clear or move/i),
      add('Who’s coming, and will they text me on the way?', 'So you know who’s at the door.', /text me on the way/i),
      ...(off ? [add(`How long will ${off} be off?`, 'So you can plan around it.', /be off/i)] : []),
      add('Will you show me what you found before you start the repair?', 'It’s easier to agree on extra work when you’ve seen why.', /show me what you found/i),
      add('How will I know it’s fixed? What will you test before you go?', 'You check the work before the payment’s released.', /test before you go/i),
      add('What can I do to keep this from happening again?', 'Your agent can turn the answer into reminders.', /happening again/i),
      add('Who do I call if something isn’t right afterward?', 'Small problems show up in the first week.', /isn.t right afterward/i),
      add('Can I have the model and part numbers for my records?', 'Your agent keeps them with the appliance, for the next repair.', /part numbers/i),
    ];
  return [
    add('Will you get my OK before any work that costs more?', 'It’s the simplest way to avoid a surprise on the bill.', /get my ok/i),
    add('Who does the work: your own people, or someone you hire?', 'If it’s someone else, ask who stands behind it.', /your own people/i),
    ...(big ? [add('Does this need a permit, and will you get it?', aboutOf('permit')![1], /permit/i)] : []),
    add(off ? `How long will it take, and will ${off} be off?` : 'How long will it take, and do I need to be home the whole time?', 'So you can plan your day around it.', /how long will it take/i),
    add('If the same thing fails again in a month, do I pay for another visit?', 'Some warranties cover the part but not the trip.', /another visit|the visit\?/i),
    add('Will you clean up and haul away the old parts?', aboutOf('haul')![1], /haul/i),
    add('Will I get before and after photos?', aboutOf('photos')![1], /photos/i),
    add('Is there anything I should do, or stop using, until you come?', 'It can keep a small problem from getting bigger.', /until you come/i),
    add('What can I do to keep this from happening again?', 'Your agent can turn the answer into reminders.', /happening again/i),
    // The ones that raise the price of this kind of work
    ...adviceFor(c.title, c.description).raises.filter((x) => !upkeepOnly(words, x)).slice(0, 2).map((x) => add(`How likely is this here, and what would it add: ${lower(plain(x))}?`, 'It’s a common reason the price goes up.', gist(plain(x)))),
  ];
}

/** What's at stake in a question, the most first. One that's on the list is recommended; the rest are good to know */
const STAKES: [RegExp, number][] = [
  [/safe to keep using|money toward a new one/i, 5],
  [/open complaint about|your license number|insurance certificate|had a background check/i, 4],
  [/instead of a deposit|isn.t in your price|licensed electrician|insured for roof/i, 3],
  [/make your price change|how much extra would it be|what would you charge to add|do i pay it if i don.t|what would that come to/i, 3],
  [/tank itself leaking|finished by|why it keeps happening/i, 2],
  [/full price|get my ok before/i, 1],
  // Once someone's hired
  [/before you start the repair|test before you go/i, 1],
];
/** The three it ticks for you in Ask a Question. More, and the mark stops meaning anything */
const MOST_RECOMMENDED = 3;
const stakesOf = (q: AgentQuestion) => STAKES.find(([re]) => re.test(q.followUp ? q.text.replace(/^About “.*”: /, '') : q.text))?.[1] ?? 0;

/** Takes turns through the lists, so a short list still covers more than one side of the job */
const inTurn = (...lists: Found[][]) => Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => (l[i] ? [l[i]] : []))).flat();

export function agentQuestions(c: AgentContext): AgentQuestion[] {
  const asked = (c.asked ?? []).map((q) => q.text);
  const found = [...followUps(c), ...(c.hired ? wider(c) : inTurn(fromRequest(c), fromQuotes(c), fromPriorities(c), wider(c)))];
  const out: Found[] = [];
  for (const q of found) {
    if (c.only && q.to && !q.to.includes(c.only)) continue;
    const same = out.find((x) => x.text === q.text);
    // The same follow-up for two vendors is one question
    if (same) {
      if (same.to && q.to) (same.to = [...new Set([...same.to, ...q.to])], (same.why = `${same.to.length} vendors ${same.many ?? 'gave an answer like this'}.`));
      continue;
    }
    const said = (t: string) => t.toLowerCase() === q.text.toLowerCase() || (!q.followUp && !!q.about?.test(t));
    if (asked.some(said) || out.some((x) => !x.followUp && said(x.text))) continue;
    out.push({ ...q });
  }
  // The ones it recommends come first, so none waits behind Generate More Questions
  const top = out.filter(stakesOf).sort((a, b) => stakesOf(b) - stakesOf(a)).slice(0, MOST_RECOMMENDED);
  return [...top, ...out.filter((q) => !top.includes(q))].map((q) => ({ text: q.text, why: q.why, to: q.to, followUp: q.followUp, recommended: top.includes(q) }));
}
