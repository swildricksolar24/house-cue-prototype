/*
 * Review change (quote page): the Agent's advice on a quote request, by the kind of work: what it usually costs near you,
 * whether to repair, replace or do it yourself, what to ask before choosing, and what could raise the price. Invented
 * sample guidance, not real prices.
 */
export type AdviceOption = { label: 'Repair' | 'Replace' | 'Do It Yourself' | 'Hire a Pro' | 'Wait'; cost: string; note: string };
export type QuoteAdvice = {
  /** What this usually costs near you */
  range: [number, number];
  /** The option the Agent leans to, and why */
  lean: AdviceOption['label'];
  why: string;
  options: AdviceOption[];
  ask: string[];
  raises: string[];
};

const ASK_ALL = ['Is this the full price, or could it change once you’re here?', 'What does the warranty cover, and for how long?'];

const ADVICE: [RegExp, QuoteAdvice][] = [
  [
    /water heater repl|new water heater/i,
    {
      range: [1400, 2600],
      lean: 'Replace',
      why: 'Planning it now beats an emergency swap: you get time to compare, and rebates usually need paperwork first.',
      options: [
        { label: 'Replace', cost: '$1,400–$2,600', note: 'A like-for-like tank with the old one hauled away. A heat pump model costs more and may earn a rebate.' },
        { label: 'Repair', cost: '$150–$450', note: 'Worth it if the tank is sound and it’s only a valve or an element.' },
        { label: 'Wait', cost: '$0', note: 'Fine while it works. Flush it yearly and look for rust or damp around the base.' },
      ],
      ask: ['Does the price include the permit and hauling the old one away?', 'Which model, and what size?', 'Is this model on a rebate list?', ...ASK_ALL],
      raises: ['Bringing the venting or gas line up to code', 'A new expansion tank or drip pan', 'Moving it to another spot'],
    },
  ],
  [
    /roof coat/i,
    {
      range: [1800, 4200],
      lean: 'Hire a Pro',
      why: 'A coating only lasts if the roof is cleaned and patched first, so compare the prep as well as the price.',
      options: [
        { label: 'Hire a Pro', cost: '$1,800–$4,200', note: 'Two coats after cleaning and patching. Usually two days.' },
        { label: 'Replace', cost: '$8,000–$16,000', note: 'Only if there’s rot, or it has been recoated several times.' },
        { label: 'Wait', cost: '$0', note: 'Fine for a season if there are no leaks or bare patches.' },
      ],
      ask: ['How many coats, and how thick?', 'Is cleaning and patching included?', 'Will I get before and after photos?', ...ASK_ALL],
      raises: ['Soft spots or leaks found while cleaning', 'More than one old layer', 'Rooftop units to work around'],
    },
  ],
  [
    /water heater/i,
    {
      range: [120, 190],
      lean: 'Hire a Pro',
      why: 'A yearly flush keeps it going longer, and a pro checks the anode rod while they’re there.',
      options: [
        { label: 'Hire a Pro', cost: '$120–$190', note: 'About an hour, with the anode rod and valve checked.' },
        { label: 'Do It Yourself', cost: '$10–$20', note: 'Fine if you’re happy turning off the gas and draining hot water. A hose and an hour.' },
        { label: 'Replace', cost: '$1,400–$2,600', note: 'Only if it leaks from the tank or is past 10–12 years.' },
      ],
      ask: ['Does the price include checking the anode rod?', 'What do you charge if the drain valve needs replacing?', ...ASK_ALL],
      raises: ['A stuck or leaking drain valve', 'A worn anode rod (about $60–$120 more)', 'Heavy scale that needs a second flush'],
    },
  ],
  [
    /\bac\b|a\/c|cooling|hvac|furnace|heat pump/i,
    {
      range: [160, 260],
      lean: 'Repair',
      why: 'Warm air with the outdoor unit running is often a small part, like a capacitor. Rule that out before you think about replacing it.',
      options: [
        { label: 'Repair', cost: '$160–$260', note: 'Diagnosis and a common part. Usually one visit.' },
        { label: 'Replace', cost: '$7,000–$12,000', note: 'Worth pricing if the compressor has failed or the unit is past 15 years.' },
        { label: 'Do It Yourself', cost: '$0–$25', note: 'Check the filter, the thermostat and the breaker first. Leave the rest to a pro: it holds a charge even when it’s off.' },
      ],
      ask: ['Is the diagnosis fee taken off if I go ahead with the repair?', 'Do you carry the common parts for my model?', 'What’s your price per pound if it needs refrigerant?', ...ASK_ALL],
      raises: ['Refrigerant, billed by the pound', 'A failed fan motor or compressor', 'An evening or weekend visit'],
    },
  ],
  [
    /garage/i,
    {
      range: [180, 320],
      lean: 'Repair',
      why: 'A broken spring is a routine repair, and the door itself is usually fine.',
      options: [
        { label: 'Repair', cost: '$180–$320', note: 'Replace both springs together: they wear at the same rate.' },
        { label: 'Replace', cost: '$1,200–$2,500', note: 'Only if the panels are bent or the opener has failed too.' },
        { label: 'Do It Yourself', cost: 'Not advised', note: 'The springs are under very high tension and can badly hurt you.' },
      ],
      ask: ['Does the price cover both springs?', 'How many open-and-close cycles are the new springs rated for?', ...ASK_ALL],
      raises: ['Worn cables, rollers or drums', 'An extra-wide or insulated door', 'A same-day visit'],
    },
  ],
  [
    /ceiling fan|bath(room)? fan|outlet|switch|light/i,
    {
      range: [110, 260],
      lean: 'Hire a Pro',
      why: 'It’s wiring overhead. A pro makes sure the box can carry the weight and it’s safe.',
      options: [
        { label: 'Hire a Pro', cost: '$110–$260', note: 'One to two hours when the wiring is already there.' },
        { label: 'Do It Yourself', cost: '$0–$30', note: 'Only a like-for-like swap, with the breaker off and tested.' },
      ],
      ask: ['Does the price include a fan-rated box if mine isn’t?', 'Do I buy the unit, or do you?', ...ASK_ALL],
      raises: ['A new wall switch or new wiring', 'A high or sloped ceiling', 'A permit, if new wiring is needed'],
    },
  ],
  [
    /faucet|sink|leak|drain|toilet|pipe|shower|disposal/i,
    {
      range: [110, 230],
      lean: 'Repair',
      why: 'Most of these are a worn part. Get it looked at soon: water damage costs more than the repair.',
      options: [
        { label: 'Repair', cost: '$110–$230', note: 'A worn seal, cartridge or trap. Usually about an hour.' },
        { label: 'Replace', cost: '$220–$480', note: 'Makes sense if it’s corroded, or older than 10–15 years.' },
        { label: 'Do It Yourself', cost: '$5–$40', note: 'Tightening or clearing a trap is fine. Turn the water off first.' },
      ],
      ask: ['Is the part included, or extra?', 'If it can’t be repaired, what would a new one cost?', ...ASK_ALL],
      raises: ['Stuck or rusted shut-off valves', 'Opening a wall or cabinet', 'A same-day or evening visit'],
    },
  ],
  [
    /window|door|slider|closet|lock/i,
    {
      range: [100, 240],
      lean: 'Repair',
      why: 'Rollers, latches and hinges are cheap to replace, and the frame usually outlasts them.',
      options: [
        { label: 'Repair', cost: '$100–$240', note: 'New hardware and an adjustment. About an hour.' },
        { label: 'Replace', cost: '$600–$2,200', note: 'Only if the frame is bent, rotten or lets in air.' },
        { label: 'Do It Yourself', cost: '$15–$50', note: 'Cleaning the track and tightening screws often helps. Try that first.' },
      ],
      ask: ['Do you match the existing hardware?', 'Will it lock properly when you’re done?', ...ASK_ALL],
      raises: ['Special-order or keyed hardware', 'A swollen or out-of-square frame', 'Paint touch-ups'],
    },
  ],
  [
    /roof|gutter/i,
    {
      range: [150, 420],
      lean: 'Hire a Pro',
      why: 'It’s work at height, and photos of the roof line are worth having for your insurance.',
      options: [
        { label: 'Hire a Pro', cost: '$150–$420', note: 'Ask for before and after photos.' },
        { label: 'Do It Yourself', cost: '$0–$40', note: 'Only single-story gutters, with someone holding the ladder.' },
      ],
      ask: ['Will I get before and after photos?', 'Are you insured for roof work?', ...ASK_ALL],
      raises: ['A second story or a steep pitch', 'Damage found under the surface', 'Hauling debris away'],
    },
  ],
];
const DEFAULT: QuoteAdvice = {
  range: [100, 260],
  lean: 'Hire a Pro',
  why: 'Get two or three quotes first. If they’re far apart, ask what each one leaves out.',
  options: [
    { label: 'Hire a Pro', cost: '$100–$260', note: 'A typical small job, with labor and standard parts.' },
    { label: 'Do It Yourself', cost: 'Parts only', note: 'Fine for simple fixes. Stop if it involves gas, wiring or height.' },
    { label: 'Wait', cost: '$0', note: 'Fine if it isn’t getting worse. Your agent can remind you.' },
  ],
  ask: ['What’s included, and what isn’t?', 'How long will it take?', ...ASK_ALL],
  raises: ['Parts that aren’t in stock', 'Damage found once they start', 'An evening or weekend visit'],
};

/** Nothing of its own for this kind of work */
export const isGeneral = (a: QuoteAdvice) => a === DEFAULT;
export const adviceFor = (title: string, description = ''): QuoteAdvice => (ADVICE.find(([re]) => re.test(title)) ?? ADVICE.find(([re]) => re.test(description)))?.[1] ?? DEFAULT;
